import { useEffect, useRef, useState } from 'react'
import sample from './fixtures/sample.json'
import type { TvData } from './types'

export const REFRESH_MS = 15_000
export const STALE_MS = 120_000

/** QA: every player name doubled ("Fiona Aju" → "Fiona Aju Fiona Aju"), per SPEC §10. */
function stretchNames(d: TvData): TvData {
  return JSON.parse(JSON.stringify(d), function (key, value) {
    if (key === 'names' && Array.isArray(value)) return value.map((n: string) => `${n} ${n}`)
    if ((key === 'line' || key === 'note') && typeof value === 'string' && / vs /.test(value)) return value.replace(/([^/]+?)( vs |$)/g, (_m: string, a: string, b: string) => `${a} ${a.trim()}${b}`)
    return value
  })
}

export interface TvDataState {
  data: TvData | null
  error: string | null
  /** No fresh data for STALE_MS: show "Reconnecting…" instead of LIVE. */
  stale: boolean
}

/**
 * Fetches TvData every 15 s (SPEC §8). A failed refresh keeps the last good data; nothing blanks.
 * `fixture` renders data/tv-data.sample.json instead (for matching the design screenshots).
 */
export function useTvData(tournamentId: string | undefined, fixture: false | 'sample' | 'long'): TvDataState {
  const [data, setData] = useState<TvData | null>(() => (fixture === 'long' ? stretchNames(sample as TvData) : fixture ? (sample as TvData) : null))
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const lastOk = useRef(Date.now())

  useEffect(() => {
    if (fixture) return
    let alive = true
    let got = false
    let ctrl: AbortController | null = null
    let timer: number | undefined
    const load = async () => {
      ctrl?.abort()
      // Plain AbortController + setTimeout: TV browsers are often older Chromium builds without
      // AbortSignal.any (Chrome 116+) or AbortSignal.timeout (Chrome 103+).
      const c = (ctrl = typeof AbortController === 'function' ? new AbortController() : null)
      let timedOut = false
      const killer = window.setTimeout(() => {
        timedOut = true
        c?.abort()
      }, 12_000)
      try {
        const qs = tournamentId ? `?id=${encodeURIComponent(tournamentId)}` : ''
        // No cache-buster: the API sends browsers `max-age=0, must-revalidate`, and a stable URL
        // lets the CDN share one upstream scrape across screens (s-maxage=5).
        const res = await fetch(`/api/tv${qs}`, c ? { signal: c.signal, cache: 'no-store' } : { cache: 'no-store' })
        if (!res.ok) throw new Error(`API ${res.status}`)
        const next = (await res.json()) as TvData
        if (!alive) return
        got = true
        setData(next)
        setError(null)
        lastOk.current = Date.now()
        setStale(false)
      } catch (e) {
        if (!alive || (c?.signal.aborted && !timedOut)) return
        setError(timedOut ? 'Request timed out' : e instanceof Error ? `${e.name}: ${e.message}` : String(e))
      } finally {
        window.clearTimeout(killer)
        // Until the first good response, retry quickly; then refresh every 15 s.
        if (alive) timer = window.setTimeout(load, got ? REFRESH_MS : 4_000)
      }
    }
    load()
    const watch = setInterval(() => setStale(Date.now() - lastOk.current > STALE_MS), 5_000)
    return () => {
      alive = false
      ctrl?.abort()
      clearTimeout(timer)
      clearInterval(watch)
    }
  }, [tournamentId, fixture])

  return { data, error, stale }
}
