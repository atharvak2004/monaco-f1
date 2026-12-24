import { content } from './content.js'
import { audio } from './audio.js'
import { stops } from './city.js'
import { N, X, Z, marks, inTunnel } from './track.js'

const $ = (id) => document.getElementById(id)
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const panel = $('panel'), body = $('panel-body')
let api
export const isOpen = () => panel.open
export const places = [['Start line', 0], ['Sainte Dévote', marks.devote], ['Massenet', marks.massenet], ['Casino Square', marks.casino], ['Mirabeau', marks.mirabeau], ['Hairpin', marks.hairpin], ['Portier', marks.portier], ['Tunnel', marks.tunnelIn + 60], ['Nouvelle Chicane', marks.chicane], ['Tabac', marks.tabac], ['Swimming Pool', marks.pool], ['La Rascasse', marks.rascasse]]
const titleOf = (s) => (s.view === 'project' ? content.projects[s.arg].title : s.name)
const item = (label, fn, note = '') => el('li', {}, el('button', { onclick: fn }, label, el('em', { textContent: note })))

export function drawMap(cv, car, labels) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, m = labels ? 60 : 12, x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), k = Math.min((w - 2 * m) / (x1 - x0), (h - 2 * m) / (z1 - z0))
  const PX = (x) => w / 2 + (x - (x0 + x1) / 2) * k, PZ = (z) => h / 2 + (z - (z0 + z1) / 2) * k
  g.clearRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round'
  const path = (f) => { g.beginPath(); let on = false; for (let i = 0; i <= N; i += 2) { const j = i % N; if (!f(j)) { on = false; continue } on ? g.lineTo(PX(X[j]), PZ(Z[j])) : g.moveTo(PX(X[j]), PZ(Z[j])); on = true } g.stroke() }
  g.strokeStyle = '#fff6e6'; g.lineWidth = labels ? 13 : 5; path(() => true)
  if (labels) { g.strokeStyle = '#e09a00'; g.lineWidth = 6; path(inTunnel) }
  if (labels) {
    g.font = '700 25px Karla'; g.lineWidth = 6
    for (const s of stops) { const x = PX(X[s.i]), y = PZ(Z[s.i]); g.fillStyle = '#d90b16'; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); const crowded = stops.some((q) => q !== s && q.i > s.i && Math.hypot(PX(X[q.i]) - x, PZ(Z[q.i]) - y) < 60), right = x < w * 0.72 && !crowded; g.textAlign = right ? 'left' : 'right'; g.textBaseline = 'middle'; g.strokeStyle = '#141c31'; const t = titleOf(s), tx = x + (right ? 17 : -17); g.strokeText(t, tx, y); g.fillStyle = '#fff6e6'; g.fillText(t, tx, y) }
  }
  g.fillStyle = labels ? '#f2b632' : '#ff2a22'; g.strokeStyle = labels ? '#1c2436' : '#fff'; g.lineWidth = labels ? 4 : 2; g.beginPath(); g.arc(PX(car.x), PZ(car.z), labels ? 12 : 6.5, 0, 7); g.fill(); g.stroke()
}

const views = {
  menu() {
    const set = (label, get, fn) => { const em = el('em', { textContent: get() }), b = el('button', { onclick: () => { fn(); em.textContent = get() } }, label, em); return el('li', {}, b) }
    const leave = (fn) => () => { panel.close(); fn() }
    body.append(el('h2', { textContent: 'Menu' }),
      el('button', { className: 'big', onclick: () => open('about') }, el('b', { textContent: 'Garage' }), el('span', { textContent: `About me, experience, ${content.projects.length} projects, skills and contact` })),
      el('ul', { className: 'links' }, item('Track map', () => open('map')), item('Restart from the grid', leave(api.grid)), set('Driving help', () => (api.opt.help ? 'On' : 'Off'), () => api.toggle('help')), set('Autopilot', () => (api.opt.auto ? 'On' : 'Off'), () => api.toggle('auto'))),
      el('h3', { textContent: 'Controls' }), controls(), el('p', { className: 'fine', textContent: 'Track layout from the open f1-circuits dataset. Not affiliated with Formula 1 or any team.' }))
  },
  map() {
    const cv = el('canvas', { id: 'map', width: 720, height: 780 }); drawMap(cv, api.car, true)
    const go = (i) => () => { panel.close(); api.travel(i) }
    body.append(el('h2', { textContent: 'Track map' }), cv, el('p', { textContent: 'You are the yellow dot, and the yellow line is the tunnel. Pick a place to go there.' }), el('h3', { textContent: 'My signs' }), el('ul', { className: 'links' }, ...stops.map((s) => item(titleOf(s), go(s.i - 32)))), el('h3', { textContent: 'Corners' }), el('ul', { className: 'links' }, ...places.map(([n, i]) => item(n, go(i - 25)))))
  },
}
function controls() {
  if (matchMedia('(pointer: coarse)').matches) return el('p', { textContent: 'Hold Go to accelerate and slide the bar to steer. The battery boosts you on the straights by itself.' })
  return el('dl', { className: 'keys' }, ...[['W A S D', 'Drive'], ['Space', 'Brake'], ['Shift', 'Boost'], ['Enter', 'Open the sign you just passed'], ['G', 'Garage'], ['C', 'Camera'], ['P', 'Autopilot'], ['R', 'Back on the road'], ['M', 'Mute']].flatMap(([k, t]) => [el('dt', { textContent: k }), el('dd', { textContent: t })]))
}

// ── garage: all of the personal information lives here ──────
const garage = $('garage'), info = $('g-body'), tabs = $('g-tabs')
const entry = (i) => el('article', { className: 'entry' }, el('h3', { textContent: i.title }), el('p', { className: 'when', textContent: i.when }), el('p', { textContent: i.text }))
const section = (t) => content.about.sections.find((s) => s.title === t)?.items ?? []
let current = 0
const rooms = {
  about: ['About', () => [el('h2', { textContent: content.name }), el('p', { className: 'role', textContent: content.role }), ...content.about.paragraphs.map((t) => el('p', { textContent: t })), el('h4', { textContent: 'Achievements' }), ...section('Achievements').map(entry)]],
  experience: ['Experience', () => [el('h2', { textContent: 'Experience' }), ...section('Experience').map(entry), el('h4', { textContent: 'Education' }), ...section('Education').map(entry)]],
  projects: ['Projects', () => {
    const p = content.projects[current]
    return [el('div', { className: 'pick' }, ...content.projects.map((q, i) => { const b = el('button', { textContent: q.title, onclick: () => show('projects', i) }); b.setAttribute('aria-pressed', i === current); return b })),
      el('h2', { textContent: p.title }), el('p', { className: 'role', textContent: p.kind }), el('p', { className: 'when', textContent: p.text }), el('ul', { className: 'points' }, ...p.points.map((t) => el('li', { textContent: t }))), el('ul', { className: 'chips' }, ...p.tags.map((t) => el('li', { textContent: t }))),
      ...(p.url ? [el('a', { className: 'visit', href: p.url, target: '_blank', rel: 'noopener', textContent: `Visit ${p.title}` })] : [])]
  }],
  skills: ['Skills', () => [el('h2', { textContent: 'Skills' }), ...content.skillGroups.flatMap(([t, l]) => [el('h4', { textContent: t }), el('ul', { className: 'chips' }, ...l.split(', ').map((x) => el('li', { textContent: x })))])]],
  contact: ['Contact', () => [el('h2', { textContent: 'Get in touch' }), el('ul', { className: 'links' }, ...content.contact.map((c) => el('li', {}, el('a', { href: c.url, ...(c.url.startsWith('mailto') ? {} : { target: '_blank', rel: 'noopener' }) }, c.label, el('em', { textContent: c.note })))))]],
}
function show(room, i) {
  if (i !== undefined) current = i
  tabs.replaceChildren(...Object.entries(rooms).map(([k, [label]]) => { const b = el('button', { textContent: label, onclick: () => show(k) }); if (k === room) b.setAttribute('aria-current', 'page'); return b }))
  info.replaceChildren(...rooms[room][1]()); $('g-panel').scrollTop = 0; api.garageShow?.(room, current)
  tabs.querySelector('[aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' }); audio.open()
}
export const inGarage = () => !garage.hidden
export function open(view, arg) {
  const room = view === 'project' ? 'projects' : view
  if (rooms[room]) { panel.close(); const go = () => { garage.hidden = false; document.body.classList.add('in-garage'); show(room, arg); $('g-panel').focus({ preventScroll: true }) }; if (inGarage() || !api.garageEnter) go(); else api.garageEnter(go); return }
  body.replaceChildren(); views[view](); if (!panel.open) panel.showModal(); panel.scrollTop = 0; audio.open()
}
export function closeGarage() { if (!inGarage() || !api.garageLeave) return; api.garageLeave(() => { garage.hidden = true; document.body.classList.remove('in-garage') }) }
let toastT
export function toast(t, ms = 2600) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), ms) }
export function initUI(a) {
  api = a; document.title = `${content.name}, ${content.role}`
  $('g-back').onclick = closeGarage; $('close').onclick = () => panel.close(); panel.addEventListener('click', (e) => { if (e.target === panel) panel.close() })
  $('btn-menu').onclick = () => open('menu'); $('btn-map').onclick = () => open('map'); $('btn-time').onclick = api.nextTime; $('btn-cam').onclick = api.nextCam; $('btn-sound').onclick = sound
  document.querySelectorAll('#hud button').forEach((b) => b.addEventListener('click', () => b.blur()))
}
export function sound() { const on = audio.toggle(), b = $('btn-sound'); b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on) }
