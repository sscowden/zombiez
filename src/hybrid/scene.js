import { frameFor, windowUV } from './framing.js'
import { relief } from './relief.js'
import { fixtures } from './lights.js'
import { cast, composite, depth, material, silhouette, blueprint } from './lighting.js'
import { program, shadows, target } from './passes.js'

function batch(gl, mesh, geometry) {
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  // The build preview and completed building use the same geometry.
  // Only the transforms need independent buffers.
  if (!geometry.has(mesh)) {
    const vertex = gl.createBuffer(),
      index = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vertex)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
    geometry.set(mesh, { vertex, index })
  } else {
    const { vertex, index } = geometry.get(mesh)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertex)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
  }
  const type = mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
  const instances = gl.createBuffer()
  let offset = 0
  const fields = [3, 3, 2, 3, 2, 4, 4, 4]
  for (const [index, size] of fields.entries()) {
    if (index === 5) {
      offset = 0
      gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    }
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, index < 5 ? 52 : 48, offset)
    if (index >= 5) gl.vertexAttribDivisor(index, 1)
    offset += 4 * size
  }
  let pending = new Float32Array(12 * 8),
    cursor = 0,
    count = 0,
    dirty = true
  function put(value) {
    value = Math.fround(value)
    if (pending[cursor] !== value) {
      pending[cursor] = value
      dirty = true
    }
    cursor++
  }
  return {
    add(x, y, z, yaw, size, pitch, height, patina, light, roll) {
      if (cursor === pending.length) {
        const more = new Float32Array(pending.length * 2)
        more.set(pending)
        pending = more
      }
      put(x)
      put(y)
      put(z)
      put(size)
      put(Math.cos(yaw))
      put(Math.sin(yaw))
      put(Math.cos(pitch))
      put(Math.sin(pitch))
      put(height)
      put(patina)
      put(light)
      put(roll)
    },
    sync() {
      const update = dirty || count !== cursor / 12
      count = cursor / 12
      if (update && count) {
        gl.bindBuffer(gl.ARRAY_BUFFER, instances)
        gl.bufferData(gl.ARRAY_BUFFER, pending, gl.DYNAMIC_DRAW, 0, cursor)
      }
      dirty = false
      cursor = 0
      return update
    },
    draw() {
      if (!count) return
      gl.bindVertexArray(vao)
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.indices.length, type, 0, count)
    },
  }
}

export function modelScene(gl, { meshes, texture }) {
  const setup = (shader) => program(gl, shader)
  const project = setup(depth),
    ground = setup(cast),
    outline = setup(silhouette),
    ghost = setup(blueprint),
    solid = setup(material(false)),
    moving = setup(material(true)),
    relight = setup(composite)

  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, texture)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  if (anisotropy)
    gl.texParameterf(
      gl.TEXTURE_2D,
      anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
    )
  const shadow = shadows(gl, 2048)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const reliefs = relief(gl)
  const lights = fixtures(gl)
  const empty = gl.createVertexArray()
  const geometry = new Map()
  const structures = new Map(),
    motions = new Map(),
    transparent = new Map()
  const banners = new Map(),
    plan = new Map()
  function preview(name, x, y, z, yaw = 0, size = 1, pitch = 0, ok = true) {
    const mesh = meshes.get(name)
    if (!mesh) return
    if (!plan.has(name)) plan.set(name, batch(gl, mesh, geometry))
    plan.get(name).add(x, y, z, yaw, size, pitch, 1, 1, +ok, 0)
  }
  let cache,
    dimensions,
    orientation,
    sky,
    frame,
    previous,
    settleAt = 0,
    sharpenAt = 0
  const draw = (list) => {
    for (const item of list.values()) item.draw()
  }
  function fullscreen(pass, camera) {
    pass(camera)
    gl.bindVertexArray(empty)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function add(
    name,
    x,
    y,
    z,
    yaw = 0,
    size = 1,
    pitch = 0,
    height = 1,
    patina = 1,
    powered = 1,
    mobile = false,
    roll = 0,
  ) {
    const list =
      name === 'glass' ? transparent : name === 'standard' ? banners : mobile ? motions : structures
    let item = list.get(name)
    if (!item) {
      const mesh = meshes.get(name)
      if (!mesh) return false
      list.set(name, (item = batch(gl, mesh, geometry)))
    }
    item.add(x, y, z, yaw, size, pitch, height, patina, powered, roll)
    return true
  }
  function begin(view) {
    // Only translations reuse a rendered image. For live changes in angle
    // and scale go straight to the window, with the same mesh shader and
    // shadow map. Rebuild multisample antialiasing once the camera rests.
    if (
      previous &&
      (previous.right !== view.right ||
        previous.forward !== view.forward ||
        previous.pitch !== view.pitch ||
        previous.dx !== view.dx)
    )
      settleAt = performance.now() + 106
    view.translating = !!previous && (previous.u !== view.u || previous.v !== view.v) && !view.full
    previous = view
    view.direct = !view.full && performance.now() < settleAt
    frame = frameFor(view, gl.canvas.width, gl.canvas.height, frame)
    view.crop = windowUV(view, frame)
  }
  function visible(x, z, radius) {
    const { right, forward, pitch, u, v, dx, dy } = previous.direct ? previous : frame
    return (
      Math.abs(right * x - forward * z - u) < dx + radius &&
      Math.abs(forward * x + right * z - v) * pitch < dy + radius
    )
  }
  function render(view) {
    if (!view.crop) begin(view)
    const camera = { ...view, ...frame }
    let dirty = reliefs.prepare(camera.surface)
    for (const item of structures.values()) if (item.sync()) dirty = true
    for (const item of motions.values()) item.sync()
    for (const item of transparent.values()) item.sync()
    for (const item of banners.values()) item.sync()
    const { width, height } = gl.canvas
    const { fast, dx, dy, u, v, right, forward, pitch, region, angle } = camera
    const size = [frame.cols, frame.rows, fast].join('/')
    if (size !== dimensions) {
      cache?.dispose()
      cache = target(gl, frame.cols, frame.rows, !fast)
      dimensions = size
      dirty = true
    }
    const placement = [dx, dy, u, v, right, forward, pitch, region, camera.grid].join('/')
    const radius = Math.max(7, Math.hypot(dx, dy / pitch) + 5)
    const sx = Math.round((right * u + forward * v) / 4) * 4
    const sz = Math.round((right * v - forward * u) / 4) * 4
    const time = Math.round(angle * 10) / 10
    camera.projection = [sx, sz, 1 / (2 * radius)]
    camera.sun = [0.74 * time + 0.21, 0.37 - 0.61 * time]
    const sunlight = [sx, sz, radius, time].join('/')
    gl.disable(gl.BLEND)
    if ((!view.direct && (dirty || !orientation)) || sunlight !== sky) {
      shadow.begin()
      project(camera)
      draw(structures)
    }
    view.sun = camera.sun
    view.projection = camera.projection
    if (view.translating && sharpenAt) sharpenAt = performance.now() + 179
    const refine = sharpenAt && performance.now() >= sharpenAt
    if (view.direct) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      gl.disable(gl.DEPTH_TEST)
      fullscreen(ground, view)
      gl.enable(gl.DEPTH_TEST)
      reliefs.ground(view)
      moving(view)
      draw(structures)
      orientation = null
    } else if (dirty || refine || !orientation || orientation !== placement || sunlight !== sky) {
      cache.begin(!view.translating)
      sharpenAt = view.translating ? performance.now() + 179 : 0
      gl.disable(gl.DEPTH_TEST)
      fullscreen(ground, camera)
      gl.enable(gl.DEPTH_TEST)
      reliefs.ground(camera)
      solid(camera)
      draw(structures)
      cache.resolve()
      orientation = placement
    }
    gl.viewport(0, 0, width, height)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    sky = sunlight
    if (!view.direct) fullscreen(relight, view)
    gl.depthMask(false)
    reliefs.stream(view)
    gl.depthMask(true)
    moving(view)
    draw(motions)
    gl.depthMask(false)
    draw(transparent)
    gl.depthMask(true)
    moving({ ...view, bannerTime: view.time })
    draw(banners)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(null)
  }
  function finish(camera) {
    lights.draw(camera)
    if (camera.preview) {
      for (const item of plan.values()) item.sync()
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.colorMask(false, false, false, false)
      outline(camera)
      draw(plan)
      gl.colorMask(true, true, true, true)
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      ghost(camera)
      draw(plan)
    }
    gl.bindVertexArray(null)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.activeTexture(gl.TEXTURE1)
  }
  return { meshes, add, render, lights, finish, begin, visible, preview }
}
