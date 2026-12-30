// Additive lights share the scene's depth test. A beam is a tapered volume
// between the actual lens and a pool of light on the ground. The angular
// falloff keeps its edges soft in the fog, including when seen end-on.
import { program } from './passes.js'
import { header, camera } from './lighting.js'

const glow = [
  header +
    camera +
    `
layout(location=0) in vec4 lamp;
layout(location=1) in vec4 intensity;
out vec2 p;
out vec4 color;
void main(){
    p=2.*vec2(gl_VertexID&1,gl_VertexID>>1)-1.;
    gl_Position=project(lamp.xyz);
    gl_Position.xy+=p*lamp.w/view.zw;
    gl_Position.z-=.00067;
    color=intensity;
}`,
  header +
    `
in vec2 p;
in vec4 color;
out vec4 result;
void main(){
    float r2=dot(p,p);
    float gain=max(0.,exp(-5.*r2)-.00674);
    result=vec4(color.rgb*color.a*(gain*.61+gain*gain*.19+exp(-60.*r2)*.85),0.);
}`,
]

const shaft = [
  header +
    camera +
    `
layout(location=0) in vec4 lamp;
layout(location=1) in vec4 target;
out float radial, t;
out vec3 xyz;
out float energy;
void main(){
    float a=6.2831853*float(gl_VertexID/2)/32.;
    vec3 axis=normalize(target.xyz-lamp.xyz);
    vec3 x=normalize(cross(vec3(0,1,0),axis));
    vec3 y=cross(axis,x);
    vec3 normal=cos(a)*x+sin(a)*y;
    t=float(gl_VertexID&1);
    xyz=mix(lamp.xyz,target.xyz,t)+normal*mix(.079,lamp.w,t);
    // Fade through the footprint instead of ending on a hard ellipse.
    xyz+=axis*t*lamp.w*.42;
    gl_Position=project(xyz);
    vec3 viewDir=vec3(axes.y*axes.w,axes.z,axes.x*axes.w);
    vec3 plane=viewDir-axis*dot(axis,viewDir);
    radial=dot(normal,normalize(plane+vec3(.0001)));
    energy=target.w;
}`,
  header +
    `
in float radial,t,energy;
in vec3 xyz;
out vec4 result;
void main(){
    float silhouette=radial*radial;
    float gradient=silhouette*(.35+.65*silhouette);
    float f=energy*gradient*(.22+.78*exp(-3.8*t))*(1.-smoothstep(.72,1.,t));
    float start=smoothstep(-.02,.032,t);
    float ground=smoothstep(-.04,.29,xyz.y);
    result=vec4(mix(vec3(1.,.86,.61),vec3(.73,.85,.96),smoothstep(0.,.51,t))*f*start*ground*.25,0.);
}`,
]

function stream(gl, shader, vertices) {
  const use = program(gl, shader)
  const vao = gl.createVertexArray(),
    buf = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16)
    gl.vertexAttribDivisor(i, 1)
  }
  let data = new Float32Array(8 * 32),
    n = 0
  return {
    add(x, y, z, w, r, g, b, a) {
      if (a <= 0.001) return
      if (n === data.length) {
        const more = new Float32Array(data.length * 2)
        more.set(data)
        data = more
      }
      data[n++] = x
      data[n++] = y
      data[n++] = z
      data[n++] = w
      data[n++] = r
      data[n++] = g
      data[n++] = b
      data[n++] = a
    },
    draw(view) {
      if (!n) return
      use(view)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW, 0, n)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, n / 8)
      n = 0
    },
  }
}
export function fixtures(gl) {
  const bulbs = stream(gl, glow, 4),
    beams = stream(gl, shaft, 66)
  gl.bindVertexArray(null)
  return {
    bulb: bulbs.add,
    beam: beams.add,
    draw(camera) {
      gl.depthMask(false)
      gl.blendFunc(gl.ONE, gl.ONE)
      beams.draw(camera)
      bulbs.draw(camera)
      gl.depthMask(true)
    },
  }
}
