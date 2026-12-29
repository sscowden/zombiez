import { crops, shadow } from './art.js'
// One indexed quad per visible object. Batching the vertices into one draw also
// avoids software WebGL drivers expanding an instanced call into thousands of draws.
export function renderer(canvas, images) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!gl) throw Error('WebGL 2 is required. Enable hardware acceleration and reload.')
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
 uniform vec4 crop[${shadow}];
 out vec3 coord;
 out float tint;
 out float opacity;
 void main(){
   vec2 uv=vec2(gl_VertexID & 1,(gl_VertexID >> 1) & 1);
   vec2 p=rect.xy+(uv-0.5)*abs(rect.zw);
   if(rect.z<0.)uv.x=1.-uv.x;
   vec4 bounds=crop[min(int(data.x),${shadow - 1})];
   coord=vec3(data.x>=${shadow}.0 ? uv : bounds.xy+uv*bounds.zw,floor(data.x/9.));
   gl_Position=vec4((p/screen*2.-1.)*vec2(1.,-1.),-data.y*.012,1.);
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
 in float opacity;
 out vec4 result;
 void main(){
   if(coord.z>=${shadow / 9}.0){
     vec2 p=coord.xy*2.-1.;
     result=vec4(.005,.009,.014,.79*max(0.,1.-dot(p,p)));
     return;
   }
   vec4 c=texture(sheets,coord);
   if(c.a<.18)discard;
   float lit=smoothstep(.56,.93,c.r)*smoothstep(.06,.27,c.r-c.b);
   vec3 light=mix(vec3(.46,.57,.74),sunlight,day);
   vec3 col=c.rgb*mix(light,vec3(1.28,1.13,.96),lit);
   result=vec4(col*tint,c.a*opacity);
 }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.uniform4fv(
    gl.getUniformLocation(program, 'crop[0]'),
    new Float32Array(crops.flat().map((x) => x / 1254)),
  )
  const tex = gl.createTexture(),
    type = gl.TEXTURE_2D_ARRAY
  gl.bindTexture(type, tex)
  const { width, height } = images[0]
  gl.texImage3D(type, 0, gl.RGBA, width, height, images.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  images.forEach((img, i) =>
    gl.texSubImage3D(type, 0, 0, 0, i, width, height, 1, gl.RGBA, gl.UNSIGNED_BYTE, img),
  )
  gl.generateMipmap(type)
  gl.texParameteri(type, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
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
    draw(k, x, y, w, h, depth, light = 1, opacity = 1) {
      if (x + Math.abs(w) < 0 || x - Math.abs(w) > innerWidth || y + h < 0 || y - h > innerHeight) return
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
    end(day, region) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(size, innerWidth, innerHeight)
      gl.uniform1f(sun, day)
      gl.uniform3fv(grade, skies[region])
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n)
      gl.drawElements(gl.TRIANGLES, (n / 32) * 6, gl.UNSIGNED_INT, 0)
      n = 0
    },
  }
}
