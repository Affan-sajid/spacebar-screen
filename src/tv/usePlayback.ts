import { useCallback, useEffect, useReducer, useRef, type MutableRefObject } from 'react'
import type { TvConfig } from './config'

// Playback state machine, ported from spacebar-tv-handoff/prototype/tv.js (SPEC §6).
// The current slide is tracked by key, so rebuilding the slide list on a data refresh never
// resets the loop. Counters (run/wipe/popRun) are used as React keys to restart CSS animations.

interface State {
  cur: string | null
  prev: string | null
  run: number
  wipe: number
  paused: boolean
  pop: boolean
  popSeen: boolean
  popRun: number
  popIdx: number
  since: number
}

type Action =
  | { type: 'go'; keys: string[]; to: number; counted: boolean }
  | { type: 'openPop' }
  | { type: 'endPop'; keys: string[] }
  | { type: 'close' }
  | { type: 'pause' }
  | { type: 'ensure'; keys: string[] }

function go(s: State, keys: string[], to: number, counted: boolean): State {
  if (!keys.length) return s
  const n = keys.length
  const target = keys[((to % n) + n) % n]
  if (target === s.cur) return { ...s, run: s.run + 1, pop: false }
  return { ...s, prev: s.cur, cur: target, run: s.run + 1, wipe: s.wipe + 1, pop: false, since: counted ? s.since + 1 : s.since }
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'go':
      return go(s, a.keys, a.to, a.counted)
    case 'openPop':
      return { ...s, pop: true, popSeen: true, since: 0, popRun: s.popRun + 1, popIdx: s.popSeen ? s.popIdx + 1 : s.popIdx }
    case 'endPop': {
      const i = s.cur ? a.keys.indexOf(s.cur) : -1
      return { ...go({ ...s, pop: false }, a.keys, i + 1, false), pop: false }
    }
    case 'close':
      return { ...s, pop: false }
    case 'pause':
      return { ...s, paused: !s.paused, run: s.run + 1, popRun: s.pop ? s.popRun + 1 : s.popRun }
    case 'ensure':
      return s.cur === null && a.keys.length ? { ...s, cur: a.keys[0] } : s
  }
}

export interface Playback extends State {
  held: boolean
  popPinned: boolean
  next: () => void
  prevSlide: () => void
  goTo: (i: number) => void
  announce: () => void
  close: () => void
  togglePause: () => void
}

/**
 * @param keysRef     keys of the slides in the current loop, written by the caller each render. It
 *                    may include a "ghost" slide that just left the data but gets to finish its time.
 * @param count       number of slides (re-checks the first slide when slides appear).
 * @param holdKey     slide to hold on (?hold=<rail label>).
 * @param canAnnounce whether there's an enabled announcement.
 */
export function usePlayback(
  keysRef: MutableRefObject<string[]>,
  count: number,
  cfg: TvConfig,
  canAnnounce: boolean,
  holdKey?: string,
  /** Per-slide time on screen (ms); defaults to cfg.slideMs. */
  durOf?: (key: string) => number,
): Playback {
  const popPinned = cfg.hold === 'announcement' && canAnnounce
  const [s, dispatch] = useReducer(reducer, undefined, () => ({
    cur: null,
    prev: null,
    run: 0,
    wipe: 0,
    paused: false,
    pop: popPinned,
    popSeen: popPinned,
    popRun: 0,
    popIdx: 0,
    since: 0,
  }))

  // Latest values for timers, without re-arming them on every data refresh.
  const live = useRef({ cfg, canAnnounce, s, durOf })
  live.current = { cfg, canAnnounce, s, durOf }

  // First slide (or the held one) once slides exist.
  useEffect(() => {
    if (holdKey && s.cur !== holdKey) dispatch({ type: 'go', keys: keysRef.current, to: keysRef.current.indexOf(holdKey), counted: false })
    else dispatch({ type: 'ensure', keys: keysRef.current })
  }, [holdKey, count, s.cur, keysRef])

  // ?hold=announcement: open it as soon as there is one to show.
  useEffect(() => {
    if (popPinned && !s.pop) dispatch({ type: 'openPop' })
  }, [popPinned, s.pop])

  const held = !!holdKey || popPinned
  useEffect(() => {
    if (s.paused || held || s.cur === null) return
    const { cfg: c } = live.current
    const id = window.setTimeout(
      () => {
        const { cfg: c2, canAnnounce: ann, s: st } = live.current
        const ks = keysRef.current
        if (st.pop) return dispatch({ type: 'endPop', keys: ks })
        if (c2.announce && ann && st.since + 1 >= c2.every) return dispatch({ type: 'openPop' })
        const i = st.cur ? ks.indexOf(st.cur) : -1
        dispatch({ type: 'go', keys: ks, to: i + 1, counted: true })
      },
      s.pop ? c.popMs : s.cur && live.current.durOf ? live.current.durOf(s.cur) : c.slideMs,
    )
    return () => window.clearTimeout(id)
  }, [s.cur, s.run, s.pop, s.popRun, s.paused, held, keysRef])

  const idx = useCallback(() => (live.current.s.cur ? keysRef.current.indexOf(live.current.s.cur) : 0), [keysRef])
  return {
    ...s,
    held: held || s.paused,
    popPinned,
    next: useCallback(() => dispatch({ type: 'go', keys: keysRef.current, to: idx() + 1, counted: false }), [keysRef, idx]),
    prevSlide: useCallback(() => dispatch({ type: 'go', keys: keysRef.current, to: idx() - 1, counted: false }), [keysRef, idx]),
    goTo: useCallback((i: number) => dispatch({ type: 'go', keys: keysRef.current, to: i, counted: false }), [keysRef]),
    announce: useCallback(() => dispatch({ type: 'openPop' }), []),
    close: useCallback(() => dispatch({ type: 'close' }), []),
    togglePause: useCallback(() => dispatch({ type: 'pause' }), []),
  }
}
