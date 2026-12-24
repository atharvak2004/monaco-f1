import * as THREE from 'three'
import { U, SIZE, RING, reveal, lambert, shoreR, shoreDist, ground, roads, pads, roadDist, rng, addStatic, boxShape, canvasTex } from './kit.js'
import * as CANNON from 'cannon-es'

const rand = rng(7)
const GRASS = '#7d9b3f', SAND = '#ecc98a', ROAD = '#d9a56c'
export let groundCanvas

const P = (v, n) => (v / SIZE + 0.5) * n
function islandPath(g, n, inset) {
  g.beginPath()
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * Math.PI * 2, r = shoreR(Math.cos(a), Math.sin(a)) - inset
    g.lineTo(P(Math.cos(a) * r, n), P(Math.sin(a) * r, n))
  }
}
function strokeRoads(g, n, color, grow = 0) {
  const k = n / SIZE
  g.strokeStyle = g.fillStyle = color; g.lineCap = 'round'; g.lineWidth = (5.6 + grow * 2) * k
  for (const [a, b, c, d] of roads) { g.beginPath(); g.moveTo(P(a, n), P(b, n)); g.lineTo(P(c, n), P(d, n)); g.stroke() }
  g.lineWidth = (6 + grow * 2) * k; g.beginPath(); g.arc(n / 2, n / 2, RING * k, 0, 7); g.stroke()
  for (const [x, z, r] of pads) { g.beginPath(); g.arc(P(x, n), P(z, n), (r + grow) * k, 0, 7); g.fill() }
}

export function buildGround(scene) {
  const tex = canvasTex(2048, 2048, (g, n) => {
    g.fillStyle = SAND; g.fillRect(0, 0, n, n)
    g.filter = 'blur(10px)'; g.fillStyle = GRASS; islandPath(g, n, 5); g.fill()
    g.filter = 'blur(26px)'
    for (let i = 0; i < 90; i++) { const a = rand() * 7, r = rand() * 46; g.fillStyle = i % 2 ? 'rgba(98,132,52,.55)' : 'rgba(160,170,70,.45)'; g.beginPath(); g.arc(P(Math.cos(a) * r, n), P(Math.sin(a) * r, n), 25 + rand() * 50, 0, 7); g.fill() }
    g.filter = 'blur(5px)'; strokeRoads(g, n, ROAD)
    g.filter = 'none'
    // worn paving stones
    for (let i = 0; i < 5200; i++) {
      const x = (rand() - 0.5) * 100, z = (rand() - 0.5) * 100
      if (roadDist(x, z) > -0.5) continue
      g.save(); g.translate(P(x, n), P(z, n)); g.rotate(rand() * 0.5 - 0.25)
      g.fillStyle = rand() > 0.5 ? 'rgba(255,226,170,.28)' : 'rgba(150,92,56,.2)'
      const s = 6 + rand() * 9; g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s * 0.8, 3); g.fill(); g.restore()
    }
    groundCanvas = g.canvas
  })
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 150, 150).rotateX(-Math.PI / 2)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, lambert('#ffffff', { map: tex })); m.receiveShadow = true; scene.add(m)
}

export function buildGrass(scene, count) {
  const mask = canvasTex(1024, 1024, (g, n) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n)
    g.filter = 'blur(3px)'; g.fillStyle = '#fff'; islandPath(g, n, 6.5); g.fill(); strokeRoads(g, n, '#000', 0.2)
    for (const [x, z, w, d] of [[12, -25, 6.2, 23.5], [-24, -7.5, 7.4, 5.4], [0, 50, 7, 10]]) g.fillRect(P(x - w / 2, n), P(z - d / 2, n), (w * n) / SIZE, (d * n) / SIZE)
    g.beginPath(); g.arc(P(8.6, n), P(44, n), (3 * n) / SIZE, 0, 7); g.fill()
  })
  mask.colorSpace = THREE.NoColorSpace
  const H = 27, pos = new Float32Array(count * 9), cen = new Float32Array(count * 9), nor = new Float32Array(count * 9)
  for (let i = 0; i < count; i++) {
    const x = rand() * 2 * H, z = rand() * 2 * H, h = 0.35 + rand() * 0.5, w = 0.075 + rand() * 0.05, r = rand()
    pos.set([-w, 0, 0, w, 0, 0, (rand() - 0.5) * 0.2, h, (rand() - 0.5) * 0.2], i * 9)
    for (let k = 0; k < 3; k++) { cen.set([x, z, r], i * 9 + k * 3); nor[i * 9 + k * 3 + 1] = 1 }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  geo.setAttribute('aCen', new THREE.BufferAttribute(cen, 3))
  const mat = reveal(new THREE.MeshLambertMaterial({ color: '#ffffff' }), (s) => {
    s.uniforms.uMask = { value: mask }
    s.vertexShader = `attribute vec3 aCen; uniform vec2 uFocus; uniform vec3 uCar; uniform float uTime; uniform sampler2D uMask; varying vec3 vG;\n` +
      s.vertexShader.replace('#include <begin_vertex>', `
        vec2 c = uFocus + mod(aCen.xy - uFocus, 54.) - 27.;
        float k = texture2D(uMask, vec2(c.x / 170. + .5, .5 - c.y / 170.)).r;
        k = smoothstep(.25, .9, k);
        float patchy = .75 + .4 * sin(c.x * .35) * cos(c.y * .28);
        vec3 transformed = position * k * patchy;
        float tip = step(.01, position.y);
        vec2 away = c - uCar.xz; float near = 1. - smoothstep(.6, 2., length(away));
        near *= step(uCar.y, 1.6);
        transformed.xz += tip * (normalize(away + .001) * near * .5 + vec2(sin(uTime * 1.6 + c.x * .4 + c.y * .3) * .09 * k, 0.));
        transformed.y *= 1. - near * .7;
        transformed.xz += c;
        vG = mix(vec3(.19,.30,.045), mix(vec3(.42,.55,.10), vec3(.62,.60,.14), aCen.z * aCen.z), tip);`)
    s.fragmentShader = 'varying vec3 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vG;')
  })
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m)
}

// Leaves: a ball of small cards whose normals point outward, so it shades as one soft volume.
function leafBall(n) {
  const pos = [], nor = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion()
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), t = i * 2.39996
    v.set(Math.cos(t) * r, y, Math.sin(t) * r)
    q.setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6))
    const s = 0.17 + rand() * 0.08, k = 0.78 + rand() * 0.28
    a.set(s, 0, 0).applyQuaternion(q); b.set(0, s, 0).applyQuaternion(q)
    const c = v.clone().multiplyScalar(k), pts = [c.clone().sub(a), c.clone().sub(b), c.clone().add(a), c.clone().add(b)]
    for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(pts[j].x, pts[j].y, pts[j].z); nor.push(v.x, v.y, v.z) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g
}

export function buildPlants(scene, avoid) {
  const free = (x, z, pad) => roadDist(x, z) > pad && shoreDist(x, z) < -6 && avoid.every(([ax, az, r]) => Math.hypot(x - ax, z - az) > r + pad)
  const trees = [[-5.2, -5.6, 1.05, 0]]            // first one frames the intro
  for (let i = 0; i < 3000 && trees.length < 58; i++) {
    const a = rand() * Math.PI * 2, r = 10 + rand() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (free(x, z, 1.6) && trees.every((t) => Math.hypot(t[0] - x, t[1] - z) > 4.2)) trees.push([x, z, 0.8 + rand() * 0.5, rand() < 0.45 ? 0 : 1 + Math.floor(rand() * 2)])
  }
  const palette = ['#ef6a4a', '#5f9a55', '#e9a53a'].map((c) => new THREE.Color(c))
  const blobs = []
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.26, 2.6, 7).translate(0, 1.3, 0)
  const trunks = new THREE.InstancedMesh(trunkGeo, lambert('#7a4b3a'), trees.length)
  const o = new THREE.Object3D()
  trees.forEach(([x, z, s, c], i) => {
    o.position.set(x, 0, z); o.rotation.set((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2); o.scale.setScalar(s); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix)
    addStatic(boxShape(0.5, 4, 0.5), x, 2, z)
    const a0 = rand() * 6
    blobs.push([x, 3.5 * s, z, 1.35 * s, c])
    for (let k = 0; k < 3; k++) { const a = a0 + k * 2.1; blobs.push([x + Math.cos(a) * 1.1 * s, (2.7 + rand() * 0.6) * s, z + Math.sin(a) * 1.1 * s, (0.8 + rand() * 0.3) * s, c]) }
  })
  for (let i = 0; i < 70; i++) {                   // bushes
    const a = rand() * 7, r = 9 + rand() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (free(x, z, 0.8)) blobs.push([x, 0.35, z, 0.5 + rand() * 0.4, Math.floor(rand() * 3)])
  }
  const leafMat = reveal(new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), (s) => {
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz; transformed += .05 * sin(uTime * 1.4 + ip.x + position.yzx * 5.);`)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - 1\.0/, '1.0'))
  })
  const leaves = new THREE.InstancedMesh(leafBall(230), leafMat, blobs.length), col = new THREE.Color()
  blobs.forEach(([x, y, z, s, c], i) => {
    o.position.set(x, y, z); o.rotation.set(rand(), rand() * 6, rand()); o.scale.set(s, s * 0.88, s); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix)
    leaves.setColorAt(i, col.copy(palette[c]).offsetHSL((rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.07))
  })
  trunks.castShadow = leaves.castShadow = leaves.receiveShadow = true
  trunks.frustumCulled = leaves.frustumCulled = false
  scene.add(trunks, leaves)

  // rocks and flowers
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), lambert('#b79a90', { flatShading: true }), 60)
  for (let i = 0; i < 60; i++) {
    let x, z, n = 0; do { const a = rand() * 7, r = 9 + rand() * 47; x = Math.cos(a) * r; z = Math.sin(a) * r } while (++n < 40 && (roadDist(x, z) < 1 || shoreDist(x, z) > 0 || avoid.some(([ax, az, r2]) => Math.hypot(x - ax, z - az) < r2 + 1)))
    const s = 0.2 + rand() ** 3 * 0.9
    o.position.set(x, ground(x, z) + s * 0.3, z); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.set(s, s * 0.75, s); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix)
    if (s > 0.45) addStatic(new CANNON.Sphere(s * 0.85), x, s * 0.2, z)
  }
  rocks.castShadow = rocks.receiveShadow = true; rocks.frustumCulled = false; scene.add(rocks)
  const fl = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09), lambert('#ffffff'), 420)
  const fc = ['#fff4dc', '#ff8f70', '#ffd35c'].map((c) => new THREE.Color(c))
  for (let i = 0; i < 420; i++) {
    const a = rand() * 7, r = 8 + rand() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r, ok = roadDist(x, z) > 0.4 && shoreDist(x, z) < -8
    o.position.set(x, ok ? 0.5 + rand() * 0.25 : -9, z); o.rotation.set(0, rand(), 0); o.scale.setScalar(0.7 + rand() * 0.7); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); fl.setColorAt(i, fc[i % 3])
  }
  fl.frustumCulled = false; scene.add(fl)
}

export const seaU = { uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() }, uFog: { value: new THREE.Color() } }
export function buildSea(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...seaU, uTime: U.uTime, uReveal: U.uReveal, uOrigin: U.uOrigin }, transparent: true,
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `varying vec3 vP; uniform float uTime,uReveal; uniform vec2 uOrigin; uniform vec3 uDeep,uShallow,uFoam,uFog;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        if(distance(vP.xz,uOrigin)>uReveal) discard;
        float a=atan(vP.z,vP.x); float d=length(vP.xz)-(55.+2.6*sin(3.*a+1.)+1.6*sin(5.*a));
        vec3 c=mix(uShallow,uDeep,smoothstep(0.,16.,d));
        float w=n(vP.xz*.35+uTime*.12);
        float ring=fract(d*.22-uTime*.13+w*.35); float foam=smoothstep(.9,.93,ring)*(1.-smoothstep(5.,13.,d))*step(.38,n(vP.xz*.8));
        foam=max(foam,1.-smoothstep(.0,.25,d-1.-w*.9));
        float gl=smoothstep(.77,.8,n(vP.xz*vec2(.35,1.4)+vec2(uTime*.25,0.)))*.35;
        c=mix(c,uFoam,max(foam,gl));
        c=mix(c,uFog,smoothstep(48.,115.,distance(vP,cameraPosition)));
        gl_FragColor=vec4(c,.93);
        #include <colorspace_fragment>
      }`,
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), mat); m.position.y = -0.62; scene.add(m)
}
