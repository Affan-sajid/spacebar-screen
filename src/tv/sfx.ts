// Sound effects, synthesized with Web Audio (no files, no looping background music).
//
//   welcome    — the Welcome slide (start of each loop): a ~5 s upbeat sting (drums, bass, chords, melody)
//   click      — every other slide change: a minimal, crisp click-click
//
// Event stingers, one per real event so they stay special:
//   matchStart — a new match goes on court: kick + clap + quick rising bell pluck
//   matchEnd   — a match finishes:          kick + clap + bright chord stab + bell, reverb tail
//   champion   — a new champion:            drum build, brass fanfare into a big chord, cymbal swell
//
// Each voice is layered (detuned saws, FM bells, filtered noise), panned for width and sent to a
// shared reverb, then glued by a compressor. Every sound is a pure function of a BaseAudioContext,
// so it can also be rendered offline for checks.

export type SfxName = 'welcome' | 'click' | 'matchStart' | 'matchEnd' | 'champion'
export const SFX_NAMES: SfxName[] = ['welcome', 'click', 'matchStart', 'matchEnd', 'champion']
/** Event stingers never pile up; the welcome sting and slide clicks always play. */
const EVENT_SOUNDS = new Set<SfxName>(['matchStart', 'matchEnd', 'champion'])

type Ctx = BaseAudioContext
interface Bus {
  ctx: Ctx
  dry: AudioNode
  wet: AudioNode
  noise: AudioBuffer
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

function noiseBuffer(ctx: Ctx, seconds = 1.5): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let seed = 7 // deterministic: every play sounds the same
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647
    d[i] = (seed / 2147483647) * 2 - 1
  }
  return buf
}

/** Small-room-to-hall reverb: decaying stereo noise impulse response. */
function reverbIR(ctx: Ctx, seconds = 1.8, decay = 3.2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let seed = ch ? 99991 : 12345
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647
      d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, decay)
    }
  }
  return buf
}

/** Output stage for one voice: gain envelope → pan → dry + reverb send. */
function voiceOut(b: Bus, t: number, peak: number, attack: number, dur: number, pan = 0, send = 0.25): GainNode {
  const { ctx } = b
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let node: AudioNode = g
  if (pan && 'createStereoPanner' in ctx) {
    const p = ctx.createStereoPanner()
    p.pan.value = pan
    g.connect(p)
    node = p
  }
  node.connect(b.dry)
  if (send > 0) {
    const s = ctx.createGain()
    s.gain.value = send
    node.connect(s)
    s.connect(b.wet)
  }
  return g
}

/** Punchy kick: sine with a fast pitch drop. */
function kick(b: Bus, t: number, peak = 0.9) {
  const o = b.ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(160, t)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14)
  o.connect(voiceOut(b, t, peak, 0.002, 0.32, 0, 0.05))
  o.start(t)
  o.stop(t + 0.4)
}

/** Clap: three quick band-passed noise bursts and a short tail. */
function clap(b: Bus, t: number, peak = 0.55, pan = 0) {
  ;[0, 0.012, 0.024].forEach((off, i) => {
    const s = b.ctx.createBufferSource()
    s.buffer = b.noise
    const f = b.ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1400
    f.Q.value = 0.8
    s.connect(f)
    f.connect(voiceOut(b, t + off, peak * (i === 2 ? 1 : 0.6), 0.001, i === 2 ? 0.18 : 0.03, pan, 0.35))
    s.start(t + off, 0.1 * i)
    s.stop(t + off + 0.25)
  })
}

/** Cymbal / shimmer: high-passed noise with a slow or fast attack. */
function cymbal(b: Bus, t: number, dur: number, peak: number, attack = 0.005) {
  const s = b.ctx.createBufferSource()
  s.buffer = b.noise
  s.loop = true
  const f = b.ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 6500
  s.connect(f)
  f.connect(voiceOut(b, t, peak, attack, dur, 0, 0.5))
  s.start(t)
  s.stop(t + dur + 0.05)
}

/** Brassy stab: three detuned saws through a lowpass whose cutoff sweeps down. */
function brass(b: Bus, t: number, midi: number, dur: number, peak: number, pan = 0, bright = 5200) {
  const out = voiceOut(b, t, peak, 0.012, dur, pan, 0.3)
  const f = b.ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.Q.value = 2
  f.frequency.setValueAtTime(bright, t)
  f.frequency.exponentialRampToValueAtTime(900, t + Math.min(dur, 0.6))
  f.connect(out)
  ;[-9, 0, 9].forEach((cents) => {
    const o = b.ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = hz(midi)
    o.detune.value = cents
    o.connect(f)
    o.start(t)
    o.stop(t + dur + 0.05)
  })
}

/** Bell / pluck: 2-operator FM, bright attack that mellows. */
function bell(b: Bus, t: number, midi: number, dur: number, peak: number, pan = 0, index = 3) {
  const carrier = b.ctx.createOscillator()
  const mod = b.ctx.createOscillator()
  const modGain = b.ctx.createGain()
  const f0 = hz(midi)
  carrier.frequency.value = f0
  mod.frequency.value = f0 * 3.5
  modGain.gain.setValueAtTime(f0 * index, t)
  modGain.gain.exponentialRampToValueAtTime(f0 * 0.1, t + dur * 0.6)
  mod.connect(modGain)
  modGain.connect(carrier.frequency)
  carrier.connect(voiceOut(b, t, peak, 0.003, dur, pan, 0.4))
  carrier.start(t)
  mod.start(t)
  carrier.stop(t + dur + 0.05)
  mod.stop(t + dur + 0.05)
}

/** Closed hi-hat: very short high-passed noise. */
function hat(b: Bus, t: number, peak: number, pan = 0) {
  const s = b.ctx.createBufferSource()
  s.buffer = b.noise
  const f = b.ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 8000
  s.connect(f)
  f.connect(voiceOut(b, t, peak, 0.001, 0.045, pan, 0.05))
  s.start(t, 0.3)
  s.stop(t + 0.08)
}

/** One crisp tick: a tiny noise transient plus a short high sine "tock". */
function tick(b: Bus, t: number, freq: number, peak: number) {
  const s = b.ctx.createBufferSource()
  s.buffer = b.noise
  const f = b.ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 3000
  s.connect(f)
  f.connect(voiceOut(b, t, peak * 0.6, 0.0008, 0.018, 0, 0.06))
  s.start(t, 0.5)
  s.stop(t + 0.04)
  const o = b.ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.03)
  o.connect(voiceOut(b, t, peak, 0.001, 0.035, 0, 0.06))
  o.start(t)
  o.stop(t + 0.06)
}

/** Upbeat ~5 s sting for the Welcome slide: 2 bars at 124 BPM (C–Am–F–G) and a final hit. */
function welcome(b: Bus, t: number) {
  const beat = 60 / 124
  const at = (beats: number) => t + beats * beat
  for (let i = 0; i < 8; i++) {
    kick(b, at(i), 0.55)
    hat(b, at(i + 0.5), 0.09, i % 2 ? 0.3 : -0.3)
    if (i % 2) clap(b, at(i), 0.28)
  }
  ;[7.25, 7.5, 7.75].forEach((x, i) => clap(b, at(x), 0.16 + i * 0.06)) // little build into the hit
  const chords = [
    [60, 64, 67],
    [57, 60, 64],
    [53, 57, 60],
    [55, 59, 62],
  ]
  const roots = [36, 33, 29, 31]
  chords.forEach((ch, i) => {
    for (let k = 0; k < 4; k++) brass(b, at(i * 2 + k * 0.5), roots[i] + (k % 2 ? 12 : 0), beat * 0.45, 0.1, 0, 700) // bass 8ths
    ;[0.5, 1.5].forEach((off) => ch.forEach((m, j) => brass(b, at(i * 2 + off), m, beat * 0.3, 0.035, (j - 1) * 0.35, 3800))) // offbeat stabs
  })
  const melody: [number, number, number][] = [
    [0, 76, 0.5], [0.5, 79, 0.5], [1, 81, 0.5], [1.5, 79, 0.5], [2, 76, 0.75], [3, 74, 0.5], [3.5, 72, 0.5],
    [4, 76, 0.5], [4.5, 79, 0.5], [5, 84, 0.5], [5.5, 81, 0.5], [6, 79, 0.5], [6.5, 81, 0.25], [6.75, 84, 0.25], [7, 86, 0.5], [7.5, 88, 0.5],
  ]
  melody.forEach(([x, m, len], i) => bell(b, at(x), m, Math.max(0.25, len * beat * 1.6), 0.13, i % 2 ? 0.15 : -0.15, 1.8))
  // Final hit on the next downbeat.
  const hit = at(8)
  kick(b, hit, 0.9)
  clap(b, hit, 0.4)
  ;[48, 60, 64, 67, 72].forEach((m, i) => brass(b, hit, m, 1.4, i ? 0.06 : 0.1, [0, -0.4, -0.15, 0.15, 0.4][i], 5000))
  bell(b, hit, 84, 1.4, 0.14, 0, 2.4)
  bell(b, hit + 0.06, 91, 1.2, 0.07, 0.3, 2.4)
  cymbal(b, hit, 1.4, 0.09)
}

/** Schedules one sound at time t. */
export function schedule(name: SfxName, b: Bus, t: number) {
  switch (name) {
    case 'welcome':
      welcome(b, t)
      break
    case 'click': // minimal click-click
      tick(b, t, 2600, 0.22)
      tick(b, t + 0.07, 3400, 0.16)
      break
    case 'matchStart': {
      // "Game on": kick + clap, then a quick rising pluck G4–D5–G5
      kick(b, t, 0.8)
      clap(b, t + 0.01, 0.45)
      ;[67, 74, 79].forEach((m, i) => bell(b, t + 0.06 + i * 0.075, m, 0.45, 0.22, (i - 1) * 0.35, 2.2))
      break
    }
    case 'matchEnd': {
      // Winner stinger: kick + clap + bright C-major stab (C5 E5 G5 C6) + bell on top, reverb tail
      kick(b, t, 0.9)
      clap(b, t + 0.005, 0.5)
      ;[72, 76, 79, 84].forEach((m, i) => brass(b, t, m, 0.55, 0.075, [-0.4, -0.15, 0.15, 0.4][i], 6000))
      brass(b, t, 48, 0.5, 0.11, 0, 1800) // C3 body
      bell(b, t + 0.09, 88, 0.9, 0.12, 0.2, 2.5) // E6 sparkle
      bell(b, t + 0.16, 91, 0.9, 0.09, -0.2, 2.5) // G6
      cymbal(b, t, 0.5, 0.05)
      break
    }
    case 'champion': {
      // Drum build → brass G4 C5 E5 → big C-major chord with cymbal swell and bells
      ;[0, 0.12, 0.24, 0.3, 0.36].forEach((off, i) => kick(b, t + off, 0.45 + i * 0.08))
      clap(b, t + 0.36, 0.35, -0.3)
      ;[
        [67, 0.0],
        [72, 0.12],
        [76, 0.24],
      ].forEach(([m, off], i) => brass(b, t + off, m, 0.16, 0.13, (i - 1) * 0.3, 4800))
      const hit = t + 0.42
      kick(b, hit, 1)
      clap(b, hit, 0.55)
      ;[60, 64, 67, 72, 76].forEach((m, i) => brass(b, hit, m, 1.6, 0.07, [-0.5, -0.25, 0, 0.25, 0.5][i], 5200))
      brass(b, hit, 36, 1.4, 0.12, 0, 1400) // C2 body
      ;[84, 88, 91, 96].forEach((m, i) => bell(b, hit + 0.05 + i * 0.07, m, 1.2, 0.08, (i % 2 ? 1 : -1) * 0.4, 2.8))
      cymbal(b, t, 0.42, 0.08, 0.4) // swell into the hit
      cymbal(b, hit, 1.6, 0.11)
      break
    }
  }
}

type ACtor = typeof AudioContext
const AudioCtor: ACtor | undefined = typeof window !== 'undefined' ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: ACtor }).webkitAudioContext : undefined

function makeBus(ctx: Ctx, destination: AudioNode, volume: number): Bus {
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.knee.value = 8
  comp.ratio.value = 4
  comp.attack.value = 0.003
  comp.release.value = 0.2
  const master = ctx.createGain()
  master.gain.value = volume
  comp.connect(master)
  master.connect(destination)
  const verb = ctx.createConvolver()
  verb.buffer = reverbIR(ctx)
  verb.connect(comp)
  return { ctx, dry: comp, wet: verb, noise: noiseBuffer(ctx) }
}

/** Live engine: one AudioContext and one shared bus (compressor + reverb). */
export class SfxEngine {
  private ctx: AudioContext | null = null
  private bus: Bus | null = null
  private volume: number
  private lastAt = 0
  onState?: () => void
  muted = false
  constructor(volume: number) {
    this.volume = volume
  }

  get supported() {
    return !!AudioCtor
  }
  get running() {
    return this.ctx?.state === 'running'
  }

  init() {
    if (this.ctx || !AudioCtor) return
    try {
      const ctx = new AudioCtor()
      this.bus = makeBus(ctx, ctx.destination, this.volume)
      ctx.onstatechange = () => this.onState?.()
      this.ctx = ctx
      this.onState?.()
    } catch {
      // No audio device / blocked: stay silent.
    }
  }

  /** Browsers only start audio after a user gesture (unless Chrome runs with --autoplay-policy=no-user-gesture-required). */
  unlock() {
    this.init()
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().then(() => this.onState?.(), () => {})
  }

  /** Plays a sound. Event stingers are skipped if another one played in the last 3 s. */
  play(name: SfxName) {
    if (this.muted || !this.ctx || !this.bus || this.ctx.state !== 'running') return
    if (EVENT_SOUNDS.has(name)) {
      const now = Date.now()
      if (now - this.lastAt < 3000) return
      this.lastAt = now
    }
    schedule(name, this.bus, this.ctx.currentTime + 0.02)
    window.dispatchEvent(new CustomEvent('tv-sfx', { detail: name })) // lets tests see what played
  }

  /** Render a sound offline (for checks): peak, RMS and audible length. */
  static async analyse(name: SfxName): Promise<{ peak: number; rms: number; seconds: number }> {
    const sr = 44100
    const ctx = new OfflineAudioContext(2, sr * 7, sr)
    schedule(name, makeBus(ctx, ctx.destination, 0.7), 0)
    const buf = await ctx.startRendering()
    const d = buf.getChannelData(0)
    let peak = 0
    let sum = 0
    let last = 0
    for (let i = 0; i < d.length; i++) {
      const v = Math.abs(d[i])
      peak = Math.max(peak, v)
      sum += d[i] * d[i]
      if (v > 0.002) last = i
    }
    return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / (last + 1)).toFixed(3), seconds: +(last / sr).toFixed(2) }
  }
}
