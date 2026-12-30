import { camera, header, shadow, sun } from './lighting.js'
import { program } from './passes.js'

const vertex =
  header +
  camera +
  `
layout(location=0) in vec3 position;
layout(location=1) in vec2 parameter;
out vec3 world;
out vec2 local;
void main(){
    world=position;
    local=parameter;
    gl_Position=project(position);
}`
const terrain =
  header +
  camera +
  sun +
  shadow +
  `
uniform sampler2D earth,salvage;
uniform float frost,day;
uniform bool direct;
in vec3 world;
in vec2 local;
layout(location=0) out vec4 noon;
layout(location=1) out vec4 night;
void main(){
    vec3 N=normalize(cross(dFdx(world),dFdy(world)));
    if(N.y<0.) N=-N;
    vec3 L=normalize(vec3(sun.x,1.,sun.y));
    float side=dot(L,N)-L.y;
    vec3 ground=texture(earth,.5+world.xz/64.).rgb;
    vec3 grit=texture(salvage,.686+.295*abs(fract(world.xz*.155)*2.-1.)).rgb;
    float slope=smoothstep(.02,.14,world.y);
    bool bank=local.y==0.;
    float lift=bank?1.-smoothstep(.08,.55,local.x):slope;
    if(lift<.004)discard;
    vec3 lichen=grit*mix(vec3(.68,.76,.71),vec3(1.68,1.78,1.97),frost);
    vec3 stone=mix(ground,lichen,(bank?.85:.42)*lift);
    float shade=contact(world,.005);
    vec3 lit=stone*(1.+(side*.7+.14)*lift)*(.56+.44*shade);
    if(bank) lit*=.65+.35*smoothstep(-.065,.052,world.y);
    noon=vec4(lit,1.);
    night=vec4(lit*vec3(.38,.429,.519)+vec3(.014,.038,.077),1.);
    if(direct)noon=mix(night,noon,day);
}`
const water =
  header +
  camera +
  sun +
  shadow +
  `
uniform sampler2D salvage,earth;
uniform float day,frost,time;
uniform vec2 crossing;
in vec3 world;
in vec2 local;
out vec4 result;
float ripples(vec2 a){
    // Irregular flecks in the oxidized metal double as a seamless wave field.
    vec2 tile=vec2(.374,.039)+.257*abs(fract(a*.5)*2.-1.);
    return texture(salvage,tile).r;
}
void main(){
    vec2 p=world.xz;
    float edge=smoothstep(.725,.982,abs(local.x));
    float sunlit=contact(world,.005);
    if(frost>.5){
        vec3 ice=texture(earth,.5+p/64.).rgb;
        vec3 glaze=mix(vec3(.035,.046,.058),vec3(.125,.149,.173),edge);
        result=vec4((ice+glaze)*(.617+.383*sunlit)*mix(vec3(.41,.58,.746),vec3(1.),day),1.);
        return;
    }
    vec2 waves=vec2((axes.x*p.x-axes.y*p.y)*.177,(axes.y*p.x+axes.x*p.y)*.771);
    waves.y+=.018*sin(waves.x*54.+time*.97)+cos(waves.y*11.+time*.24)*.012;
    waves.x+=.027*sin(11.*waves.y+.51*time);
    float a=ripples(waves*vec2(.31,.861)+vec2(time*.009,.011*time));
    float b=ripples(waves*vec2(.457,.615)-vec2(time*.013,time*.014));
    float ridge=(a-.467)*.71+(b-.467)*.52;
    float gleam=smoothstep(.092,.242,ridge);
    vec3 stream=vec3(.055,.151,.169)+vec3(.23,.341,.375)*ridge*.58;
    vec3 reflection=stream*(.63+.37*sunlit)*(1.-.28*edge)+vec3(.32,.41,.44)*gleam*gleam*(.26+edge*.36);
    float band=sin(local.x*41.+local.y*7.+time*.68+ridge*9.);
    reflection+=vec3(.306,.355,.312)*edge*max(0.,band)*(.21+ridge);
    vec3 water=reflection*mix(vec3(.41,.47,.58),vec3(1.),day);
    vec2 dist=p-crossing;
    for(int i=0;i<4;i++){
        float u=i%2==0?2.46:-2.46;
        float v=i<2?.919:-.919;
        vec2 d=dist-vec2(u+v,v-u)*.70710678;
        float offset=dot(vec2(axes.x,-axes.y),d);
        float len=dot(axes.yx,d);
        float focus=abs(offset+ridge*.91);
        float mask=exp(-focus*5.-abs(len-.74)*1.41);
        water+=vec3(.896,.46,.165)*mask*(.107+.76*gleam)*mix(1.,.34,day);
    }
    result=vec4(water,1.);
}`

function patch(gl) {
  const vao = gl.createVertexArray(),
    vertices = gl.createBuffer(),
    index = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0)
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12)
  let count = 0,
    ready
  return {
    set(mesh) {
      if (ready === mesh) return false
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
      gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(mesh.points), gl.STATIC_DRAW)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from(mesh.indices), gl.STATIC_DRAW)
      count = mesh.indices.length
      ready = mesh
      return true
    },
    draw() {
      if (!count) return
      gl.bindVertexArray(vao)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
    },
  }
}

export function relief(gl) {
  const land = program(gl, [vertex, terrain]),
    river = program(gl, [vertex, water])
  const hills = patch(gl),
    banks = patch(gl),
    channel = patch(gl)
  const texture = gl.createTexture(),
    wash = gl.createTexture()
  let current,
    revision = 0
  function prepare(surface) {
    if (!surface) return false
    if (current !== surface) {
      current = surface
      gl.activeTexture(gl.TEXTURE8)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      const proxy = document.createElement('canvas')
      proxy.width = proxy.height = 3072
      proxy.getContext('2d').drawImage(surface.paper, 0, 0, 3072, 3072)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, proxy)
      gl.generateMipmap(gl.TEXTURE_2D)
      proxy.width = proxy.height = 0
      revision = 0
      channel.set(surface.water)
      banks.set(surface.banks)
    }
    const update = revision !== surface.revision
    if (update) {
      gl.activeTexture(gl.TEXTURE9)
      gl.bindTexture(gl.TEXTURE_2D, wash)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, surface.markings)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      revision = surface.revision
    }
    return hills.set(surface.hills) || update
  }
  return {
    prepare,
    ground(camera) {
      if (!current) return
      land(camera)
      hills.draw()
      banks.draw()
    },
    stream(camera) {
      if (!current?.bridge) return
      river(camera)
      channel.draw()
    },
  }
}
