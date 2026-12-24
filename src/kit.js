import * as THREE from 'three'
export const U = { uTime: { value: 0 }, uNight: { value: 0 } }
export const lambert = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o })
const cache = {}
export const flat = (c) => (cache[c] ??= lambert(c))
export function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
export function fitText(g, text, max, size, font = '"Bowlby One"') { do { g.font = `${size}px ${font}`; size -= 2 } while (g.measureText(text).width > max && size > 10) }
export function box(parent, w, h, d, color, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'object' ? color : flat(color))
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m
}
export function cyl(parent, r1, r2, h, color, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), typeof color === 'object' ? color : flat(color))
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m
}
