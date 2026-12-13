import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TvConfig } from './config'
import { SfxEngine, type SfxName } from './sfx'
import type { TvData } from './types'

const MUTE_KEY = 'tv-sound-muted'

export interface Sfx {
  play: (name: SfxName) => void
  /** Sound is on but the browser is waiting for a click/key press before it may play audio. */
  locked: boolean
  muted: boolean
  toggleMute: () => void
}

export function useSfx(cfg: TvConfig): Sfx {
  const engine = useMemo(() => new SfxEngine(cfg.volume), [cfg.volume])
  const [, bump] = useState(0)
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === '1'
    } catch {
      return false
    }
  })
  useEffect(() => {
    engine.muted = muted || !cfg.sound
  }, [engine, muted, cfg.sound])

  useEffect(() => {
    if (!cfg.sound) return
    engine.onState = () => bump((n) => n + 1)
    engine.init() // runs straight away in Chrome --kiosk --autoplay-policy=no-user-gesture-required
    const unlock = () => engine.unlock()
    const evs = ['pointerdown', 'keydown', 'touchstart'] as const
    evs.forEach((e) => window.addEventListener(e, unlock, { passive: true }))
    return () => evs.forEach((e) => window.removeEventListener(e, unlock))
  }, [engine, cfg.sound])

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      try {
        localStorage.setItem(MUTE_KEY, m ? '0' : '1')
      } catch {
        /* private mode */
      }
      return !m
    })
  }, [])

  const play = useCallback((name: SfxName) => engine.play(name), [engine])
  const locked = cfg.sound && engine.supported && !engine.running
  return useMemo(() => ({ play, locked, muted, toggleMute }), [play, locked, muted, toggleMute])
}

const sig = (m: TvData['onCourt'][number]) => `${m.category}|${m.round}|${m.a.names.join('/')}|${m.b.names.join('/')}`

export interface Seen {
  matches: Set<string>
  champs: Set<string>
  played: number
}

/**
 * Key events only — a new match on court, a match finishing, a new champion — each fired once.
 * "Seen" sets and a high-water mark make it immune to a refresh that briefly drops data and then
 * brings it back (which would otherwise re-trigger the same sound). First data never plays.
 */
export function detectEvent(seen: Seen | null, data: TvData): { seen: Seen; event: SfxName | null } {
  const matches = data.onCourt.map(sig)
  const champs = data.champions.map((c) => c.category)
  if (!seen) return { seen: { matches: new Set(matches), champs: new Set(champs), played: data.stats.matchesPlayed }, event: null }
  const newChamp = champs.some((c) => !seen.champs.has(c))
  const newResult = data.stats.matchesPlayed > seen.played
  const newMatch = matches.some((m) => !seen.matches.has(m))
  const next: Seen = {
    matches: new Set([...seen.matches, ...matches]),
    champs: new Set([...seen.champs, ...champs]),
    played: Math.max(seen.played, data.stats.matchesPlayed),
  }
  // One sound per refresh: the most important one.
  return { seen: next, event: newChamp ? 'champion' : newResult ? 'matchEnd' : newMatch ? 'matchStart' : null }
}

/**
 * Slide changes: the Welcome slide (start of each loop) gets the music sting, every other slide a
 * click. Data: event stingers. Each fires exactly once per change.
 */
export function useSfxTriggers(play: Sfx['play'], data: TvData | null, cur: string | null, wipe: number) {
  const lastWipe = useRef(wipe)
  useEffect(() => {
    if (wipe === lastWipe.current) return
    lastWipe.current = wipe
    play(cur === 'welcome' ? 'welcome' : 'click')
  }, [wipe, cur, play])

  const seen = useRef<Seen | null>(null)
  useEffect(() => {
    if (!data) return
    const r = detectEvent(seen.current, data)
    seen.current = r.seen
    if (r.event) play(r.event)
  }, [data, play])
}
