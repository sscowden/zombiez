// A small guard band lets panning sample an already shaded scene. Retain
// full texel density. Since the camera is orthographic cached depth stays
// valid for translations, including while an actor walks behind a roof.
export function frameFor(view, width, height, last) {
  const { u, v, dx, dy, pitch, right, forward } = view
  const pad = Math.max(
    0,
    Math.min(240, Math.round((Math.sqrt((width - height) ** 2 + 4 * 3_080_000) - width - height) / 4)),
  )
  const padX = Math.min(pad, Math.round(width * 0.15))
  const padY = Math.min(pad, Math.round(height * 0.19))
  const extraX = (padX * dx * 2) / width,
    extraY = (padY * dy * 2) / height
  const same =
    last &&
    last.width === width &&
    last.height === height &&
    last.right === right &&
    last.forward === forward &&
    last.pitch === pitch &&
    last.spanX === dx &&
    last.spanY === dy
  if (same && Math.abs(u - last.u) <= extraX && Math.abs(v - last.v) * pitch <= extraY) return last
  const moveX = same ? u - last.u : 0,
    moveY = same ? (v - last.v) * pitch : 0
  // Look a few tiles ahead for continuous keyboard and drag movement.
  const lead = Math.hypot(moveX, moveY) < Math.max(extraX, extraY) * 1.5 ? 0.52 : 0
  return {
    u: u + Math.sign(moveX) * extraX * lead,
    v: v + (Math.sign(moveY) * extraY * lead) / pitch,
    dx: dx + extraX,
    dy: dy + extraY,
    spanX: dx,
    spanY: dy,
    right,
    forward,
    pitch,
    width,
    height,
    cols: width + 2 * padX,
    rows: height + 2 * padY,
  }
}

export function windowUV(view, frame) {
  return [
    view.dx / frame.dx,
    view.dy / frame.dy,
    0.5 + ((view.u - frame.u) * 0.5) / frame.dx,
    0.5 - ((view.v - frame.v) * frame.pitch * 0.5) / frame.dy,
  ]
}
