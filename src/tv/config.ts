/** URL settings (SPEC §6): ?seconds=12&every=4&popup=15&announce=off&hold=<rail label>|announcement&accent=%23F79CFF&fixture[=long] */
export interface TvConfig {
  slideMs: number
  every: number
  popMs: number
  announce: boolean
  hold: string // lowercased rail label, "announcement", or ""
  accent?: string
  /** Render the sample fixture instead of live data. "long" doubles every name (overflow QA). */
  fixture: false | 'sample' | 'long'
  tournamentId?: string
}

export function readConfig(loc: Location = window.location): TvConfig {
  const q = new URLSearchParams(loc.search)
  const num = (v: string | null, fallback: number, min: number) => {
    const n = Number(v)
    return Math.max(min, Number.isFinite(n) && n > 0 ? n : fallback)
  }
  const path = loc.pathname.match(/^\/t\/([a-z0-9]+)(?:\/tv)?\/?$/i)
  const accent = q.get('accent') ?? undefined
  return {
    slideMs: num(q.get('seconds'), 12, 4) * 1000,
    every: Math.round(num(q.get('every'), 4, 1)),
    popMs: num(q.get('popup'), 15, 4) * 1000,
    announce: (q.get('announce') ?? '').toLowerCase() !== 'off',
    hold: (q.get('hold') ?? '').trim().toLowerCase(),
    accent: accent && /^#[0-9a-f]{3,8}$/i.test(accent) ? accent : undefined,
    fixture: q.has('fixture') ? (q.get('fixture') === 'long' ? 'long' : 'sample') : false,
    tournamentId: path?.[1] ?? q.get('t') ?? undefined,
  }
}
