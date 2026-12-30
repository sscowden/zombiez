// A static g-buffer amortizes the cost of shading at rest. Sprites and moving
// pieces still share an exact depth buffer with the cached geometry every frame.
export function program(gl, [vs, fs]) {
  const id = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(id, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(id)
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id))
  const uniform = {}
  for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(id, i).name
    uniform[name] = gl.getUniformLocation(id, name)
  }
  gl.useProgram(id)
  for (const [name, unit] of Object.entries({
    glow: 1,
    salvage: 3,
    shade: 4,
    noon: 5,
    dusk: 6,
    distanceMap: 7,
    earth: 8,
    markings: 9,
  })) {
    if (uniform[name]) gl.uniform1i(uniform[name], unit)
  }
  return (camera) => {
    gl.useProgram(id)
    const { u, v, dx, dy, right, forward, pitch, day, sun, projection, grade, region } = camera
    if (uniform.bannerTime) gl.uniform1f(uniform.bannerTime, camera.bannerTime ?? 0)
    if (uniform.grid) gl.uniform1i(uniform.grid, +!!camera.grid)
    if (uniform.direct) gl.uniform1i(uniform.direct, +!!camera.direct)
    if (uniform.crop) gl.uniform4fv(uniform.crop, camera.crop)
    if (uniform.view) gl.uniform4f(uniform.view, u, v, dx, dy)
    if (uniform.axes) gl.uniform4f(uniform.axes, right, forward, pitch, Math.sqrt(1 - pitch * pitch))
    if (uniform.day) gl.uniform1f(uniform.day, day)
    if (uniform.time) gl.uniform1f(uniform.time, camera.time)
    if (uniform.crossing) gl.uniform2fv(uniform.crossing, camera.surface.bridge)
    if (uniform.sun) gl.uniform2fv(uniform.sun, sun)
    if (uniform.shadowBox) gl.uniform3fv(uniform.shadowBox, projection)
    if (uniform.grade) gl.uniform3fv(uniform.grade, grade)
    if (uniform.frost) gl.uniform1f(uniform.frost, region === 1 ? 1 : 0)
  }
}

function framebuffer(gl) {
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  return fbo
}

function attach(gl, unit, format, slot, w, h) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
  const filter = unit === 7 ? gl.NEAREST : gl.LINEAR
  for (const what of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, what, filter)
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, tex, 0)
  return tex
}

function check(gl) {
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('Unavailable scene framebuffer')
  }
}

export function shadows(gl, size) {
  const fbo = framebuffer(gl)
  const texture = attach(gl, 4, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, size, size)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  check(gl)
  return {
    begin() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.viewport(0, 0, size, size)
      gl.clear(gl.DEPTH_BUFFER_BIT)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteFramebuffer(fbo)
    },
  }
}

export function target(gl, w, h, smooth) {
  const fbo = framebuffer(gl)
  const colors = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]
  const formats = [gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24]
  const slots = [...colors, gl.DEPTH_ATTACHMENT]
  const textures = slots.map((s, i) => attach(gl, i + 5, formats[i], s, w, h))
  gl.drawBuffers(colors)
  check(gl)
  // Keep the memory budget bounded on high DPI screens. At high pixel
  // densities the browser also filters the final canvas on presentation.
  const samples =
    smooth &&
    w * h < 3_200_000 &&
    [...new Set(formats)].every((format) =>
      gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.includes(4),
    )
      ? 4
      : 0
  const msaa = samples ? framebuffer(gl) : null
  const buffers = []
  if (msaa) {
    slots.forEach((slot, i) => {
      const rb = gl.createRenderbuffer()
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, formats[i], w, h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, rb)
      buffers.push(rb)
    })
    gl.drawBuffers(colors)
    check(gl)
  }
  let sampled
  return {
    begin(antialias = true) {
      sampled = antialias && msaa
      gl.bindFramebuffer(gl.FRAMEBUFFER, sampled || fbo)
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    },
    resolve() {
      if (sampled) {
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo)
        gl.readBuffer(colors[0])
        gl.drawBuffers([colors[0]])
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
        gl.readBuffer(colors[1])
        gl.drawBuffers([gl.NONE, colors[1]])
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
        gl.drawBuffers(colors)
        gl.readBuffer(colors[0])
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, slots)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    },
    dispose() {
      for (const tex of textures) gl.deleteTexture(tex)
      for (const rb of buffers) gl.deleteRenderbuffer(rb)
      gl.deleteFramebuffer(fbo)
      if (msaa) gl.deleteFramebuffer(msaa)
    },
  }
}
