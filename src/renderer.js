import { raster } from './raster.js'
import { textureLayout, shadow } from './art.js'
// One indexed quad per visible object. Batching the vertices into one draw also
// avoids software WebGL drivers expanding an instanced call into thousands of draws.
export function renderer(canvas, images) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!gl) return raster(canvas, images)
  const program = gl.createProgram()
  function shader(type, source) {
    const s = gl.createShader(type)
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  shader(
    gl.VERTEX_SHADER,
    `
 layout(location=0) in vec4 rect;
 layout(location=1) in vec4 data;
 uniform vec2 screen;
 uniform vec2 view;
 uniform highp sampler2D glow;
 uniform float layer[${images.length + 1}];
 uniform vec4 crop[${shadow}];
 out vec3 coord;
 out float tint;
 out float fire;
 out float opacity;
 void main(){
   vec2 uv=vec2(gl_VertexID & 1,(gl_VertexID >> 1) & 1);
   vec2 p=rect.xy+(uv-0.5)*abs(rect.zw);
   if(rect.z<0.)uv.x=1.-uv.x;
   vec4 bounds=crop[min(int(data.x),${shadow - 1})];
   coord=vec3(data.x>=${shadow}.0 ? uv : bounds.xy+uv*bounds.zw,layer[int(data.x)/9]);
   // An invisible corner of a contact shadow must never cut through an actor.
   float depth=data.x>=${shadow}.0 ? .528 : -data.y*.012;
   gl_Position=vec4((p/screen*2.-1.)*vec2(1.,-1.),depth,1.);
   // Sample the terrain at the base of this edge of the sprite. Large
   // buildings catch more light on the side facing the detonation.
   float east = (p.x-screen.x*.5)*view.x+view.y;
   vec2 location = vec2(data.y+east,data.y-east)*.70710678;
   fire=texture(glow,.5+location/59.).r*(.86+.14*uv.y);
   tint=data.z;
   opacity=data.w;
 }`,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `
 uniform highp sampler2DArray sheets;
 uniform float day;
 uniform vec3 sunlight;
 in vec3 coord;
 in float tint;
 in float fire;
 in float opacity;
 out vec4 result;
 void main(){
   if(coord.z>=${shadow / 9}.0){
     vec2 p=coord.xy*2.-1.;
     result=vec4(.005,.009,.014,.49*max(0.,1.-dot(p,p)));
     return;
   }
   vec4 c=texture(sheets,coord);
   if(c.a<.18)discard;
   c.rgb/=c.a;
   float lit=smoothstep(.56,.93,c.r)*smoothstep(.06,.27,c.r-c.b);
   vec3 light=mix(vec3(.46,.57,.74),sunlight,day);
   vec3 col=c.rgb*mix(light,vec3(1.28,1.13,.96),lit);
   vec3 bounce=(c.rgb+.075)*vec3(2.35,1.08,.21)*fire;
   result=vec4(col*tint+bounce,c.a*opacity);
 }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const { pages, layers, bounds } = textureLayout()
  gl.uniform4fv(gl.getUniformLocation(program, 'crop[0]'), bounds)
  gl.uniform1fv(gl.getUniformLocation(program, 'layer[0]'), layers)
  const tex = gl.createTexture(),
    type = gl.TEXTURE_2D_ARRAY
  gl.bindTexture(type, tex)
  const { width, height } = images[0]
  gl.texStorage3D(
    type,
    1 + Math.floor(Math.log2(Math.max(width, height))),
    gl.RGBA8,
    width,
    height,
    pages.length,
  )
  const buffer = document.createElement('canvas')
  buffer.width = width
  buffer.height = height
  const ctx = buffer.getContext('2d')
  // Average premultiplied edges in mipmaps to avoid dark outlines at a distance.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  pages.forEach((ids, i) => {
    const packed = ids.length > 1
    if (packed) {
      ctx.clearRect(0, 0, width, height)
      ids.forEach((id, n) =>
        ctx.drawImage(
          images[id],
          ((n % 2) * width) / 2,
          (Math.floor(n / 2) * height) / 2,
          width / 2,
          height / 2,
        ),
      )
    }
    gl.texSubImage3D(
      type,
      0,
      0,
      0,
      i,
      width,
      height,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      packed ? buffer : images[ids[0]],
    )
  })
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  buffer.width = buffer.height = 0
  gl.generateMipmap(type)
  gl.texParameteri(type, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(type, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(type, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 59, 59)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program, 'glow'), 1)
  const view = gl.getUniformLocation(program, 'view')
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  const capacity = 32768
  const indices = new Uint32Array(capacity * 6)
  for (let i = 0; i < capacity; i++) {
    const v = i * 4
    indices.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  const data = new Float32Array(capacity * 4 * 8)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, 16 * i)
  }
  const size = gl.getUniformLocation(program, 'screen'),
    sun = gl.getUniformLocation(program, 'day'),
    grade = gl.getUniformLocation(program, 'sunlight'),
    skies = [
      [0.95, 1, 1.055],
      [0.91, 1.02, 1.15],
      [1.24, 0.96, 0.78],
      [1.05, 0.97, 1.02],
    ]
  let n = 0
  return {
    backend: 'WebGL 2',
    draw(k, x, y, w, h, depth, light = 1, opacity = 1) {
      if (
        x + Math.abs(w) * 0.5 < 0 ||
        x - Math.abs(w) * 0.5 > innerWidth ||
        y + h * 0.5 < 0 ||
        y - h * 0.5 > innerHeight ||
        n >= data.length
      )
        return
      for (let vertex = 0; vertex < 4; vertex++) {
        data[n++] = x
        data[n++] = y
        data[n++] = w
        data[n++] = h
        data[n++] = k
        data[n++] = depth
        data[n++] = light
        data[n++] = opacity
      }
    },
    end(day, region, heat, scale, u) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size, innerWidth, innerHeight)
      gl.uniform1f(sun, day)
      gl.uniform2f(view, 1 / scale, u)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 59, 59, gl.RED, gl.UNSIGNED_BYTE, heat)
      gl.uniform3fv(grade, skies[region])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n)
      gl.drawElements(gl.TRIANGLES, (n / 32) * 6, gl.UNSIGNED_INT, 0)
      n = 0
    },
  }
}
