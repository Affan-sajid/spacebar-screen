/** URL settings (SPEC §6): ?seconds=12&every=4&popup=15&announce=off&hold=<rail label>|announcement&accent=%23F79CFF&fixture[=long]&sound=off&volume=0.7&sfx&fund=<url>|off&fundIntro=5&fundPage=15 */
export const FUND_URL = 'https://tourney.samadmj4.workers.dev/t/spacebar-cup/fund'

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
  /** Sound effects for key moments (no background music). */
  sound: boolean
  volume: number
  /** Show a panel to audition every sound effect. */
  sfxPanel: boolean
  /** Page embedded as the last slide (the SpaceBar Cup fund), or null to skip it. */
  fundUrl: string | null
  /** Fund slide: seconds of the fund design, then seconds of the embedded fund page. */
  fundIntroMs: number
  fundPageMs: number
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
    sound: (q.get('sound') ?? '').toLowerCase() !== 'off',
    volume: Math.min(1, Math.max(0, Number(q.get('volume') ?? 0.7) || 0.7)),
    sfxPanel: q.has('sfx'),
    fundUrl: (() => {
      const v = q.get('fund')
      if (v && v.toLowerCase() === 'off') return null
      return v && /^https:\/\//.test(v) ? v : FUND_URL
    })(),
    fundIntroMs: num(q.get('fundIntro'), 5, 1) * 1000,
    fundPageMs: num(q.get('fundPage'), 15, 4) * 1000,
  }
}
