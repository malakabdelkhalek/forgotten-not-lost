// Intro sound effects with WebAudio (generated, no audio files): a hum when the question is sent,
// the jump in time (a riser that builds tension, then silence), then the flashbang (a boom and a soft ringing in the ears that fades). Only when the voice/sound is on.
let ctx = null
function audio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = ctx || new AC()
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  } catch { return null }
}

function noise(c, seconds) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 } // brown noise
  const src = c.createBufferSource()
  src.buffer = buf
  return src
}

function white(c, seconds) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  return src
}
const fadeOut = (c, g, nodes) => {
  try {
    g.gain.cancelScheduledValues(c.currentTime)
    g.gain.setTargetAtTime(0.0001, c.currentTime, 0.04)
    nodes.forEach((n) => n.stop(c.currentTime + 0.25))
  } catch { /* already stopped */ }
}

/** Tick times of a clock that speeds up into a buzz: one tick every 0.62 s at first, every 35 ms at the end. */
export function tickTimes(seconds) {
  const out = []
  for (let x = 0; x < seconds;) {
    out.push(x)
    const p = x / seconds
    x += 0.035 + 0.585 * (1 - p) ** 2.4
  }
  return out
}

/** "It heard you": a low, uneasy hum the moment the question is sent, until the jump. Returns stop(). */
export function hum() {
  const c = audio()
  if (!c) return () => {}
  const t = c.currentTime
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(0.16, t + 1.6)
  out.connect(c.destination)
  const a = c.createOscillator(), b = c.createOscillator()
  a.type = 'sine'; a.frequency.value = 55
  b.type = 'triangle'; b.frequency.value = 55 * 1.007 // slow beating: something is not right
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 260
  a.connect(lp); b.connect(lp); lp.connect(out)
  a.start(t); b.start(t)
  return () => fadeOut(c, out, [a, b])
}

/** The jump in time, `ms` long: a clock ticking faster and faster into a buzz, a heartbeat, a rising
 *  resonant tone, glitch crackles and a noise swell; in the last `inhale` ms everything is sucked
 *  out (silence and a reverse whoosh), right before the flashbang. Returns stop(). */
export function riser(ms, inhale = 380) {
  const c = audio()
  if (!c) return () => {}
  const t = c.currentTime, total = ms / 1000, cut = t + total - inhale / 1000, end = t + total
  const out = c.createGain()
  out.gain.setValueAtTime(0.9, t)
  out.gain.setValueAtTime(0.9, cut)
  out.gain.exponentialRampToValueAtTime(0.0001, cut + 0.05) // the silence before the hit
  out.connect(c.destination)
  const nodes = []

  // rising tone: three detuned saws through a resonant low-pass that opens
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'; lp.Q.value = 9
  lp.frequency.setValueAtTime(180, t)
  lp.frequency.exponentialRampToValueAtTime(5200, cut)
  const tg = c.createGain()
  tg.gain.setValueAtTime(0.0001, t)
  tg.gain.exponentialRampToValueAtTime(0.07, cut)
  lp.connect(tg).connect(out)
  for (const d of [-9, 0, 7]) {
    const o = c.createOscillator()
    o.type = 'sawtooth'; o.detune.value = d * 10
    o.frequency.setValueAtTime(46, t)
    o.frequency.exponentialRampToValueAtTime(370, cut)
    o.connect(lp); o.start(t); o.stop(end); nodes.push(o)
  }

  // low rumble + an airy noise swell on top
  const rn = noise(c, total + 0.3)
  const rl = c.createBiquadFilter()
  rl.type = 'lowpass'; rl.frequency.setValueAtTime(110, t); rl.frequency.exponentialRampToValueAtTime(700, cut)
  const rg = c.createGain()
  rg.gain.setValueAtTime(0.25, t); rg.gain.linearRampToValueAtTime(0.55, cut)
  rn.connect(rl).connect(rg).connect(out); rn.start(t); rn.stop(end); nodes.push(rn)
  const air = white(c, total + 0.3)
  const hp = c.createBiquadFilter()
  hp.type = 'highpass'; hp.frequency.setValueAtTime(5000, t); hp.frequency.exponentialRampToValueAtTime(900, cut)
  const ag = c.createGain()
  ag.gain.setValueAtTime(0.0001, t); ag.gain.exponentialRampToValueAtTime(0.1, cut)
  air.connect(hp).connect(ag).connect(out); air.start(t); air.stop(end); nodes.push(air)

  // the clock: ticks that speed up into a buzz, with a heartbeat thump on every other tick at first
  const click = white(c, 0.03).buffer
  tickTimes(total - inhale / 1000).forEach((x, i) => {
    const at = t + x, p = x / total
    const s = c.createBufferSource(); s.buffer = click
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = i % 2 ? 2600 : 3400; bp.Q.value = 6
    const g = c.createGain()
    g.gain.setValueAtTime(0.5 + 0.4 * p, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.03)
    s.connect(bp).connect(g).connect(out); s.start(at)
    if (i % 2 === 0 && p < 0.6) {
      const k = c.createOscillator(); k.type = 'sine'
      k.frequency.setValueAtTime(95, at); k.frequency.exponentialRampToValueAtTime(42, at + 0.16)
      const kg = c.createGain()
      kg.gain.setValueAtTime(0.0001, at); kg.gain.exponentialRampToValueAtTime(0.6, at + 0.01); kg.gain.exponentialRampToValueAtTime(0.0001, at + 0.2)
      k.connect(kg).connect(out); k.start(at); k.stop(at + 0.22)
    }
  })

  // glitch crackles: short bursts of band-passed noise, more and more often
  for (let x = 0.5; x < total - inhale / 1000; x += 0.08 + 0.5 * Math.random() * (1 - x / total)) {
    const at = t + x, len = 0.02 + Math.random() * 0.07
    const s = c.createBufferSource(); s.buffer = click
    s.playbackRate.value = 0.3 + Math.random()
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400 + Math.random() * 5000; bp.Q.value = 2
    const g = c.createGain(); g.gain.setValueAtTime(0.3, at); g.gain.setValueAtTime(0.0001, at + len)
    s.connect(bp).connect(g).connect(out); s.start(at)
  }

  // the inhale: a reverse whoosh into the flash (outside `out`, which is silent by now)
  const w = white(c, inhale / 1000 + 0.05)
  const wf = c.createBiquadFilter()
  wf.type = 'bandpass'; wf.Q.value = 1.2
  wf.frequency.setValueAtTime(300, cut); wf.frequency.exponentialRampToValueAtTime(6000, end)
  const wg = c.createGain()
  wg.gain.setValueAtTime(0.0001, cut); wg.gain.exponentialRampToValueAtTime(0.45, end - 0.01); wg.gain.setValueAtTime(0.0001, end)
  w.connect(wf).connect(wg).connect(c.destination); w.start(cut); nodes.push(w)

  return () => fadeOut(c, out, nodes)
}

/** The flashbang: a soft boom, then a thin ringing that fades over `ringMs`. */
export function flashbang(ringMs = 5000) {
  const c = audio()
  if (!c) return
  const t = c.currentTime
  const n = noise(c, 1.5)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(2400, t)
  lp.frequency.exponentialRampToValueAtTime(80, t + 1.2)
  const g = c.createGain()
  g.gain.setValueAtTime(0.9, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
  n.connect(lp).connect(g).connect(c.destination)
  n.start(t)
  const sub = c.createOscillator()
  sub.type = 'sine'
  sub.frequency.setValueAtTime(110, t)
  sub.frequency.exponentialRampToValueAtTime(28, t + 1.1)
  const sg = c.createGain()
  sg.gain.setValueAtTime(0.9, t)
  sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
  sub.connect(sg).connect(c.destination)
  sub.start(t)
  sub.stop(t + 1.7)
  const ring = c.createOscillator()
  ring.type = 'sine'
  ring.frequency.value = 2900
  const rg = c.createGain()
  rg.gain.setValueAtTime(0.0001, t)
  rg.gain.exponentialRampToValueAtTime(0.035, t + 0.15)
  rg.gain.exponentialRampToValueAtTime(0.0001, t + ringMs / 1000)
  ring.connect(rg).connect(c.destination)
  ring.start(t)
  ring.stop(t + ringMs / 1000 + 0.1)
}
