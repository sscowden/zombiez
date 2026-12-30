import { modelScene } from './hybrid/scene.js'
import { raster } from './raster.js'
import { textureLayout, shadow } from './art.js'
export function webGL(canvas) {
  return canvas.getContext('webgl2', { alpha: true, antialias: false })
}

// One indexed quad per visible object. Batching the vertices into one draw also
// avoids software WebGL drivers expanding an instanced call into thousands of draws.
export function renderer(canvas, images, gl = webGL(canvas)) {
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
 uniform vec2 axes;
 uniform highp sampler2D glow;
 uniform vec4 layer[${Math.ceil((images.length + 1) / 4)}];
 uniform highp sampler2D crop;
 out vec3 coord;
 out float tint;
 out vec2 lightField;
 out float opacity;
 void main(){
   vec2 uv=vec2(gl_VertexID & 1,(gl_VertexID >> 1) & 1);
   vec2 p=rect.xy+(uv-0.5)*abs(rect.zw);
   if(rect.z<0.)uv.x=1.-uv.x;
   vec4 bounds=texelFetch(crop,ivec2(min(int(data.x),${shadow - 1}),0),0);
   int sheet=data.x>=${shadow}.0 ? ${images.length} : min(int(data.x)/9,${images.length - 1});
   coord=vec3(data.x>=${shadow}.0 ? uv : bounds.xy+uv*bounds.zw,layer[sheet/4][sheet%4]);
   // An invisible corner of a contact shadow must never cut through an actor.
   float depth=data.x>=${shadow}.0 ? .528 : -data.y*.012;
   gl_Position=vec4((p/screen*2.-1.)*vec2(1.,-1.),depth,1.);
   // Sample the terrain at the base of this edge of the sprite. Large
   // buildings catch more light on the side facing the detonation.
   float east = (p.x-screen.x*.5)*view.x+view.y;
   vec2 location = mat2(axes.x,-axes.y,axes.y,axes.x)*vec2(east,data.y);
   lightField=texture(glow,.5+location/59.).rg*(.86+.14*uv.y);
   tint=data.z;
   opacity=data.w;
 }`,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `
 uniform highp sampler2DArray sheets;
 uniform float day;
 uniform bool occluded;
 uniform vec3 sunlight;
 in vec3 coord;
 in float tint;
 in vec2 lightField;
 in float opacity;
 out vec4 result;
 void main(){
   if(coord.z>=${images.length}.0){
     vec2 p=coord.xy*2.-1.;
     result=vec4(.005,.009,.014,.49*max(0.,1.-dot(p,p)));
     return;
   }
   vec4 c=texture(sheets,coord);
   if(c.a<.18)discard;
   if(occluded){
     vec2 s=2./vec2(textureSize(sheets,0).xy);
     float edge=min(min(texture(sheets,coord-vec3(s.x,0.,0.)).a,
                        texture(sheets,coord+vec3(s.x,0.,0.)).a),
                    min(texture(sheets,coord-vec3(0.,s.y,0.)).a,
                        texture(sheets,coord+vec3(0.,s.y,0.)).a));
     result=vec4(.38,.98,.89,c.a*mix(.77,.29,edge));
     return;
   }
   c.rgb/=c.a;
   float lit=smoothstep(.56,.93,c.r)*smoothstep(.06,.27,c.r-c.b);
   vec3 light=mix(vec3(.46,.57,.74),sunlight,day);
   vec3 col=c.rgb*mix(light,vec3(1.28,1.13,.96),lit);
   vec3 bounce=(c.rgb+.075)*vec3(2.35,1.08,.21)*lightField.r;
   // Cool reflected searchlight on the surfaces the beam actually touches.
   bounce+=(c.rgb+.055)*vec3(.54,.68,.78)*lightField.g;
   result=vec4(col*tint+bounce,c.a*opacity);
 }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const { pages, layers, bounds } = textureLayout()
  // A lookup texture leaves room for more frames on 256-uniform devices.
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, shadow, 1, 0, gl.RGBA, gl.FLOAT, bounds)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.uniform1i(gl.getUniformLocation(program, 'crop'), 2)
  gl.activeTexture(gl.TEXTURE0)
  const table = new Float32Array(Math.ceil(layers.length / 4) * 4)
  table.set(layers)
  gl.uniform4fv(gl.getUniformLocation(program, 'layer[0]'), table)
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
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, 59, 59)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program, 'glow'), 1)
  const view = gl.getUniformLocation(program, 'view')
  const axes = gl.getUniformLocation(program, 'axes')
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
  const silhouette = new Float32Array(256 * 4 * 8)
  const occluded = gl.getUniformLocation(program, 'occluded')
  function restore() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.activeTexture(gl.TEXTURE1)
    gl.useProgram(program)
  }
  let n = 0,
    extra = 0
  return {
    backend: 'WebGL 2',
    recover() {
      // Allocation can fail after the first frame, e.g. on window resize.
      n = extra = 0
      restore()
      gl.colorMask(true, true, true, true)
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.enable(gl.DEPTH_TEST)
      gl.depthMask(true)
      gl.depthFunc(gl.LEQUAL)
    },
    models(data) {
      try {
        return modelScene(gl, data)
      } finally {
        restore()
      }
    },
    draw(k, x, y, w, h, depth, light = 1, opacity = 1, selected = false) {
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
      if (selected && extra < silhouette.length) {
        for (let j = n - 32; j < n; j++) silhouette[extra++] = data[j]
      }
    },
    end(day, region, lighting, scale, u, camera, models) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size, innerWidth, innerHeight)
      gl.uniform1f(sun, day)
      gl.uniform2f(view, 1 / scale, u)
      gl.uniform2f(axes, camera.right, camera.forward)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 59, 59, gl.RG, gl.UNSIGNED_BYTE, lighting)
      gl.uniform3fv(grade, skies[region])
      if (models) {
        camera.grade = skies[region]
        models.render(camera)
        restore()
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n)
      gl.drawElements(gl.TRIANGLES, (n / 32) * 6, gl.UNSIGNED_INT, 0)
      // Only the parts of selected guards hidden by nearer roofs, crowds
      // and trees are visible in this pass. Equal depth is left untouched.
      if (extra) {
        gl.uniform1i(occluded, 1)
        gl.depthMask(false)
        gl.depthFunc(gl.GREATER)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, silhouette, 0, extra)
        gl.drawElements(gl.TRIANGLES, (extra / 32) * 6, gl.UNSIGNED_INT, 0)
        gl.depthMask(true)
        gl.depthFunc(gl.LEQUAL)
        gl.uniform1i(occluded, 0)
        extra = 0
      }
      if (models) {
        models.finish(camera)
        restore()
      }
      n = 0
    },
  }
}
