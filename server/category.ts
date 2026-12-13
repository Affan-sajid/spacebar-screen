import { clean, loadWhole } from './html.js'
import { matchId, statusOf } from './parse.js'
import type { MatchStatus } from './types.js'

export interface CatSide {
  /** Singles: one name. Doubles: two. Not decided yet: []. */
  names: string[]
  affiliation?: string
  score?: number
  walkover?: boolean
  winner: boolean
}

export interface CatMatch {
  id: string
  status: MatchStatus | 'cancelled'
  statusLabel: string
  court?: string // "Court 1"
  startsAt?: string // ISO
  sides: CatSide[]
}

export interface CatRound {
  name: string // "Round 1", "Semi-final", "Final"
  matches: CatMatch[]
}

export interface PlannedRound {
  round: string
  slots: { court?: string; startsAt: string }[]
}

export interface CategoryDetail {
  id: string
  name: string
  champion?: string
  /** As listed on the page: latest round first. */
  rounds: CatRound[]
  /** Court time reserved for rounds not drawn yet. */
  planned: PlannedRound[]
}

const EMPTY = new Set(['', 'tba', 'tbd', '—', '-', 'to be decided'])

export function splitNames(raw: string): string[] {
  const s = clean(raw)
  if (EMPTY.has(s.toLowerCase())) return []
  return s.split(/\s+\/\s+/).map(clean).filter(Boolean)
}

/** "TinkerSpace/MakerGram" → "TinkerSpace / MakerGram"; "None" → undefined. */
export function tidyAffiliation(raw?: string): string | undefined {
  const s = clean(raw ?? '')
  if (!s || s.toLowerCase() === 'none') return undefined
  return s.replace(/\s*\/\s*/g, ' / ')
}

const courtName = (raw: string) => {
  const n = clean(raw).replace(/^(court|ct)\s*/i, '')
  return n ? `Court ${n}` : undefined
}

export function parseCategory(html: string, id: string): CategoryDetail {
  const $ = loadWhole(html)
  const main = $('main')
  const name = clean(main.find('h1').first().text())
  const champ = clean(main.find('p.text-gold').first().text()).replace(/^🏆\s*/u, '')

  const matchesSection = main
    .find('h2.h-section')
    .filter((_, h) => clean($(h).text()) === 'Matches')
    .first()
    .parent()

  const rounds: CatRound[] = matchesSection
    .children('div.mb-6')
    .map((_, block): CatRound => {
      const b = $(block)
      return {
        name: clean(b.children('h3').first().text()),
        matches: b
          .find('a[href*="/m/"]')
          .map((_, a): CatMatch => {
            const card = $(a)
            const head = card.children('div').first()
            const statusLabel = clean(head.children('span').first().text())
            const where = head.find('span.ml-auto')
            const court = courtName(where.children('span').first().text())
            const startsAt = where.find('time[datetime]').attr('datetime')
            const sides = card
              .find('div.space-y-2 > div.flex.items-center.gap-3')
              .map((_, row): CatSide => {
                const r = $(row)
                const info = r.children('div').first()
                const scoreText = clean(r.find('span.score').text())
                return {
                  names: splitNames(info.children('div').first().text()),
                  affiliation: tidyAffiliation(info.children('div').eq(1).text()),
                  score: /^\d+$/.test(scoreText) ? Number(scoreText) : undefined,
                  walkover: scoreText === 'W' || undefined,
                  winner: r.find('span.text-win').length > 0,
                }
              })
              .get()
            const status = statusLabel.toLowerCase() === 'cancelled' ? 'cancelled' : statusOf(statusLabel)
            return { id: matchId(card.attr('href')), status, statusLabel, court, startsAt, sides }
          })
          .get(),
      }
    })
    .get()

  const planned: PlannedRound[] = main
    .find('h3')
    .filter((_, h) => clean($(h).text()).toLowerCase().startsWith('planned times'))
    .first()
    .parent()
    .find('div.divide-y > div')
    .map((_, row): PlannedRound => {
      const r = $(row)
      return {
        round: clean(r.find('span.font-medium').first().text()),
        slots: r
          .find('div.mt-1 > span')
          .map((_, s) => ({
            court: courtName(clean($(s).text()).split('·')[0]),
            startsAt: $(s).find('time[datetime]').attr('datetime') ?? '',
          }))
          .get()
          .filter((s) => s.startsAt),
      }
    })
    .get()

  return { id, name, champion: champ || undefined, rounds, planned }
}
