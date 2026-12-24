import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TTFLoader } from 'three/examples/jsm/loaders/TTFLoader.js'
import fontUrl from '@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff?url'
import { U, lambert, flat, rng, canvasTex, fitText, box, cyl } from './kit.js'
import { N, DS, H, K, WL, WR, X, Z, TX, TZ, at, wrap, nearest, inside, ground, marks, between, inTunnel } from './track.js'
import { content } from './content.js'

const rand = rng(11), INK = '#1c2436', PAPER = '#fff6e6', RED = '#d8121b'
export const glow = [], halos = []
const G = (g, m, scene, cast = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; scene.add(o); return o }

// Sweeps a cross-section along the lap. prof(i) returns [[offset, height, u], ...]
function ribbon(i0, i1, prof, vLen = 1, stepBy = 1) {
  const pos = [], uv = [], ix = []; let cols = 0, rows = 0
  for (let i = i0; i <= i1; i += stepBy) {
    const k = wrap(i), pr = prof(k, i); cols = pr.length
    for (const [d, y, u] of pr) { pos.push(X[k] - TZ[k] * d, H[k] + y, Z[k] + TX[k] * d); uv.push(u, (i * DS) / vLen) }
    if (rows++) for (let c = 0; c < cols - 1; c++) { const a = (rows - 2) * cols + c, b = a + cols; ix.push(a, a + 1, b, a + 1, b + 1, b) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}
const DBL = { side: THREE.DoubleSide }

export function buildRoad(scene) {
  const asphalt = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#6d6b70'; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rand() > 0.5 ? '255,250,240' : '20,18,30'},${rand() * 0.1})`; g.fillRect(rand() * w, rand() * h, 2, 2) }
    for (const x of [0.36, 0.62]) { const l = g.createLinearGradient(w * (x - 0.13), 0, w * (x + 0.13), 0); l.addColorStop(0, 'rgba(25,22,32,0)'); l.addColorStop(0.5, 'rgba(25,22,32,.38)'); l.addColorStop(1, 'rgba(25,22,32,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h) }
    g.fillStyle = 'rgba(30,28,38,.22)'; g.fillRect(w * 0.1, h * 0.2, w * 0.3, h * 0.16); g.fillRect(w * 0.55, h * 0.66, w * 0.3, h * 0.12)
    g.fillStyle = '#f4f1ea'; g.fillRect(w * 0.015, 0, 9, h); g.fillRect(w * 0.985 - 9, 0, 9, h)
  }, true)
  G(ribbon(0, N, (k) => [[-WL[k] + 1.1, 0, 0], [0, 0.04, 0.5], [WR[k] - 1.1, 0, 1]], 30), lambert('#fff', { map: asphalt, ...DBL }), scene)
  G(ribbon(0, N, (k) => [[-WL[k] - 0.2, 0.02, 0], [-WL[k] + 1.15, -0.01, 1]]), lambert('#b3a898', DBL), scene)
  G(ribbon(0, N, (k) => [[WR[k] - 1.15, -0.01, 0], [WR[k] + 0.2, 0.02, 1]]), lambert('#b3a898', DBL), scene)
  // kerbs wherever the road bends
  const kerb = canvasTex(64, 128, (g) => { g.fillStyle = '#f6f2ea'; g.fillRect(0, 0, 64, 128); g.fillStyle = RED; g.fillRect(0, 0, 64, 64) }, true), km = lambert('#fff', { map: kerb, ...DBL })
  const bend = K.map((_, i) => { let m = 0; for (let j = -6; j <= 6; j++) m = Math.max(m, Math.abs(K[wrap(i + j)])); return m > 0.011 })
  for (let i = 0; i < N; i++) if (bend[i] && !bend[wrap(i - 1)]) {
    let e = i; while (bend[wrap(e)]) e++
    G(ribbon(i, e, (k) => [[-WL[k] + 0.35, 0.09, 0], [-WL[k] + 1.6, 0.03, 1]], 3), km, scene); G(ribbon(i, e, (k) => [[WR[k] - 1.6, 0.03, 0], [WR[k] - 0.35, 0.09, 1]], 3), km, scene)
  }
  // barriers printed with your name and skills
  const words = [content.name, ...content.skills], cols = ['#f4f1ea', RED, INK, '#f2b632', '#f4f1ea', '#1f6fb5']
  const boards = canvasTex(4096, 128, (g, w, h) => {
    const n = 8, W = w / n
    for (let i = 0; i < n; i++) { const c = cols[i % cols.length]; g.fillStyle = c; g.fillRect(i * W, 0, W, h); g.fillStyle = c === '#f4f1ea' || c === '#f2b632' ? INK : '#fff'; const t = words[i % words.length]; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, t, W - 60, 74); g.fillText(t, i * W + W / 2, h / 2 + 4) }
  }, true)
  const wallMat = (flip) => { const m = lambert('#fff', { map: boards.clone(), ...DBL }); m.map.repeat.set(flip, 1); return m }
  for (const s of [-1, 1]) {
    const W = s < 0 ? WL : WR, wall = ribbon(0, N, (k) => [[s * (W[k] + 0.02), 0, 0], [s * (W[k] + 0.02), 1.05, 1]], 72)
    const uv = wall.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
    G(wall, wallMat(-s), scene, true)
    G(ribbon(0, N, (k) => [[s * (W[k] + 0.02), 1.05, 0], [s * (W[k] + 0.35), 1.05, 1], [s * (W[k] + 0.35), -9, 1]]), lambert('#b9ad9d', DBL), scene)
  }
  // catch fencing on the land side
  const net = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(40,46,60,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64) }, true)
  const fm = new THREE.MeshBasicMaterial({ map: net, transparent: true, opacity: 0.45, depthWrite: false, ...DBL })
  const f1 = marks.tunnelIn, f0 = marks.rascasse
  for (const [a, b, s] of [[f0, N + f1, -1], [marks.tunnelOut, N + f1, 1]]) {
    const W = s < 0 ? WL : WR; G(ribbon(a, b, (k) => [[s * (W[k] + 0.2), 1.05, 0], [s * (W[k] + 0.2), 3, 3], [s * (W[k] - 0.25), 3.5, 4]], 0.65), fm, scene).receiveShadow = false
  }
  const posts = []; const pg = new THREE.BoxGeometry(0.09, 2.6, 0.09), o = new THREE.Object3D()
  for (let i = 0; i < N; i += 3) for (const s of [-1, 1]) if (!inTunnel(i) && (s > 0 || between(i, f0, f1))) { const p = at(i, s * ((s < 0 ? WL : WR)[i] + 0.25)); o.position.set(p.x, p.y + 2.1, p.z); o.updateMatrix(); posts.push(o.matrix.clone()) }
  const pm = new THREE.InstancedMesh(pg, flat('#4a5163'), posts.length); posts.forEach((m, i) => pm.setMatrixAt(i, m)); pm.frustumCulled = false; scene.add(pm)

  // grid slots and finish line
  const white = lambert(PAPER), put = (m, i, d) => { const p = at(i, d); m.rotation.order = 'YXZ'; m.position.set(p.x, p.y + 0.06, p.z); m.rotation.y = p.yaw; m.rotation.x = -p.pitch; scene.add(m); m.receiveShadow = true; return m }
  for (let k = 0; k < 12; k++) { const g = mergeGeometries([new THREE.PlaneGeometry(2.4, 0.16).rotateX(-Math.PI / 2), ...[-1.2, 1.2].map((x) => new THREE.PlaneGeometry(0.16, 1.2).rotateX(-Math.PI / 2).translate(x, 0, -0.6))]); put(new THREE.Mesh(g, white), -3 - k * 4, k % 2 ? -2.6 : 2.6) }
  const chk = canvasTex(512, 64, (g) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? INK : PAPER; g.fillRect(i * 16, j * 16, 16, 16) } })
  put(new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.5).rotateX(-Math.PI / 2), lambert('#fff', { map: chk })), 0, 0)
}

export function buildLand(scene) {
  const W = 1080, D = 1300, nx = 216, nz = 260, g = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3)
  const stone = new THREE.Color('#cdbb9f'), green = new THREE.Color('#8a9a5a'), dry = new THREE.Color('#b9a46a'), rock = new THREE.Color('#a8937c'), t = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), q = ground(x, z); p.setY(i, q.h)
    const n = Math.sin(x * 0.05) * Math.cos(z * 0.043) * 0.5 + 0.5
    t.copy(green).lerp(dry, n); const k = q.ins ? 1 : Math.max(0, 1 - Math.max(0, q.d - 24) / 26); t.lerp(stone, k); if (q.sea > 0.35 || q.h < 1.5) t.lerp(rock, 0.8); t.toArray(c, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals()
  G(g, lambert('#fff', { vertexColors: true }), scene)
  // harbour promenade and quay wall
  G(ribbon(marks.tunnelOut + 6, marks.rascasse - 40, (k) => [[-WL[k] - 0.3, -0.05, 0], [-WL[k] - 9, -0.05, 1], [-WL[k] - 9, -5, 1.2]]), lambert('#d6c6aa', DBL), scene)
}

export const seaU = { uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() }, uFog: { value: new THREE.Color() } }
export function buildSea(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...seaU, uTime: U.uTime },
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `varying vec3 vP; uniform float uTime; uniform vec3 uDeep,uShallow,uFoam,uFog;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){ float D=distance(vP,cameraPosition);
        float a=n(vP.xz*.05+uTime*.05), b=n(vP.xz*.22-uTime*.12);
        vec3 c=mix(uShallow,uDeep,smoothstep(.2,.8,a*.6+b*.4));
        float gl=smoothstep(.74,.8,n(vP.xz*vec2(.16,.5)+vec2(uTime*.3,uTime*.1)))*.55*(1.-smoothstep(120.,420.,D));
        c=mix(c,uFoam,gl); c=mix(c,uFog,smoothstep(260.,1100.,D));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), mat); scene.add(m)
}

// ── buildings ───────────────────────────────────────────────
const placed = []
const clear = (x, z, r, gap = 0.82) => placed.every(([a, b, q]) => Math.hypot(a - x, b - z) > (q + r) * gap)
function fits(x, z, w, d, yaw, margin = 9.5) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const a = (u * w) / 2, b = (v * d) / 2; if (nearest(x + a * c + b * s, z - a * s + b * c, 3)[1] < margin) return false }
  return true
}
export function buildCity(scene) {
  const list = []
  const tryAdd = (x, z, w, d, h, yaw) => {
    if (!fits(x, z, w, d, yaw)) return false
    const r = Math.hypot(w, d) / 2; if (!clear(x, z, r)) return false
    const q = ground(x, z); if (q.sea > 0.2 || q.h < 2) return false
    placed.push([x, z, r]); list.push([x, q.h - 6, z, w, h + 6, d, yaw]); return true
  }
  for (const off of [8, 26, 48]) for (let i = 0; i < N; i += 4) for (const s of [-1, 1]) {
    const w = 13 + rand() * 11, d = 11 + rand() * 7, p = at(i, s * ((s < 0 ? WL : WR)[i] + 3.5 + off - 8 + d / 2))
    if (i > marks.pool - 40 && s > 0 && inside(p.x, p.z)) continue
    if (i < 80 && s > 0) continue
    tryAdd(p.x, p.z, w, d, 13 + rand() * 16 + off * 0.25, p.yaw + Math.PI / 2)
  }
  for (let k = 0; k < 1100; k++) { const x = (rand() - 0.5) * 980, z = (rand() - 0.5) * 1200; const [i, d] = nearest(x, z, 4); if (d > 40 && d < 330) tryAdd(x, z, 13 + rand() * 11, 12 + rand() * 8, 14 + rand() * (rand() < 0.12 ? 60 : 22), at(i).yaw + (rand() - 0.5) * 0.4) }
  const fac = new THREE.MeshLambertMaterial({ color: '#fff' })
  fac.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight
    s.vertexShader = 'varying vec2 vF; varying float vSd; varying float vId;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vF = vec2(abs(normal.x) > .5 ? (position.z + .5) * floor(sc.z / 3.2) : (position.x + .5) * floor(sc.x / 3.2), (position.y + .5) * sc.y / 3.3);
      vSd = 1. - abs(normal.y); vId = instanceMatrix[3].x + instanceMatrix[3].z;`)
    s.fragmentShader = 'uniform float uNight; varying vec2 vF; varying float vSd; varying float vId;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 c = fract(vF), id = floor(vF); float aa = clamp(1.4 - length(fwidth(vF)) * 1.6, 0., 1.) * vSd;
      float win = step(.3, c.x) * step(c.x, .7) * step(.16, c.y) * step(c.y, .8);
      float shut = (step(.15, c.x) * step(c.x, .3) + step(.7, c.x) * step(c.x, .85)) * step(.14, c.y) * step(c.y, .82);
      float rail = step(c.y, .24) * step(.08, c.x) * step(c.x, .92) * step(.5, fract(sin(floor(vId)) * 43.7));
      float r = fract(sin(dot(id, vec2(12.9, 78.2)) + floor(vId)) * 43758.5);
      vec3 sh = mix(vec3(.18,.33,.29), vec3(.35,.45,.55), step(.5, fract(sin(floor(vId) * 1.7) * 91.)));
      diffuseColor.rgb = mix(diffuseColor.rgb, sh, shut * aa * .9);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13,.17,.24), win * aa);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92,.89,.82), rail * aa * .85);
      diffuseColor.rgb *= 1. - .18 * step(.93, c.y) * aa;
      float lit = win * vSd * step(1. - uNight * .55, r);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += lit * mix(vec3(1.,.72,.34), vec3(1.,.88,.62), r) * 1.1;`)
  }
  const pal = ['#f3e3c2', '#efc9a0', '#f0b795', '#f6eedd', '#e9d08f', '#e3a98d', '#dfe0d2'], roofs = ['#c4683f', '#b85a3a', '#cfc3ae', '#c4683f']
  const n = list.length, a = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fac, n), b = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lambert('#fff'), n)
  const hip = new THREE.InstancedMesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4), lambert('#fff', { flatShading: true }), n), o = new THREE.Object3D(), c = new THREE.Color()
  list.forEach(([x, y, z, w, h, d, yaw], i) => {
    o.rotation.set(0, yaw, 0); o.position.set(x, y + h / 2, z); o.scale.set(w, h, d); o.updateMatrix(); a.setMatrixAt(i, o.matrix); a.setColorAt(i, c.set(pal[Math.floor(rand() * pal.length)]).offsetHSL(0, 0, (rand() - 0.5) * 0.05))
    const r = roofs[Math.floor(rand() * 4)], tiled = r !== '#cfc3ae' && h < 40
    o.position.y = y + h + 0.25; o.scale.set(w + 0.9, 0.5, d + 0.9); o.updateMatrix(); b.setMatrixAt(i, o.matrix); b.setColorAt(i, c.set('#efe4d0'))
    if (tiled) { o.position.y = y + h + 2; o.scale.set(w + 0.6, 3, d + 0.6) } else { o.position.y = y + h + 1.5; o.scale.set(w * 0.4, 2.6, d * 0.4) } o.updateMatrix(); hip.setMatrixAt(i, o.matrix); hip.setColorAt(i, c.set(r))
  })
  for (const m of [a, b, hip]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m) }
  return n
}

function clearSpot(i, side, r, from = 0) { for (let d = r + 9 + from; d < 90; d += 2) { const p = at(i, side * d); if (nearest(p.x, p.z)[1] > r + 8.5 && clear(p.x, p.z, r, 1)) { placed.push([p.x, p.z, r]); return p } } }

// ── landmarks, reserved before the ordinary buildings go in ─
export function buildLandmarks(scene) {
  // Belle Epoque casino
  const p = clearSpot(marks.casino - 8, 1, 17) ?? clearSpot(marks.casino, -1, 17)
  if (p) {
    const g = new THREE.Group(), C = '#f6e6bf', V = '#5f9a86', q = ground(p.x, p.z).h; g.position.set(p.x, q, p.z); const [k] = nearest(p.x, p.z); g.rotation.y = Math.atan2(X[k] - p.x, Z[k] - p.z); scene.add(g)
    box(g, 28, 16, 14, C, 0, 3, 0); box(g, 29, 0.8, 15, '#fff6e0', 0, 11.2, 0); box(g, 10, 3, 2, '#fff6e0', 0, 12.6, 6.4)
    for (const s of [-1, 1]) { box(g, 6, 22, 7, C, s * 10, 5, 5.5); box(g, 6.8, 0.7, 7.8, '#fff6e0', s * 10, 16.2, 5.5); const d = cyl(g, 0.5, 3.4, 5.4, V, s * 10, 19, 5.5, 8); d.rotation.y = Math.PI / 8; cyl(g, 0.12, 0.12, 4, '#e0b24a', s * 10, 23, 5.5, 6) }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12, 0, 7, 0, Math.PI / 2), flat(V)); dome.position.set(0, 11.6, -1); dome.castShadow = true; g.add(dome)
    const wm = lambert('#ffd992', { emissive: '#ffb648', emissiveIntensity: 0 }); glow.push(wm)
    for (let i = 0; i < 5; i++) { box(g, 1.8, 5, 0.3, wm, -5 + i * 2.5, 6.4, 7.05); box(g, 0.35, 8, 0.5, '#fff6e0', -6.2 + i * 2.5, 6, 7.2) } box(g, 9, 0.3, 4, RED, 0, 3.4, 8.6)
    const clock = cyl(g, 1.1, 1.1, 0.2, '#fff', 0, 12.7, 7.5, 20); clock.rotation.x = Math.PI / 2
  }
  // swimming pool and stands between the two straights
  const pi = marks.pool + 24, pp = at(pi, WR[pi] + 9)
  const pool = new THREE.Group(); pool.position.set(pp.x, pp.y, pp.z); pool.rotation.y = pp.yaw; scene.add(pool); placed.push([pp.x, pp.z, 16])
  box(pool, 13, 0.3, 32, '#e9dfcc', 0, 0, 0); const wm = lambert('#35c3dd', { emissive: '#35c3dd', emissiveIntensity: 0 }); glow.push(Object.assign(wm, { k: 0.5 })); box(pool, 9, 0.06, 27, wm, 0, 0.18, 0); for (let i = -3; i < 4; i++) box(pool, 0.16, 0.05, 26, '#fff', i * 1.2, 0.2, 0)
  const crowd = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#69707f'; g.fillRect(0, 0, w, h); const cs = ['#e4251f', '#fff', '#f2b632', '#2f6db4', '#e4251f', '#2a2f3d', '#e9a27c']; for (let r = 0; r < 12; r++) for (let i = 0; i < 64; i++) { if (rand() < 0.12) continue; g.fillStyle = cs[Math.floor(rand() * 7)]; g.fillRect(i * 8 + 1, r * 21 + 8, 6, 11); g.fillStyle = ['#e8b48f', '#8a5a3c', '#f2cdb0'][Math.floor(rand() * 3)]; g.fillRect(i * 8 + 2, r * 21 + 3, 4, 5) } }, true)
  const stand = (i, side, len) => {
    const p = at(i, side * ((side < 0 ? WL : WR)[wrap(i)] + 1.4)), g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw + (side > 0 ? Math.PI : 0) ; scene.add(g)
    const sg = new THREE.PlaneGeometry(len, 9.4), m = new THREE.Mesh(sg, lambert('#fff', { map: crowd, ...DBL })); sg.attributes.uv.array.forEach((v, k, a) => { if (k % 2 === 0) a[k] = (v * len) / 30 })
    m.rotation.set(-0.95, 0, 0); const inner = new THREE.Group(); inner.rotation.y = -Math.PI / 2; g.add(inner); inner.position.x = 4; m.position.set(0, 4.2, 0); inner.rotation.y = -Math.PI / 2; inner.add(m); m.receiveShadow = true
    box(inner, len, 1.3, 0.2, RED, 0, 0.9, 3.9); box(inner, len, 7, 0.3, '#59617a', 0, 3.4, -3.8); for (let k = -1; k <= 1; k++) box(inner, 0.4, 11, 0.4, '#59617a', (k * len) / 2.2, 5.4, -3.6); const roof = box(inner, len, 0.25, 7, '#f4efe4', 0, 11.2, -1); roof.rotation.x = 0.12
    placed.push([at(i, side * 14).x, at(i, side * 14).z, len / 2])
  }
  stand(26, 1, 40); stand(52, 1, 34); stand(marks.pool - 14, -1, 26); stand(marks.pool2 + 30, -1, 40)
}

export function buildTunnel(scene) {
  const a = marks.tunnelIn, b = marks.tunnelOut, con = lambert('#cfc3b2', DBL), HGT = 6.6
  const slab = G(ribbon(a, b, (k) => [[-WL[k] - 1.2, HGT - 1.2, 0], [-WL[k] - 1.2, HGT + 1, 0.1], [WR[k] + 9, HGT + 1, 0.9], [WR[k] + 0.5, HGT + 1, 0.95], [WR[k] + 0.5, HGT, 1], [-WL[k] - 0.6, HGT, 0], [-WL[k] - 1.2, HGT - 1.2, 0]]), con, scene, true); slab.receiveShadow = true
  G(ribbon(a, b, (k) => [[WR[k] + 0.4, 0, 0], [WR[k] + 0.4, HGT + 0.1, 1]]), lambert('#e6dccb', DBL), scene, true)
  const o = new THREE.Object3D(), ps = [], ls = []
  for (let i = a; i <= b; i++) { const p = at(i, -WL[i] - 0.8); if ((i - a) % 3 === 0) ps.push([p.x, p.y + HGT / 2, p.z, p.yaw]); if ((i - a) % 5 === 2) for (const d of [-3.4, 3.4]) { const q = at(i, d); ls.push([q.x, q.y + HGT - 0.12, q.z, q.yaw]) } }
  const cols = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, HGT, 1.5), con, ps.length), lm = lambert('#ffe7b0', { emissive: '#ffcf7a', emissiveIntensity: 1 }), lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 4), lm, ls.length)
  ps.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.y = r; o.updateMatrix(); cols.setMatrixAt(i, o.matrix) }); ls.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.y = r; o.updateMatrix(); lamps.setMatrixAt(i, o.matrix) })
  cols.castShadow = cols.receiveShadow = true; cols.frustumCulled = lamps.frustumCulled = false; scene.add(cols, lamps)
}

const haloTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,205,130,.8)'); r.addColorStop(0.4, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128) })
export function buildDressing(scene) {
  const o = new THREE.Object3D(), inst = (geo, mat, M, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, M.length); M.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m }
  const M = (x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); return o.matrix.clone() }
  // street lights with pools of light on the road
  const lp = [], lg = [], ha = []
  for (let i = 0; i < N; i += 18) { if (inTunnel(i)) continue; const s = between(i, marks.tunnelOut, marks.rascasse) ? 1 : -1, W = s < 0 ? WL : WR, p = at(i, s * (W[i] + 0.7)); lp.push(M(p.x, p.y + 4, p.z)); const q = at(i, s * (W[i] - 1.2)); lg.push(M(q.x, q.y + 8, q.z, q.yaw)); const c = at(i, s * (W[i] - 5)); o.position.set(c.x, c.y + 0.12, c.z); o.rotation.set(-c.pitch, c.yaw, 0, 'YXZ'); o.scale.set(20, 1, 26); o.updateMatrix(); ha.push(o.matrix.clone()); o.rotation.order = 'XYZ' }
  inst(new THREE.CylinderGeometry(0.09, 0.14, 8.2, 6), flat('#3a4256'), lp); const lm = lambert('#fff1cf', { emissive: '#ffd58a', emissiveIntensity: 0 }); glow.push(lm); inst(new THREE.BoxGeometry(2.6, 0.16, 0.5), lm, lg, false)
  const hm = new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }); hm.k = 1; halos.push(hm); inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), hm, ha, false).receiveShadow = false
  // palms
  const fr = []; for (let i = 0; i < 9; i++) { const g = new THREE.PlaneGeometry(0.75, 3.1, 1, 4).rotateX(-Math.PI / 2).translate(0, 0, 1.55), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k); p.setY(k, 0.45 * z - 0.24 * z * z); p.setX(k, p.getX(k) * (1.1 - z / 3.3)) } fr.push(g.rotateY((i / 9) * Math.PI * 2 + (i % 2) * 0.2)) }
  const frond = mergeGeometries(fr); frond.computeVertexNormals(); const pt = [], pl = []
  const palm = (x, y, z) => { const h = 5.5 + rand() * 2.5; pt.push(M(x, y + h / 2, z, 0, [1, h, 1])); pl.push(M(x, y + h, z, rand() * 6, 0.9 + rand() * 0.4)) }
  for (let i = marks.exit; i < marks.rascasse - 60; i += 7) { const p = at(i, -WL[i] - 3.2 - rand()); palm(p.x, p.y, p.z) }
  for (let i = 0; i < N; i += 9) for (const s of [-1, 1]) if (!between(i, marks.portier - 10, marks.rascasse)) { const p = at(i, s * ((s < 0 ? WL : WR)[i] + 2.4)); if (nearest(p.x, p.z)[1] > 8.6 && clear(p.x, p.z, 1.6, 1)) palm(p.x, p.y - 0.5, p.z) }
  inst(new THREE.CylinderGeometry(0.17, 0.28, 1, 7), flat('#8b6a4c'), pt); inst(frond, lambert('#5e8a45', DBL), pl)
  // round trees on the hillside
  const tr = []; for (let k = 0; k < 2600 && tr.length < 420; k++) { const x = (rand() - 0.5) * 1000, z = (rand() - 0.5) * 1200, [, d] = nearest(x, z, 6); if (d < 20 || d > 420 || !clear(x, z, 3, 0.95)) continue; const q = ground(x, z); if (q.h > 3 && q.sea < 0.1) { const s = 1.5 + rand() * 1.6; tr.push(M(x, q.h + s * 0.8, z, rand() * 6, [s, s * 1.15, s])) } }
  const crown = mergeGeometries([[0, 0.35, 0, 1], [0.8, 0, 0.2, 0.72], [-0.6, 0.05, 0.6, 0.75], [-0.2, -0.05, -0.8, 0.7], [0.35, 0.95, -0.2, 0.62]].map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 2).translate(x, y, z)))
  { const p = crown.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * Math.sin(p.getX(i) * 13) * Math.cos(p.getZ(i) * 11 + p.getY(i) * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) } crown.computeVertexNormals() }
  const tm0 = inst(crown, lambert('#fff', { flatShading: true }), tr), gc = ['#6f8f43', '#5c7d3f', '#87994d', '#4f7148']; tr.forEach((_, i) => tm0.setColorAt(i, new THREE.Color(gc[i % 4])))
  // tyre stacks on the outside of slow corners
  const ty = []; for (const [i, s] of [[marks.devote, -1], [marks.mirabeau, -1], [marks.hairpin, 1], [marks.portier, -1], [marks.chicane, -1], [marks.tabac, 1], [marks.rascasse, -1]]) for (let k = -4; k <= 9; k++) { const j = wrap(i + k), p = at(j, s * ((s < 0 ? WL : WR)[j] - 0.35)); for (let y = 0; y < 3; y++) ty.push(M(p.x, p.y + 0.18 + y * 0.34, p.z)) }
  const tm = inst(new THREE.CylinderGeometry(0.42, 0.42, 0.33, 12), lambert('#fff'), ty), a = new THREE.Color(RED), b = new THREE.Color('#f4f1ea'); ty.forEach((_, i) => tm.setColorAt(i, Math.floor(i / 3) % 2 ? a : b))
  yachts(scene, inst, M)
}

function yachts(scene, inst, M) {
  const hull = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, -0.11); s.lineTo(0.28, -0.12); s.quadraticCurveTo(0.45, -0.07, 0.52, 0); s.quadraticCurveTo(0.45, 0.07, 0.28, 0.12); s.lineTo(-0.5, 0.11); const g = new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: false }).rotateX(-Math.PI / 2).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) < 0.01 ? 0.72 : 1; p.setZ(i, p.getZ(i) * k); p.setX(i, p.getX(i) * (k < 1 ? 0.9 : 1)) } g.computeVertexNormals(); return g })()
  const B = (w, h, d, x, y) => new THREE.BoxGeometry(w, h, d).translate(x, y, 0)
  const cab = mergeGeometries([B(0.62, 0.05, 0.19, -0.13, 0.135), B(0.4, 0.045, 0.16, -0.13, 0.2), B(0.2, 0.012, 0.15, -0.14, 0.25), B(0.02, 0.09, 0.02, -0.16, 0.29)]), win = mergeGeometries([B(0.58, 0.022, 0.194, -0.11, 0.14), B(0.37, 0.022, 0.164, -0.11, 0.203)]), deck = mergeGeometries([B(0.16, 0.006, 0.18, -0.41, 0.112), B(0.24, 0.006, 0.13, 0.27, 0.112)])
  const m = []
  for (let k = 0; k < 2600 && m.length < 74; k++) {
    const i = Math.floor(marks.exit + rand() * (marks.rascasse - 50 - marks.exit)), L = 14 + rand() ** 2 * 34, d = 14 + L / 2 + Math.floor(rand() * 4) * 38, p = at(i, -d), [, nd] = nearest(p.x, p.z)
    if (nd < 13 + L / 2 || inside(p.x, p.z) || ground(p.x, p.z).h > -5 || !clear(p.x, p.z, L * 0.36, 1)) continue
    placed.push([p.x, p.z, L * 0.36]); m.push(M(p.x, 0, p.z, p.yaw + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.06, L))
  }
  const wm = lambert('#26324a', { emissive: '#ffc978', emissiveIntensity: 0 }); glow.push(Object.assign(wm, { k: 0.8 }))
  const h = inst(hull, lambert('#fff'), m); m.forEach((_, i) => h.setColorAt(i, new THREE.Color(i % 5 === 0 ? '#233252' : '#fbf8f1'))); inst(cab, lambert('#fdfaf4'), m); inst(win, wm, m, false); inst(deck, flat('#b98455'), m, false)
}

// ── portfolio gantries ──────────────────────────────────────
function art(g, w, h, p, i) {
  const r = rng(i * 97 + 5), cols = [PAPER, '#f2b632', INK, '#ff9a72']; g.fillStyle = p.color; g.fillRect(0, 0, w, h)
  for (let k = 0; k < 9; k++) { g.fillStyle = cols[Math.floor(r() * 4)]; const x = w * (0.42 + r() * 0.6), y = r() * h, s = 40 + r() * 120; g.beginPath(); if (i % 4 === 0) g.arc(x, y, s * 0.6, 0, 7); else if (i % 4 === 1) g.rect(x, y - s, s * 0.45, s * 2); else if (i % 4 === 2) g.arc(x, y, s, 0, Math.PI); else { g.moveTo(x, y - s); g.lineTo(x + s, y + s); g.lineTo(x - s, y + s) } g.fill() }
}
export function projectCanvas(p, i, onImage) {
  const tex = canvasTex(1536, 640, (g, w, h) => {
    const text = () => { g.fillStyle = INK; g.fillRect(0, h - 210, w, 210); g.fillStyle = PAPER; fitText(g, p.title, w - 100, 118); g.textBaseline = 'middle'; g.fillText(p.title, 50, h - 132); g.font = '700 58px Karla'; g.fillText(p.kind, 50, h - 42) }
    art(g, w, h, p, i); text()
    if (p.image) { const im = new Image(); im.onload = () => { const k = Math.max(w / im.width, (h - 210) / im.height); g.drawImage(im, (w - im.width * k) / 2, 0, im.width * k, im.height * k); text(); tex.needsUpdate = true; onImage?.() }; im.src = p.image }
  })
  return tex
}
const sign = (t, bg, fg) => canvasTex(1536, 640, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, t, w - 160, 230); g.fillText(t, w / 2, h / 2 + 8) })
export const stops = [
  { name: 'Project 1', i: 165, view: 'project', arg: 0 }, { name: 'Project 2', i: marks.descent, view: 'project', arg: 1 }, { name: 'Project 3', i: marks.exit - 26, view: 'project', arg: 2 }, { name: 'Project 4', i: marks.harbour, view: 'project', arg: 3 },
  { name: 'About', i: marks.casino - 26, view: 'about' }, { name: 'Skills', i: marks.pool2 + 6, view: 'skills' }, { name: 'Contact', i: marks.noghes + 34, view: 'contact' },
].filter((s) => s.view !== 'project' || content.projects[s.arg]).sort((a, b) => a.i - b.i)

export const lights = []
function gantry(scene, i, tex, w = 12, h = 5) {
  const p = at(i), g = new THREE.Group(), Wl = WL[wrap(i)] + 1, Wr = WR[wrap(i)] + 1; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; scene.add(g)
  for (const x of [Wl, -Wr]) for (const z of [0, 0.9]) box(g, 0.32, 7.2 + h, 0.32, '#3a4256', x, (7.2 + h) / 2 - 1, z)
  const mid = (Wl - Wr) / 2, span = Wl + Wr; for (const y of [6, 5.6 + h]) box(g, span, 0.3, 1.1, '#3a4256', mid, y, 0.45)
  box(g, w + 0.4, h + 0.3, 0.3, INK, mid, 5.95 + h / 2, 0.1)
  const m = lambert('#fff', { map: tex, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0 }); m.k = 0.55; glow.push(m)
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), m); f.position.set(mid, 5.95 + h / 2, -0.06); f.receiveShadow = true; g.add(f); return g
}
export async function buildSigns(scene) {
  for (const s of stops) gantry(scene, s.i, s.view === 'project' ? projectCanvas(content.projects[s.arg], s.arg) : sign({ about: content.about.title, skills: 'My skills', contact: 'Get in touch' }[s.view], { about: '#f2b632', skills: '#f4f1ea', contact: RED }[s.view], s.view === 'contact' ? '#fff' : INK))
  const g = gantry(scene, 4, canvasTex(1536, 384, (c, w, h) => { c.fillStyle = RED; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, content.name, w - 120, 170); c.fillText(content.name, w / 2, h / 2 - 30); fitText(c, content.role, w - 200, 64, 'Karla'); c.fillText(content.role, w / 2, h - 66) }), 12, 3)
  for (let k = 0; k < 5; k++) { const m = lambert('#3a1014', { emissive: '#ff2015', emissiveIntensity: 0 }); box(g, 0.85, 1.5, 0.3, '#11151f', 2.4 - k * 1.2, 5, 0); for (const y of [4.65, 5.35]) { const c = cyl(g, 0.27, 0.27, 0.1, m, 2.4 - k * 1.2, y, -0.18, 18); c.rotation.x = Math.PI / 2; c.castShadow = false } lights.push(m) }
  // the name standing in the harbour
  const data = await new Promise((ok, no) => new TTFLoader().load(fontUrl, ok, undefined, no)), font = new Font(data)
  const t = new TextGeometry(content.name.toUpperCase(), { font, size: 11, depth: 3, curveSegments: 5 }); t.computeBoundingBox(); const w = t.boundingBox.max.x; t.translate(-w / 2, 0, -1.5)
  const s = Math.min(1, 120 / w), i = marks.harbour + 5, p = at(i, -30), m = new THREE.Mesh(t, [lambert(PAPER, { emissive: PAPER, emissiveIntensity: 0 }), flat(RED)]); glow.push(Object.assign(m.material[0], { k: 0.6 }))
  m.scale.setScalar(s); m.position.set(p.x, 0.9, p.z); m.rotation.y = p.yaw - Math.PI / 2; m.castShadow = m.receiveShadow = true; scene.add(m)
  const pl = box(scene, w * s + 8, 1, 8, '#cdbb9f', p.x, 0.4, p.z, p.yaw - Math.PI / 2); pl.castShadow = false
  for (let k = -4; k <= 4; k++) placed.push([p.x + Math.cos(m.rotation.y) * k * 15, p.z - Math.sin(m.rotation.y) * k * 15, 9])
}
