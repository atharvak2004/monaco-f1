// All sound is synthesised, so there are no audio files to load.
let ctx, master, engine, engineGain, filter, echo, skid, noiseBuf, last = 0
export const audio = {
  on: true,
  start() {
    if (ctx) return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    master = ctx.createGain(); master.gain.value = this.on ? 0.5 : 0; master.connect(ctx.destination)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // V6: three stacked oscillators through a filter, with an echo that opens up in the tunnel
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 1.5
    engineGain = ctx.createGain(); engineGain.gain.value = 0
    engine = [['sawtooth', 1, 0.5], ['sawtooth', 0.5, 0.45], ['square', 1.505, 0.12]].map(([type, k, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = v; o.connect(g).connect(filter); o.start(); return { o, k } })
    filter.connect(engineGain).connect(master)
    const d1 = ctx.createDelay(); d1.delayTime.value = 0.085; const fb = ctx.createGain(); fb.gain.value = 0.55; echo = ctx.createGain(); echo.gain.value = 0
    engineGain.connect(echo).connect(d1); d1.connect(fb).connect(d1); d1.connect(master)
    skid = ctx.createGain(); skid.gain.value = 0; const sn = ctx.createBufferSource(), sf = ctx.createBiquadFilter(); sn.buffer = noiseBuf; sn.loop = true; sf.type = 'bandpass'; sf.frequency.value = 1500; sf.Q.value = 3; sn.connect(sf).connect(skid).connect(master); sn.start()
    // sea
    const sea = ctx.createBufferSource(); sea.buffer = noiseBuf; sea.loop = true
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420
    const g = ctx.createGain(); g.gain.value = 0.05
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12
    const lg = ctx.createGain(); lg.gain.value = 0.03; lfo.connect(lg).connect(g.gain); lfo.start()
    sea.connect(f).connect(g).connect(master); sea.start()
  },
  toggle() { this.on = !this.on; if (ctx) master.gain.setTargetAtTime(this.on ? 0.5 : 0, ctx.currentTime, 0.05); return this.on },
  hush(h) { if (ctx) h ? ctx.suspend() : ctx.resume() },
  engine(rpm, throttle, tunnel, slide) {
    if (!ctx) return
    const t = ctx.currentTime, f = 95 + rpm * 430
    for (const { o, k } of engine) o.frequency.setTargetAtTime(f * k, t, 0.025)
    filter.frequency.setTargetAtTime(500 + rpm * 1500 + throttle * 1700, t, 0.04)
    engineGain.gain.setTargetAtTime(0.05 + rpm * 0.05 + throttle * 0.08, t, 0.05)
    echo.gain.setTargetAtTime(tunnel ? 0.6 : 0, t, 0.15); skid.gain.setTargetAtTime(slide * 0.12, t, 0.06)
  },
  mute() { if (ctx) { engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); skid.gain.setTargetAtTime(0, ctx.currentTime, 0.05) } },
  hit(v) {
    if (!ctx || ctx.currentTime - last < 0.07) return
    last = ctx.currentTime
    this.noise(Math.min(v / 14, 1) * 0.6, 500 + Math.random() * 500, 0.16)
  },
  noise(vol, freq, dur) {
    if (!ctx) return
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur)
  },
  tone(freq, dur = 0.14, delay = 0, type = 'triangle', vol = 0.2) {
    if (!ctx) return
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.value = freq
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g).connect(master); o.start(t); o.stop(t + dur)
  },
  light(go) { go ? this.tone(880, 0.7, 0, 'square', 0.1) : this.tone(440, 0.18, 0, 'square', 0.08) },
  open() { this.tone(440); this.tone(660, 0.18, 0.07) },
  gate() { this.tone(660, 0.12); this.tone(990, 0.2, 0.08) },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, i * 0.1)) },
}
