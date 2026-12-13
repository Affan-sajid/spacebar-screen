import * as cheerio from 'cheerio'
import type { Element } from 'domhandler'
import type { CategoryProgress, Match, MatchStatus, ScheduleSlot, Side, Tournament } from './types.js'

type $ = cheerio.CheerioAPI
type Node = cheerio.Cheerio<Element>

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const num = (s: string) => {
  const n = parseInt(s.replace(/[^\d-]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}
const matchId = (href?: string) => href?.match(/\/m\/([^/?#]+)/)?.[1] ?? ''

function statusOf(label: string): MatchStatus {
  const l = label.toLowerCase()
  if (l === 'live') return 'live'
  if (l === 'scheduled') return 'scheduled'
  if (l === 'tbd' || l.includes('awaiting')) return 'tbd'
  if (l === 'final' || l === 'w/o' || l.includes('retired') || l.includes('walkover')) return 'completed'
  return 'unknown'
}

/** Rows of an "on court"/"result" card: a name span plus an optional `.score` span. */
function compactSides($: $, card: Node, markWinner: boolean): Side[] {
  const sides: Side[] = []
  card.find('div.flex.items-center.gap-2').each((_, row) => {
    const r = $(row)
    const nameEl = r.children('span').first()
    if (!nameEl.length || nameEl.hasClass('score')) return
    const scoreEl = r.children('span.score')
    sides.push({
      name: clean(nameEl.text()),
      scores: scoreEl.length ? [num(scoreEl.text())] : [],
      winner: markWinner && nameEl.hasClass('font-semibold') && !r.hasClass('text-muted') ? true : undefined,
    })
  })
  return sides
}

/** Rows of an "order of play" card: name + club on the left, per-game scores on the right. */
function scheduleSides($: $, card: Node): Side[] {
  const sides: Side[] = []
  card.find('div.space-y-2 > div.flex.items-center.gap-3').each((_, row) => {
    const r = $(row)
    const info = r.children('div').first()
    const scores = r
      .children('div')
      .last()
      .find('span')
      .map((_, s) => $(s).text())
      .get()
      .map((t) => clean(t))
      .filter((t) => /^\d+$/.test(t))
      .map(Number)
    sides.push({
      name: clean(info.children('div').first().text()),
      club: clean(info.children('div').eq(1).text()) || undefined,
      scores,
    })
  })
  return sides
}

function headerBits(text: string) {
  const [category = '', round = ''] = text.split('·').map(clean)
  return { category, round: round || undefined }
}

export function parseTournament(html: string, id: string, source: string): Tournament {
  const $ = cheerio.load(html)

  // Next.js streams Suspense content into hidden <div id="S:x"> blocks that client JS later swaps
  // into <template id="B:x"|"P:x"> placeholders. Do that swap here so the document is whole.
  for (let pass = 0; pass < 8; pass++) {
    let swapped = 0
    $('div[hidden][id^="S:"]').each((_, el) => {
      const key = ($(el).attr('id') ?? '').slice(2)
      const slot = $(`template[id="B:${key}"], template[id="P:${key}"]`).first()
      if (slot.length) {
        slot.replaceWith($(el).contents())
        $(el).remove()
        swapped++
      }
    })
    if (!swapped) break
  }

  // Next.js streams content into hidden <div id="S:n"> blocks; their contents are complete markup.
  const root = $('body')
  const section = (title: string) =>
    root
      .find('h2.h-section')
      .filter((_, h) => clean($(h).text()) === title)
      .first()
      .parent()

  // --- Header / stats --------------------------------------------------------
  const h1 = root.find('h1').first()
  const name = clean(h1.text())
  const metaLine = h1.parent().find('> div').first().children('span').last()
  const [venue, dates] = clean(metaLine.text()).split('·').map(clean)

  const statValue = (label: string) =>
    root
      .find('div.text-\\[11px\\]')
      .filter((_, e) => clean($(e).text()).toLowerCase() === label)
      .first()
      .next()
  const played = statValue('matches played')
  const stats = {
    live: num(statValue('live now').text()),
    played: num(played.clone().children().remove().end().text()),
    totalToFinal: num(played.find('span').text().replace(/^of\s*/, '')),
    categories: num(statValue('categories').text()),
    players: num(statValue('players / teams').text()),
  }

  const categories = root
    .find(`a.rounded-full[href*="/t/${id}/c/"]`)
    .map((_, a) => ({
      id: $(a).attr('href')!.split('/c/')[1],
      name: clean($(a).clone().children().remove().end().text()),
      count: num($(a).find('span').text()),
    }))
    .get()

  // --- Progress table --------------------------------------------------------
  const progress: CategoryProgress[] = section('Matches by category')
    .find('tbody tr')
    .map((_, tr) => {
      const td = $(tr).children('td')
      const cells = td.map((_, c) => clean($(c).text())).get()
      return {
        id: td.eq(0).find('a').attr('href')?.split('/c/')[1],
        name: cells[0],
        toFinal: num(cells[1]),
        played: num(cells[2]),
        live: num(cells[3]),
        upcoming: num(cells[4]),
        timed: num(cells[5]),
        notDrawn: num(cells[6]),
      }
    })
    .get()

  // --- On court now ----------------------------------------------------------
  const onCourt: Match[] = section('On court now')
    .find('a[href*="/m/"]')
    .map((_, a): Match => {
      const card = $(a)
      const lines = card.children('div')
      const court = clean(lines.eq(0).children('span').first().text()).replace(/^Court\s*/i, '')
      const meta = clean(lines.eq(1).text())
      const game = meta.match(/Game\s*(\d+)/i)?.[1]
      const { category, round } = headerBits(meta.replace(/·\s*Game.*$/i, ''))
      const nextEl = card.find('div.border-t')
      const nextText = clean(nextEl.children('div').last().text())
      return {
        id: matchId(card.attr('href')),
        status: 'live',
        statusLabel: 'Live',
        category,
        round,
        court,
        game: game ? Number(game) : undefined,
        sides: compactSides($, card.children('div.space-y-1\\.5'), false),
        next: nextText || undefined,
      }
    })
    .get()

  // --- Order of play ---------------------------------------------------------
  // Slots are streamed in separate chunks, so select them globally rather than inside the section.
  const schedule: ScheduleSlot[] = root
    .find('div.relative.pl-5')
    .filter((_, e) => $(e).children('div.font-display').length > 0)
    .map((_, slot): ScheduleSlot => {
      const s = $(slot)
      return {
        time: clean(s.children('div.font-display').first().text()),
        matches: s
          .find('a[href*="/m/"], a[aria-disabled="true"]')
          .map((_, a): Match => {
            const card = $(a)
            if (card.attr('aria-disabled') === 'true') {
              // Round not drawn yet: players are decided by earlier results.
              const bits = card.children('div').first().children('span').map((_, e) => clean($(e).text()).replace(/^·\s*/, '')).get()
              return {
                id: `tbd-${card.attr('href')?.split('/c/')[1] ?? ''}-${bits[1] ?? ''}-${bits[2] ?? ''}-${s.index()}`,
                status: 'tbd',
                statusLabel: 'Not drawn yet',
                category: bits[0] ?? '',
                round: bits[1] || undefined,
                court: bits[2]?.replace(/^Court\s*/i, '') || undefined,
                sides: [{ name: 'To be decided', scores: [] }, { name: 'To be decided', scores: [] }],
              }
            }
            const head = card.children('div').first()
            const spans = head.children('span')
            const statusLabel = clean(spans.eq(0).text())
            const category = clean(spans.eq(1).text())
            const round = clean(spans.eq(2).text()).replace(/^·\s*/, '')
            const court = clean(head.find('span.ml-auto').text()).replace(/^Court\s*/i, '')
            return {
              id: matchId(card.attr('href')),
              status: statusOf(statusLabel),
              statusLabel,
              category,
              round: round || undefined,
              court: court || undefined,
              sides: scheduleSides($, card),
            }
          })
          .get(),
      }
    })
    .get()

  // --- Latest results --------------------------------------------------------
  const results: Match[] = section('Latest results')
    .find('a[href*="/m/"]')
    .map((_, a): Match => {
      const card = $(a)
      const head = card.children('div').first()
      const { category, round } = headerBits(head.children('span').first().text())
      const statusLabel = clean(head.children('span').last().text())
      return {
        id: matchId(card.attr('href')),
        status: 'completed',
        statusLabel,
        category,
        round,
        sides: compactSides($, card, true),
      }
    })
    .get()

  if (!name) throw new Error('Could not parse tournament page (layout may have changed)')

  return {
    id,
    name,
    venue,
    dates,
    stats,
    categories,
    progress,
    onCourt,
    schedule,
    results,
    fetchedAt: new Date().toISOString(),
    source,
  }
}
