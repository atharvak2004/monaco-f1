import * as THREE from 'three'
import * as CANNON from 'cannon-es'

// ── shared uniforms ─────────────────────────────────────────
export const U = {
  uTime: { value: 0 },
  uReveal: { value: 5.2 },              // radius of the visible world (intro)
  uOrigin: { value: new THREE.Vector2() },
  uCar: { value: new THREE.Vector3() },
  uFocus: { value: new THREE.Vector2() },
}

// Every material passes through here so the intro can reveal the world by radius.
export function reveal(m, extra) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = 'varying vec2 vRev;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 rw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        rw = instanceMatrix * rw;
      #endif
      vRev = (modelMatrix * rw).xz;`)
    s.fragmentShader = 'uniform float uReveal; uniform vec2 uOrigin; varying vec2 vRev;\n' + s.fragmentShader
      .replace('void main() {', `void main() {
        float rd = uReveal - distance(vRev, uOrigin);
        if (rd < 0.) discard;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = mix(vec3(1., .8, .4), gl_FragColor.rgb, smoothstep(.06, .1, rd));`)
    extra?.(s)
  }
  m.customProgramCacheKey = () => (extra ? extra.toString() : 'reveal')
  return m
}
export const lambert = (color, o = {}) => reveal(new THREE.MeshLambertMaterial({ color, ...o }))
const cache = {}
export const flat = (color) => (cache[color] ??= lambert(color))

// ── geography ───────────────────────────────────────────────
export const SIZE = 170
export const RING = 41
export const shoreR = (x, z) => { const a = Math.atan2(z, x); return 55 + 2.6 * Math.sin(3 * a + 1) + 1.6 * Math.sin(5 * a) }
export const shoreDist = (x, z) => Math.hypot(x, z) - shoreR(x, z)     // >0 is in the sea
export const onPier = (x, z) => Math.abs(x) < 3.2 && z > 40 && z < 68.5
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const ground = (x, z) => -2.4 * sm(-2, 8, shoreDist(x, z))
export const sink = (x, z) => (onPier(x, z) ? 0 : ground(x, z))

export const roads = [[0, 0, RING, 0], [0, 0, -RING, 0], [0, 0, 0, -RING], [0, 0, 0, 50], [-9, 3, -19, 21], [0, -10.5, 12, -9.8]]
export const pads = [[0, 1, 10], [-19, 21, 6], [-24, 0, 5], [12, -9.8, 3.4]]
export function roadDist(x, z) {
  let d = Math.abs(Math.hypot(x, z) - RING) - 3
  for (const [a, b, c, e] of roads) {
    const vx = c - a, vz = e - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz)))
    d = Math.min(d, Math.hypot(x - a - vx * t, z - b - vz * t) - 2.8)
  }
  for (const [a, b, r] of pads) d = Math.min(d, Math.hypot(x - a, z - b) - r)
  return d
}

export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ── physics ─────────────────────────────────────────────────
export const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) })
world.broadphase = new CANNON.SAPBroadphase(world)
world.allowSleep = true
world.solver.iterations = 8
world.defaultContactMaterial.friction = 0.35
world.defaultContactMaterial.restitution = 0.15
export const carMat = new CANNON.Material('car'), ballMat = new CANNON.Material('ball')
world.addContactMaterial(new CANNON.ContactMaterial(carMat, ballMat, { friction: 0, restitution: 0.7 }))   // a clean strike
const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() })
floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
floor.aabbNeedsUpdate = true          // cannon caches the box from before the rotation
world.addBody(floor)

export const dynamics = []
export function addStatic(shape, x, y, z, ry = 0, rx = 0) {
  const b = new CANNON.Body({ mass: 0, shape, position: new CANNON.Vec3(x, y, z) })
  b.quaternion.setFromEuler(rx, ry, 0, 'YXZ'); b.aabbNeedsUpdate = true; world.addBody(b); return b
}
export const boxShape = (w, h, d) => new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2))
export function addDynamic(mesh, shape, mass, { asleep = true, damping = 0.15 } = {}) {
  const b = new CANNON.Body({ mass, shape, allowSleep: true, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.6, linearDamping: damping, angularDamping: damping })
  b.position.copy(mesh.position); b.quaternion.copy(mesh.quaternion); b.aabbNeedsUpdate = true
  world.addBody(b); if (asleep) b.sleep()
  const d = { mesh, body: b, p: b.position.clone(), q: b.quaternion.clone() }
  dynamics.push(d); return d
}
export function resetDynamic(d) {
  d.body.position.copy(d.p); d.body.quaternion.copy(d.q); d.body.velocity.setZero(); d.body.angularVelocity.setZero()
  d.body.previousPosition.copy(d.p); d.body.interpolatedPosition.copy(d.p); d.body.interpolatedQuaternion.copy(d.q); d.body.aabbNeedsUpdate = true; d.fresh = true; d.body.sleep()
}

// ── small mesh helpers ──────────────────────────────────────
export function box(parent, w, h, d, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'object' ? color : flat(color))
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m
}
export function cyl(parent, r1, r2, h, color, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), typeof color === 'object' ? color : flat(color))
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
export function fitText(g, text, max, size, font = '"Bowlby One"') {
  do { g.font = `${size}px ${font}`; size -= 2 } while (g.measureText(text).width > max && size > 10)
}
