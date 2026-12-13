// Builds the TV display's TvData (server/tv-types.ts) from the scraped Shuttle pages.
// This is the single mapper between source data and the view: the view never sees source shapes.
import type { CatMatch, CatSide, CategoryDetail } from './category.js'
import type {
  Announcement,
  CategoryProgress,
  Champion,
  Draw,
  Entrant,
  FinalCard,
  LiveMatch,
  Result,
  ResultGroup,
  RoundRecap,
  ScheduleRow,
  ScheduledMatch,
  TvData,
} from './tv-types.js'
import type { Tournament } from './types.js'

export const TZ = 'Asia/Kolkata'
const FINAL = 'Final'
const SEMI = 'Semi-final'

// The fund poster pop-up is replaced by the live fund slide at the end of the loop.
// Add entries here to bring pop-up announcements back.
export const DEFAULT_ANNOUNCEMENTS: Announcement[] = []

export const POSTER_ANNOUNCEMENT: Announcement[] = [
  {
    id: 'spacebar-cup-fund',
    imageUrl: '/tv/chip-in-for-the-cup.png',
    alt: 'Spacebar Cup community fund: Chip in for the cup. Pay any amount by UPI to samadmj4-2@oksbi, share the payment screenshot on WhatsApp to +91 89212 36124, and see it verified on the live fund page.',
    enabled: true,
  },
]

// ---------------------------------------------------------------------------- helpers

interface Ref {
  category: string
  round: string
  match: CatMatch
}

const entrant = (s?: CatSide): Entrant => ({ names: s?.names ?? [], ...(s?.affiliation ? { affiliation: s.affiliation } : {}) })
const bare = (s?: CatSide): Entrant => ({ names: s?.names ?? [] })
const nameLine = (e: Entrant) => (e.names.length ? e.names.join(' / ') : 'TBA')
const isDone = (m: CatMatch) => m.status === 'completed'
const isPending = (m: CatMatch) => m.status === 'scheduled' || m.status === 'tbd'
const isDrawn = (m: CatMatch) => m.sides.some((s) => s.names.length > 0)
const t = (iso?: string) => (iso ? Date.parse(iso) : Number.POSITIVE_INFINITY)

function fmtTime(iso: string, withPeriod = true) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(iso))
  const hm = `${parts.find((p) => p.type === 'hour')?.value}:${parts.find((p) => p.type === 'minute')?.value}`
  const ap = parts.find((p) => p.type === 'dayPeriod')?.value.toUpperCase() ?? ''
  return withPeriod ? `${hm} ${ap}` : hm
}
const period = (iso: string) => fmtTime(iso).split(' ')[1]

function timeRange(a: string, b?: string) {
  if (!b || b === a) return `at ${fmtTime(a)}`
  return period(a) === period(b) ? `${fmtTime(a, false)}–${fmtTime(b)}` : `${fmtTime(a)}–${fmtTime(b)}`
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
const word = (n: number) => WORDS[n] ?? String(n)

/** Scored result: needs a marked winner and both scores. */
function toResult(m: CatMatch): Result | null {
  const w = m.sides.find((s) => s.winner)
  const l = m.sides.find((s) => s !== w)
  if (!w || !l || w.score == null || l.score == null) return null
  return { winner: bare(w), loser: bare(l), winnerScore: w.score, loserScore: l.score }
}

/** Walkover: the winner is the side the source marks as advancing (not the listing order). */
function toWalkover(m: CatMatch) {
  const w = m.sides.find((s) => s.winner)
  const o = m.sides.find((s) => s !== w)
  if (!w || !o || !(w.walkover || o.walkover) || !w.names.length) return null
  return { winner: bare(w), opponent: bare(o) }
}

/** "13 Dec 2026 – 13 Dec 2026" → ISO midnight IST of the first day. */
function startOf(dates?: string): string {
  const m = dates?.match(/(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4})/)
  if (!m) return new Date().toISOString()
  const mon = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].toLowerCase()) + 1
  return `${m[3]}-${String(mon).padStart(2, '0')}-${m[1].padStart(2, '0')}T00:00:00+05:30`
}

// ---------------------------------------------------------------------------- upcoming list

interface Upcoming {
  startsAt: string
  court?: string
  category: string
  round: string
  drawn: boolean
  a: Entrant
  b: Entrant
}

/** Every match that hasn't started: drawn ones from the rounds, undrawn ones from planned court time. */
function upcomingOf(cats: CategoryDetail[]): Upcoming[] {
  const out: Upcoming[] = []
  for (const c of cats) {
    for (const r of c.rounds)
      for (const m of r.matches)
        if (isPending(m) && m.startsAt)
          out.push({ startsAt: m.startsAt, court: m.court, category: c.name, round: r.name, drawn: isDrawn(m), a: entrant(m.sides[0]), b: entrant(m.sides[1]) })
    for (const p of c.planned)
      for (const s of p.slots) out.push({ startsAt: s.startsAt, court: s.court, category: c.name, round: p.round, drawn: false, a: { names: [] }, b: { names: [] } })
  }
  return out.sort((x, y) => t(x.startsAt) - t(y.startsAt) || (x.court ?? '').localeCompare(y.court ?? ''))
}

function comingUpRows(up: Upcoming[], max = 5): ScheduleRow[] {
  const rows: ScheduleRow[] = []
  for (let i = 0; i < up.length && rows.length < max; ) {
    const u = up[i]
    if (u.drawn) {
      rows.push({ startsAt: u.startsAt, courts: u.court ? [u.court] : [], category: u.category, round: u.round, line: `${nameLine(u.a)} vs ${nameLine(u.b)}`, ...(u.round === FINAL ? { isFinal: true } : {}) })
      i++
      continue
    }
    // Collapse consecutive undrawn matches of the same round into one row.
    let j = i
    while (j + 1 < up.length && !up[j + 1].drawn && up[j + 1].category === u.category && up[j + 1].round === u.round) j++
    const group = up.slice(i, j + 1)
    const n = group.length
    const courts = [...new Set(group.map((g) => g.court).filter((c): c is string => !!c))].sort()
    const endsAt = group[n - 1].startsAt
    const sameTime = endsAt === u.startsAt
    let line: string
    if (u.round === FINAL) line = 'Winners of the two semi-finals'
    else if (u.round === SEMI && n === 2 && sameTime && courts.length === 2) line = 'One semi-final on each court'
    else if (n === 1) line = 'Players to be decided'
    else line = `${word(n)} matches, ${timeRange(u.startsAt, endsAt)}`
    rows.push({
      startsAt: u.startsAt,
      ...(sameTime ? {} : { endsAt }),
      courts,
      category: u.category,
      round: u.round === SEMI && n > 1 ? 'Semi-finals' : u.round,
      line,
      ...(u.round === FINAL ? { isFinal: true } : {}),
    })
    i = j + 1
  }
  return rows
}

// ---------------------------------------------------------------------------- builder

export interface BuildOptions {
  announcements?: Announcement[]
  now?: Date
}

export function buildTvData(home: Tournament, cats: CategoryDetail[], opts: BuildOptions = {}): TvData {
  const byId = new Map<string, Ref>()
  for (const c of cats) for (const r of c.rounds) for (const m of r.matches) byId.set(m.id, { category: c.name, round: r.name, match: m })

  // Recency: position in the homepage's "Latest results" list (0 = newest).
  const recency = new Map(home.results.map((r, i) => [r.id, i]))
  const rec = (id: string) => recency.get(id) ?? Number.POSITIVE_INFINITY

  const up = upcomingOf(cats)

  // --- On court (live scores come from the homepage, affiliations from the category pages)
  const onCourt: LiveMatch[] = home.onCourt.map((m) => {
    const ref = byId.get(m.id)
    const court = m.court ? `Court ${m.court}` : ref?.match.court ?? 'Court'
    const [sa, sb] = m.sides
    const a: Entrant = ref ? entrant(ref.match.sides[0]) : { names: sa?.name ? sa.name.split(' / ') : [] }
    const b: Entrant = ref ? entrant(ref.match.sides[1]) : { names: sb?.name ? sb.name.split(' / ') : [] }
    const nxt = up.find((u) => u.court === court)
    const next: ScheduledMatch | undefined = nxt ? { startsAt: nxt.startsAt, category: nxt.category, round: nxt.round, a: nxt.a, b: nxt.b } : undefined
    const hasScore = sa?.scores.length && sb?.scores.length
    return {
      court,
      category: m.category,
      round: m.round ?? ref?.round ?? '',
      ...(m.game ? { game: m.game } : {}),
      a,
      b,
      ...(hasScore ? { score: { a: sa.scores[0], b: sb.scores[0] } } : {}),
      ...(next ? { next } : {}),
    }
  })

  // --- Champions: categories whose final is complete, newest first
  const champions: Champion[] = cats
    .map((c, order) => {
      const fm = c.rounds.find((r) => r.name === FINAL)?.matches.find(isDone)
      const final = fm && toResult(fm)
      if (!fm || !final) return null
      const w = fm.sides.find((s) => s.winner)
      const semis = (c.rounds.find((r) => r.name === SEMI)?.matches ?? []).filter(isDone).map(toResult).filter((r): r is Result => !!r)
      return { order, rec: rec(fm.id), champ: { category: c.name, champion: entrant(w), final, ...(semis.length ? { semiFinals: semis } : {}) } }
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((x, y) => x.rec - y.rec || y.order - x.order)
    .map((x) => x.champ)

  // --- Latest results: the round of the newest scored result (finals are covered by Champion)
  let latestResults: ResultGroup | null = null
  const newest = home.results.map((r) => byId.get(r.id)).find((ref) => ref && ref.round !== FINAL && toResult(ref.match))
  if (newest) {
    const round = cats.find((c) => c.name === newest.category)?.rounds.find((r) => r.name === newest.round)
    const matches = (round?.matches ?? [])
      .filter((m) => isDone(m) && toResult(m))
      .sort((x, y) => rec(x.id) - rec(y.id))
      .slice(0, 4)
      .map((m) => toResult(m)!)
    if (matches.length) latestResults = { category: newest.category, round: newest.round, matches }
  }

  // --- Round recap: the most recent fully finished round (not the final, not the latest-results round)
  let roundRecap: RoundRecap | null = null
  {
    const candidates = cats.flatMap((c, ci) =>
      c.rounds.map((r, ri) => ({ c, r, ci, ri })).filter(({ r }) => {
        const real = r.matches.filter((m) => m.status !== 'cancelled')
        return r.name !== FINAL && real.length > 0 && real.every(isDone) && !(latestResults && latestResults.category === c.name && latestResults.round === r.name)
      }),
    )
    candidates.sort((x, y) => {
      const rx = Math.min(...x.r.matches.map((m) => rec(m.id)))
      const ry = Math.min(...y.r.matches.map((m) => rec(m.id)))
      return rx - ry || x.ri - y.ri || x.ci - y.ci
    })
    const pick = candidates[0]
    if (pick) {
      const done = pick.r.matches.filter(isDone)
      const played = done.map(toResult).filter((r): r is Result => !!r)
      const walkovers = done.map(toWalkover).filter((w): w is NonNullable<typeof w> => !!w)
      if (played.length || walkovers.length) roundRecap = { category: pick.c.name, round: pick.r.name, played, walkovers }
    }
  }

  // --- Draw: the next published round that hasn't started (finals have their own slide)
  let draw: Draw | null = null
  {
    const candidates = cats
      .flatMap((c) => c.rounds.map((r) => ({ c, r })))
      .filter(({ r }) => {
        const real = r.matches.filter((m) => m.status !== 'cancelled')
        return r.name !== FINAL && real.length > 0 && real.every(isPending) && real.some(isDrawn) && real.every((m) => m.startsAt)
      })
      .map((x) => ({ ...x, first: Math.min(...x.r.matches.map((m) => t(m.startsAt))) }))
      .sort((x, y) => x.first - y.first)
    const pick = candidates[0]
    if (pick) {
      const ms = pick.r.matches.filter((m) => m.status !== 'cancelled')
      const courts = [...new Set(ms.map((m) => m.court).filter((c): c is string => !!c))].sort()
      const times = [...new Set(ms.map((m) => m.startsAt!))].sort((x, y) => t(x) - t(y))
      draw = {
        category: pick.c.name,
        round: pick.r.name,
        courts,
        slots: times.map((startsAt) => ({
          startsAt,
          matches: courts.map((court) => {
            const m = ms.find((x) => x.startsAt === startsAt && x.court === court)
            if (!m) return null
            const a = entrant(m.sides[0])
            const b = entrant(m.sides[1])
            return { a, b, ...(a.names.length === 0 || b.names.length === 0 ? { awaitingPlayers: true } : {}) }
          }),
        })),
      }
    }
  }

  // --- Finals: one card per category
  const finals: FinalCard[] = cats
    .map((c): FinalCard | null => {
      const fm = c.rounds.find((r) => r.name === FINAL)?.matches.find((m) => m.status !== 'cancelled')
      if (fm && isDone(fm)) {
        const final = toResult(fm)
        const w = fm.sides.find((s) => s.winner)
        if (final && w) return { category: c.name, status: 'complete', champion: bare(w), final }
      }
      if (fm && isDrawn(fm)) {
        return { category: c.name, status: 'scheduled', ...(fm.startsAt ? { startsAt: fm.startsAt } : {}), ...(fm.court ? { court: fm.court } : {}), a: entrant(fm.sides[0]), b: entrant(fm.sides[1]) }
      }
      const slot = fm?.startsAt ? { startsAt: fm.startsAt, court: fm.court } : c.planned.find((p) => p.round === FINAL)?.slots[0]
      if (!slot) return null
      const semiAt =
        c.rounds.find((r) => r.name === SEMI)?.matches.map((m) => m.startsAt).filter(Boolean).sort()[0] ??
        c.planned.find((p) => p.round === SEMI)?.slots[0]?.startsAt
      return {
        category: c.name,
        status: 'players-tbd',
        startsAt: slot.startsAt,
        ...(slot.court ? { court: slot.court } : {}),
        note: semiAt ? `Winners of the two semi-finals at ${fmtTime(semiAt)}` : 'Players to be decided',
      }
    })
    .filter((f): f is FinalCard => !!f)
    .sort((x, y) => (x.status === 'complete' ? -1 : 0) - (y.status === 'complete' ? -1 : 0) || t(x.startsAt) - t(y.startsAt))

  // --- Progress
  // Computed from the category pages (the homepage table streams its rows in a way an HTML
  // parser drops). Matches the source's own counts: played + live + upcoming + not drawn = to final.
  const rows: CategoryProgress[] = cats.map((c) => {
    const ms = c.rounds.flatMap((r) => r.matches).filter((m) => m.status !== 'cancelled')
    const played = ms.filter(isDone).length
    const live = ms.filter((m) => m.status === 'live').length
    const upcoming = ms.filter(isPending).length
    const notDrawn = c.planned.reduce((n, p) => n + p.slots.length, 0)
    const toFinal = played + live + upcoming + notDrawn
    return { category: c.name, played, toFinal, upcoming, notDrawn, complete: toFinal > 0 && played === toFinal }
  })
  const sum = (k: 'played' | 'toFinal' | 'upcoming' | 'notDrawn') => rows.reduce((n, r) => n + r[k], 0)
  const total: CategoryProgress = { category: 'All categories', played: sum('played'), toFinal: sum('toFinal'), upcoming: sum('upcoming'), notDrawn: sum('notDrawn'), complete: rows.length > 0 && rows.every((r) => r.complete) }

  // --- Stats
  const courtSet = new Set<string>()
  for (const c of cats) {
    for (const r of c.rounds) for (const m of r.matches) if (m.court) courtSet.add(m.court)
    for (const p of c.planned) for (const s of p.slots) if (s.court) courtSet.add(s.court)
  }

  const publicUrl = home.source
  return {
    generatedAt: (opts.now ?? new Date()).toISOString(),
    tournament: { id: home.id, name: home.name, venue: home.venue ?? '', startsAt: startOf(home.dates), publicUrl, publicUrlLabel: new URL(publicUrl).host },
    stats: {
      playersOrTeams: home.stats.players,
      categories: home.stats.categories || cats.length,
      matchesToFinal: home.stats.totalToFinal || total.toFinal,
      matchesPlayed: home.stats.played,
      courts: Math.max(1, courtSet.size),
    },
    onCourt,
    champions,
    latestResults,
    roundRecap,
    comingUp: comingUpRows(up),
    draw,
    finals,
    progress: { rows, total },
    announcements: opts.announcements ?? DEFAULT_ANNOUNCEMENTS,
  }
}
