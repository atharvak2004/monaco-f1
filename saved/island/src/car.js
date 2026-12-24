import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { world, flat, lambert, boxShape, sink, box, cyl, carMat } from './kit.js'

// The van's nose points down its local -x axis.
export class Car {
  constructor(scene) {
    const body = (this.body = new CANNON.Body({ mass: 150, material: carMat, angularDamping: 0.45, linearDamping: 0.04 }))
    body.allowSleep = false
    body.addShape(boxShape(3.2, 0.7, 1.6), new CANNON.Vec3(0, 0.15, 0))
    body.addShape(boxShape(2.5, 0.7, 1.35), new CANNON.Vec3(0.2, 0.8, 0))
    const v = (this.vehicle = new CANNON.RaycastVehicle({ chassisBody: body, indexRightAxis: 2, indexForwardAxis: 0, indexUpAxis: 1 }))
    const o = { radius: 0.42, directionLocal: new CANNON.Vec3(0, -1, 0), axleLocal: new CANNON.Vec3(0, 0, 1), suspensionStiffness: 42, suspensionRestLength: 0.46, maxSuspensionTravel: 0.3, dampingRelaxation: 2.6, dampingCompression: 4.2, maxSuspensionForce: 1e5, frictionSlip: 2.6, rollInfluence: 0.02, useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -30 }
    for (const [x, z] of [[-1, 0.78], [-1, -0.78], [1, 0.78], [1, -0.78]]) v.addWheel({ ...o, chassisConnectionPointLocal: new CANNON.Vec3(x, -0.05, z) })
    v.addToWorld(world)
    this.steer = 0; this.speed = 0; this.flipT = 0
    this.fwd = new THREE.Vector3()
    this.model(scene)
  }

  model(scene) {
    const g = (this.group = new THREE.Group()), YEL = '#f2b632', CREAM = '#fff4dc', DARK = '#24304a'
    const rb = (w, h, d, r, c, x, y, z) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), flat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m }
    rb(3.25, 0.75, 1.62, 0.2, YEL, 0, 0.18, 0)
    rb(2.75, 0.85, 1.5, 0.24, CREAM, 0.2, 0.82, 0)
    rb(3.3, 0.12, 1.66, 0.05, CREAM, 0, 0.48, 0)
    // glass
    const ws = box(g, 0.05, 0.46, 1.2, DARK, -1.17, 0.85, 0); ws.castShadow = false
    box(g, 0.05, 0.4, 1.0, DARK, 1.57, 0.86, 0)
    for (const s of [1, -1]) for (const x of [-0.72, 0.18, 1.02]) box(g, 0.68, 0.42, 0.04, DARK, x, 0.86, s * 0.745)
    // bumpers, plate, spare wheel
    rb(0.18, 0.18, 1.7, 0.07, '#e8e2d6', -1.68, -0.1, 0); rb(0.18, 0.18, 1.7, 0.07, '#e8e2d6', 1.68, -0.1, 0)
    const sp = cyl(g, 0.32, 0.32, 0.16, DARK, 1.68, 0.38, 0, 20); sp.rotation.z = Math.PI / 2
    const cap = cyl(g, 0.17, 0.17, 0.18, CREAM, 1.69, 0.38, 0, 20); cap.rotation.z = Math.PI / 2
    // lights
    this.lampMat = lambert('#fff0c0', { emissive: '#ffd98a', emissiveIntensity: 0.6 })
    this.tailMat = lambert('#c9301c', { emissive: '#ff3a1c', emissiveIntensity: 0.2 })
    for (const s of [1, -1]) {
      const l = cyl(g, 0.17, 0.17, 0.1, this.lampMat, -1.63, 0.2, s * 0.52, 18); l.rotation.z = Math.PI / 2
      box(g, 0.06, 0.24, 0.14, this.tailMat, 1.63, 0.2, s * 0.66)
      box(g, 0.1, 0.18, 0.12, DARK, -1.0, 0.78, s * 0.86)
    }
    // roof rack, surfboard, luggage
    for (const x of [-0.5, 0.3, 1.1]) box(g, 0.07, 0.07, 1.5, DARK, x, 1.3, 0)
    const board = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), flat('#e4572e')); board.scale.set(1.5, 0.05, 0.27); board.position.set(0.15, 1.4, -0.42); board.castShadow = true; g.add(board)
    const st = box(g, 2.7, 0.04, 0.05, CREAM, 0.15, 1.44, -0.42); st.castShadow = false
    box(g, 0.85, 0.34, 0.6, '#1b7f79', 0.75, 1.5, 0.32); box(g, 0.6, 0.24, 0.5, '#a9553a', -0.15, 1.45, 0.32)
    // wheels
    this.wheels = this.vehicle.wheelInfos.map((w) => {
      const steer = new THREE.Group(), spin = new THREE.Group()
      const t = cyl(spin, 0.42, 0.42, 0.32, '#232838', 0, 0, 0, 18); t.rotation.x = Math.PI / 2
      const h = cyl(spin, 0.22, 0.22, 0.34, CREAM, 0, 0, 0, 10); h.rotation.x = Math.PI / 2
      box(spin, 0.3, 0.07, 0.36, YEL, 0, 0, 0)
      steer.add(spin); g.add(steer); return { steer, spin, w }
    })
    const spot = (this.spot = new THREE.SpotLight('#ffdf9c', 0, 22, 0.5, 0.7, 1.2)); spot.position.set(-1.5, 0.5, 0); spot.target.position.set(-9, -0.8, 0)
    g.add(spot, spot.target); scene.add(g)
  }

  place(x, z, a) {
    const b = this.body
    b.position.set(x, 0.95, z); b.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), a)
    b.velocity.setZero(); b.angularVelocity.setZero(); b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position); b.previousQuaternion.copy(b.quaternion); b.interpolatedQuaternion.copy(b.quaternion)
    b.aabbNeedsUpdate = true; this.steer = 0
  }

  // input: { throttle -1..1, steer -1..1 (left +), brake, boost }
  drive(input, dt) {
    const v = this.vehicle, b = this.body
    const f = b.quaternion.vmult(new CANNON.Vec3(-1, 0, 0)); this.fwd.set(f.x, f.y, f.z)
    this.speed = b.velocity.dot(f)
    const abs = Math.abs(this.speed), max = (input.throttle < 0 ? 8 : input.boost ? 23 : 14)
    const lim = 0.62 / (1 + abs * 0.055)
    this.steer += (input.steer * lim - this.steer) * Math.min(1, dt * 9)
    v.setSteeringValue(this.steer, 0); v.setSteeringValue(this.steer, 1)
    let force = 0, brake = 0
    const opposing = input.throttle * this.speed < -1
    if (input.brake) brake = 9
    else if (opposing) brake = 7
    else if (input.throttle && abs < max) force = input.throttle * (input.boost ? 620 : 380)
    else brake = input.throttle ? 0 : 1.2
    for (let i = 0; i < 4; i++) { v.applyEngineForce(-force, i); v.setBrake(brake * (i < 2 ? 1 : 0.8), i) }
    this.tailMat.emissiveIntensity = input.brake || opposing ? 1.5 : 0.25
    // roll back onto the wheels when stuck upside down
    const up = b.quaternion.vmult(new CANNON.Vec3(0, 1, 0))
    this.flipT = up.y < 0.45 && b.velocity.length() < 1.5 ? this.flipT + dt : 0
    if (this.flipT > 1.2) { this.place(b.position.x, b.position.z, Math.atan2(f.z, -f.x)); this.flipT = 0 }
  }

  sync() {
    const p = this.body.interpolatedPosition
    this.group.position.set(p.x, p.y + sink(p.x, p.z), p.z); this.group.quaternion.copy(this.body.interpolatedQuaternion)
    for (const { steer, spin, w } of this.wheels) {
      const c = w.chassisConnectionPointLocal
      steer.position.set(c.x, c.y - w.suspensionLength, c.z); steer.rotation.y = w.steering; spin.rotation.z = w.rotation
    }
  }
}
