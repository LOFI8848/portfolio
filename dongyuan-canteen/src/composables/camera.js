import { reactive } from 'vue'

const HOME = { r: 15.4, theta: 0, phi: 1.44, tx: 0, ty: 1.55, tz: -4.6 }

export const camState = reactive({
  cur: { ...HOME },
  goal: { ...HOME },
  ready: false,
})

export function clampGoal() {
  const g = camState.goal
  g.r = Math.min(16, Math.max(4.6, g.r))
  g.theta = Math.min(0.82, Math.max(-0.82, g.theta))
  const phiMin = Math.max(0.85, Math.acos(Math.min(0.99, (5.1 - g.ty) / g.r)))
  const phiMax = Math.min(1.52, Math.acos(Math.max(-0.99, (1.05 - g.ty) / g.r)))
  g.phi = Math.min(phiMax, Math.max(phiMin, g.phi))
}

export function focusStall(stall, offsetX = 1.15) {
  const g = camState.goal
  g.tx = Math.min(13, Math.max(-13, stall.x + offsetX))
  g.ty = 1.78
  g.tz = -8.05
  g.r = 8.4
  g.theta = 0
  g.phi = 1.46
  clampGoal()
}

export function resetView() {
  Object.assign(camState.goal, HOME)
  clampGoal()
}

export function orbitBy(dx, dy) {
  const g = camState.goal
  g.theta -= dx * 0.005
  g.phi -= dy * 0.0035
  clampGoal()
}

export function zoomBy(delta) {
  const g = camState.goal
  g.r *= 1 + delta * 0.0011
  clampGoal()
}

export function stepCamera(camera, dt) {
  if (!camera) return
  const c = camState.cur
  const g = camState.goal

  if (!camState.ready) {
    Object.assign(c, g)
    camState.ready = true
  }

  const k = 1 - Math.exp(-dt * 7.5)
  c.r += (g.r - c.r) * k
  c.theta += (g.theta - c.theta) * k
  c.phi += (g.phi - c.phi) * k
  c.tx += (g.tx - c.tx) * k
  c.ty += (g.ty - c.ty) * k
  c.tz += (g.tz - c.tz) * k

  const sp = Math.sin(c.phi)
  camera.position.set(
    c.tx + c.r * sp * Math.sin(c.theta),
    c.ty + c.r * Math.cos(c.phi),
    c.tz + c.r * sp * Math.cos(c.theta),
  )
  camera.lookAt(c.tx, c.ty, c.tz)
}
