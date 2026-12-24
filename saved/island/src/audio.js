// All sound is synthesised, so there are no audio files to load.
let ctx, master, engine, engineGain, filter, noiseBuf, last = 0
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
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 40
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 180
    engineGain = ctx.createGain(); engineGain.gain.value = 0
    engine.connect(filter).connect(engineGain).connect(master); engine.start()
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
  engine(speed, throttle) {
    if (!ctx) return
    const t = ctx.currentTime
    engine.frequency.setTargetAtTime(38 + speed * 5.5 + throttle * 12, t, 0.08)
    filter.frequency.setTargetAtTime(160 + speed * 30 + throttle * 160, t, 0.08)
    engineGain.gain.setTargetAtTime(0.07 + throttle * 0.07, t, 0.1)
  },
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
  horn() { this.tone(392, 0.4, 0, 'square', 0.09); this.tone(494, 0.4, 0, 'square', 0.09) },
  open() { this.tone(440); this.tone(660, 0.18, 0.07) },
  gate() { this.tone(660, 0.12); this.tone(990, 0.2, 0.08) },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, i * 0.1)) },
  splash() { this.noise(0.6, 1400, 0.7) },
}
