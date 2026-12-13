import { useCallback, useEffect, useRef, useState } from 'react'
import type { Tournament } from './types'

export const POLL_MS = 5000

export interface TournamentState {
  data: Tournament | null
  /** Last fetch failed; `data` (if any) is the last good snapshot. */
  error: string | null
  loading: boolean
  lastUpdated: Date | null
  refresh: () => void
}

/** Polls /api/tournament. Keeps the last good data on screen if a refresh fails (TV-friendly). */
export function useTournament(tournamentId?: string, intervalMs = POLL_MS): TournamentState {
  const [data, setData] = useState<Tournament | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const ctrl = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    ctrl.current?.abort()
    const c = (ctrl.current = new AbortController())
    try {
      const qs = tournamentId ? `?id=${encodeURIComponent(tournamentId)}` : ''
      const res = await fetch(`/api/tournament${qs}`, { signal: AbortSignal.any([c.signal, AbortSignal.timeout(8000)]), cache: 'no-store' })
      if (!res.ok) throw new Error(`API ${res.status}`)
      setData((await res.json()) as Tournament)
      setError(null)
      setLastUpdated(new Date())
    } catch (e) {
      if (c.signal.aborted) return
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      if (!c.signal.aborted) setLoading(false)
    }
  }, [tournamentId])

  useEffect(() => {
    load()
    const t = setInterval(load, intervalMs)
    return () => {
      clearInterval(t)
      ctrl.current?.abort()
    }
  }, [load, intervalMs])

  return { data, error, loading, lastUpdated, refresh: load }
}
