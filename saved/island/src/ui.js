import { content } from './content.js'
import { audio } from './audio.js'
import { groundCanvas } from './nature.js'
import { projectCanvas } from './places.js'
import { SIZE } from './kit.js'

const $ = (id) => document.getElementById(id)
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
export const spots = [
  { name: 'Start', x: 0, z: 2.6, a: Math.PI, map: [0, 2.6, 32] }, { name: 'Projects', x: 11, z: 0, a: Math.PI, map: [26, 0, 32] }, { name: 'About', x: -19, z: 0, a: 0 },
  { name: 'Toolbox', x: -13, z: 21, a: 0 }, { name: 'Contact', x: 0, z: 49, a: Math.PI / 2 }, { name: 'Bowling', x: 9.6, z: -10.2, a: Math.PI, map: [13, -24] },
  { name: 'Island lap', x: 41, z: 10, a: Math.PI / 2, map: [37, 18] },
]
const panel = $('panel'), body = $('panel-body')
let api
export const isOpen = () => panel.open

const views = {
  project(i) {
    const p = content.projects[i], img = projectCanvas(p, i, () => { pic.src = img.image.toDataURL() })
    const pic = el('img', { src: img.image.toDataURL(), alt: '' })
    body.append(el('h2', { textContent: p.title }), pic, el('p', { textContent: p.text }), el('p', {}, el('b', { textContent: 'Built with ' }), p.tags.join(', ')))
    if (p.url) body.append(el('a', { className: 'visit', href: p.url, target: '_blank', rel: 'noopener', textContent: 'Visit project' }))
  },
  about() { body.append(el('h2', { textContent: content.about.title }), ...content.about.paragraphs.map((t) => el('p', { textContent: t }))) },
  skills() { body.append(el('h2', { textContent: 'My toolbox' }), el('p', { textContent: content.skills.join(', ') + '.' }), el('p', { textContent: 'You are allowed to drive into the crates.' })) },
  contact() {
    body.append(el('h2', { textContent: 'Get in touch' }), el('ul', { className: 'links' }, ...content.contact.map((c) => el('li', {}, c.url
      ? el('a', { href: c.url, target: '_blank', rel: 'noopener', textContent: c.label })
      : el('span', {}, c.label, el('em', { textContent: 'Add your link' }))))))
  },
  menu() {
    const item = (label, fn, note = '') => el('li', {}, el('button', { onclick: fn }, label, el('em', { textContent: note })))
    body.append(el('h2', { textContent: content.name }), el('p', { textContent: content.role }), el('ul', { className: 'links' },
      item('About me', () => open('about')), ...content.projects.map((p, i) => item(p.title, () => open('project', i), 'Project')),
      item('Toolbox', () => open('skills')), item('Contact', () => open('contact'))),
      el('h3', { textContent: 'Controls' }),
      el('p', { textContent: 'Drive with WASD or the arrow keys. Shift boosts, Space brakes, H honks, R puts you back on the road. Scroll to zoom. On a phone, use the stick.' }))
  },
  map() {
    const cv = el('canvas', { id: 'map', width: 720, height: 720 }), g = cv.getContext('2d'), n = 720, W = 146
    const P = (v) => (v / W + 0.5) * n
    g.fillStyle = '#2f9c9a'; g.fillRect(0, 0, n, n)
    // clip the painted ground to the shoreline
    g.save(); g.beginPath(); for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2, r = 56 + 2.6 * Math.sin(3 * a + 1) + 1.6 * Math.sin(5 * a); g.lineTo(P(Math.cos(a) * r), P(Math.sin(a) * r)) } g.clip()
    const c = groundCanvas.width, k = W / SIZE, o = (c * (1 - k)) / 2; g.drawImage(groundCanvas, o, o, c * k, c * k, 0, 0, n, n); g.restore()
    g.fillStyle = '#a9653f'; g.fillRect(P(-3), P(45), P(3) - P(-3), P(69) - P(45))
    g.textAlign = 'center'; g.font = '700 25px Karla'; g.lineWidth = 7; g.strokeStyle = '#fff4dc'; g.lineJoin = 'round'
    for (const s of spots) { const [mx, mz, dy = -18] = s.map ?? [s.x, s.z], x = P(mx), y = P(mz); g.fillStyle = '#16213a'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeText(s.name, x, y + dy); g.fillText(s.name, x, y + dy) }
    const p = api.carPos(); g.fillStyle = '#e4572e'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(P(p.x), P(p.z), 13, 0, 7); g.fill(); g.stroke()
    body.append(el('h2', { textContent: 'Map' }), cv, el('p', { textContent: 'You are the orange dot. Pick a place to go straight there.' }),
      el('ul', { className: 'links' }, ...spots.map((s) => el('li', {}, el('button', { textContent: s.name, onclick: () => { panel.close(); api.travel(s) } })))))
  },
}
export function open(view, arg) {
  body.replaceChildren(); views[view](arg)
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0; audio.open()
}
let toastT
export function toast(t, ms = 2600) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), ms) }

export function initUI(a) {
  api = a; document.title = `${content.name}, ${content.role}`
  $('close').onclick = () => panel.close()
  panel.addEventListener('click', (e) => { if (e.target === panel) panel.close() })
  $('btn-menu').onclick = () => open('menu'); $('btn-map').onclick = () => open('map')
  $('btn-time').onclick = api.nextTime
  $('btn-sound').onclick = sound
  document.querySelectorAll('#hud button').forEach((b) => b.addEventListener('click', () => b.blur()))
}
export function sound() { const on = audio.toggle(), b = $('btn-sound'); b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on) }
