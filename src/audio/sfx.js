// Intro sound effects with WebAudio (generated, no audio files): the time-travel rumble,
// then the flashbang (a boom and a soft ringing in the ears that fades). Only when the voice/sound is on.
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

/** A low rumble that swells for `ms`, with a slow rising tone. Returns stop(). */
export function rumble(ms) {
  const c = audio()
  if (!c) return () => {}
  const t = c.currentTime, end = t + ms / 1000
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(0.5, end - 0.2)
  out.connect(c.destination)
  const n = noise(c, ms / 1000 + 0.5)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(120, t)
  lp.frequency.exponentialRampToValueAtTime(900, end)
  n.connect(lp).connect(out)
  const o = c.createOscillator()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(38, t)
  o.frequency.exponentialRampToValueAtTime(220, end)
  const og = c.createGain()
  og.gain.value = 0.08
  o.connect(og).connect(out)
  n.start(t); o.start(t)
  const stop = () => { try { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0.0001, c.currentTime, 0.05); n.stop(c.currentTime + 0.3); o.stop(c.currentTime + 0.3) } catch { /* already stopped */ } }
  return stop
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
