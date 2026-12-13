import type { ReactNode } from 'react'
import { chunk, courtNo, dateLong, dateShort, names, pct, time } from './format'
import { Qr } from './Qr'
import type { Champion, Draw, DrawMatch, Entrant, FinalCard, LiveMatch, Result, RoundRecap, ScheduleRow, TvData } from './types'
import { d, Dot, Head, Time, Trophy, WinDots } from './ui'

export interface SlideDef {
  /** Stable across refreshes: playback tracks the current slide by key. */
  key: string
  /** Rail label (SPEC §4). */
  label: string
  aria: string
  node: ReactNode
}

/** SPEC §4: default loop order; empty slides are skipped; overflow paginates (never shrinks type). */
export function buildSlides(data: TvData, fundUrl: string | null = null): SlideDef[] {
  const s: SlideDef[] = []
  s.push({ key: 'welcome', label: 'Welcome', aria: 'Welcome', node: <Welcome data={data} /> })

  chunk(data.onCourt, 2).forEach((page, i) => s.push({ key: `court-${i}`, label: 'On court', aria: 'On court now', node: <OnCourt matches={page} /> }))

  data.champions.forEach((c) => s.push({ key: `champ-${c.category}`, label: 'Champion', aria: `${c.category} champion`, node: <ChampionSlide c={c} /> }))

  const lr = data.latestResults
  if (lr) chunk(lr.matches, 2).forEach((page, i) => s.push({ key: `results-${i}`, label: 'Results', aria: 'Latest results', node: <Results label={`${lr.category} · ${lr.round}`} matches={page} /> }))

  const rr = data.roundRecap
  if (rr) {
    const pages = Math.max(Math.ceil(rr.played.length / 3), Math.ceil(rr.walkovers.length / 5))
    for (let i = 0; i < pages; i++)
      s.push({ key: `recap-${i}`, label: rr.round, aria: `${rr.category} ${rr.round.toLowerCase()} results`, node: <Recap r={rr} played={rr.played.slice(i * 3, i * 3 + 3)} walkovers={rr.walkovers.slice(i * 5, i * 5 + 5)} /> })
  }

  if (data.comingUp.length) s.push({ key: 'coming', label: 'Coming up', aria: 'Coming up', node: <ComingUp rows={data.comingUp.slice(0, 5)} date={data.comingUp[0].startsAt} /> })

  const dr = data.draw
  if (dr && dr.slots.length) packDrawSlots(dr).forEach((slots, i) => s.push({ key: `draw-${i}`, label: dr.category, aria: `${dr.category} ${dr.round.toLowerCase()} draw`, node: <DrawSlide draw={dr} slots={slots} /> }))

  chunk(data.finals, 4).forEach((page, i) => s.push({ key: `finals-${i}`, label: 'Finals', aria: 'Finals', node: <Finals cards={page} date={data.tournament.startsAt} /> }))

  if (data.progress.rows.length) s.push({ key: 'progress', label: 'Progress', aria: 'Tournament progress', node: <Progress p={data.progress} /> })

  // Last: the fund design, then the fund page full screen (TvApp renders both).
  if (fundUrl) s.push({ key: 'fund', label: 'Fund', aria: 'SpaceBar Cup fund', node: null })
  return s
}

/** Up to 4 time slots per page (SPEC §4.7), fewer when long names make rows taller. */
function packDrawSlots(dr: Draw): Draw['slots'][] {
  const lines = (text: string, perLine: number) => Math.max(1, Math.ceil(text.length / perLine))
  const teamH = (e?: Entrant) => (e && e.names.length ? e.names.reduce((h, n) => h + lines(n, 24) * 29, 0) + (e.affiliation ? 4 + lines(e.affiliation, 36) * 22 : 0) : 70)
  const slotH = (slot: Draw['slots'][number]) => 12 + 28 + Math.max(58, ...slot.matches.map((m) => (m ? Math.max(teamH(m.a), teamH(m.b)) : 0)))
  const budget = 770 - 138 - 24 - 29 // content box − header − gap − court headings
  const pages: Draw['slots'][] = []
  let page: Draw['slots'] = []
  let used = 0
  for (const slot of dr.slots) {
    const h = slotH(slot)
    if (page.length && (page.length >= 4 || used + h > budget)) {
      pages.push(page)
      page = []
      used = 0
    }
    page.push(slot)
    used += h
  }
  if (page.length) pages.push(page)
  return pages
}

// ------------------------------------------------------------------ 4.1 Welcome

function Welcome({ data }: { data: TvData }) {
  const { tournament: t, stats } = data
  const words = t.name.trim().split(/\s+/)
  const last = words.pop() ?? ''
  const first = words.join(' ')
  const long = Math.max(first.length, last.length) > 10
  const cards: [number, string][] = [
    [stats.playersOrTeams, 'Players & teams'],
    [stats.categories, 'Categories'],
    [stats.matchesToFinal, 'Matches to the finals'],
    [stats.courts, stats.courts === 1 ? 'Court' : 'Courts'],
  ]
  return (
    <div className="welcome">
      <div className="col" style={{ alignItems: 'flex-start', minWidth: 0 }}>
        <div className="rv an label" style={d(0)}>
          Tournament day · {dateLong(t.startsAt)}
        </div>
        <h1 className={`rv rvl an${long ? ' long' : ''}`} style={d(1)}>
          {first && <span>{first}</span>}
          <span className="hl">{last}</span>
        </h1>
        {t.venue && (
          <div className="rv sf" style={{ ...d(2), marginTop: 28, fontSize: 50, lineHeight: 1.1, color: '#2E2E2E' }}>
            at {t.venue}
          </div>
        )}
        <div className="rv col" style={{ ...d(3), marginTop: 52, width: '100%', maxWidth: 900, gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="px muted" style={{ fontSize: 22, letterSpacing: '.04em', textTransform: 'uppercase' }}>
              Matches played
            </span>
            <span className="an tn" style={{ fontSize: 44, lineHeight: 1 }}>
              {stats.matchesPlayed}
              <span className="dim"> / {stats.matchesToFinal}</span>
            </span>
          </div>
          <div className="bar" style={{ boxShadow: '4px 4px 0 #0B0B0B' }}>
            <div className="grow edge" style={{ width: `${pct(stats.matchesPlayed, stats.matchesToFinal)}%` }} />
          </div>
        </div>
      </div>
      <div className="col" style={{ gap: 32, minWidth: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22 }}>
          {cards.map(([n, l], i) => (
            <div key={l} className="rv card s6 stat" style={d(2 + i)}>
              <div className="an tn n">{n}</div>
              <div className="l">{l}</div>
            </div>
          ))}
        </div>
        <div className="rv card s6" style={{ ...d(6), display: 'flex', alignItems: 'center', gap: 24, padding: 16 }}>
          <Qr value={t.publicUrl} label="QR code for the live scores page" />
          <div className="col" style={{ gap: 8, minWidth: 0 }}>
            <div className="an up" style={{ fontSize: 34, lineHeight: 1.05 }}>
              Live scores on your phone
            </div>
            <div className="muted wrap" style={{ fontSize: 21, fontWeight: 500, lineHeight: 1.35 }}>
              Scan, or open {t.publicUrlLabel}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.2 On court

function OnCourt({ matches }: { matches: LiveMatch[] }) {
  const same = matches.every((m) => m.category === matches[0].category && m.round === matches[0].round)
  const label = same ? `Live · ${matches[0].category} · ${matches[0].round}` : `Live · ${matches.map((m) => m.court).join(' & ')}`
  return (
    <div className="col fill-h" style={{ gap: 32 }}>
      <Head dot label={label} title="On court now" />
      <div className={`courts${matches.length === 1 ? ' one' : ''}`}>
        {matches.map((m, i) => (
          <CourtCard key={i} m={m} i={i} />
        ))}
      </div>
    </div>
  )
}

function CourtCard({ m, i }: { m: LiveMatch; i: number }) {
  const sc = m.score
  const lead = sc ? (sc.a > sc.b ? 'a' : sc.b > sc.a ? 'b' : null) : null
  // Two names at 84px fill the card; very long names step down so nothing leaves the card.
  const longest = Math.max(names(m.a).length, names(m.b).length)
  const fs = longest > 30 ? 52 : longest > 18 ? 66 : 84
  const row = (e: Entrant, side: 'a' | 'b', dd: number) => (
    <div className="court-row">
      <div className="rv rvl an court-name wrap" style={{ ...d(dd), fontSize: fs }}>
        {names(e)}
      </div>
      {sc && <div className={`an tn live-score${lead === side ? ' lead' : ''}`}>{sc[side]}</div>}
    </div>
  )
  return (
    <div className="rv card court-card" style={d(2 + i)}>
      <div className="winbar">
        <span className="an" style={{ fontSize: 28, lineHeight: 1, letterSpacing: '.04em', textTransform: 'uppercase' }}>
          {m.court}
        </span>
        <WinDots />
      </div>
      <div className="court-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
          <span className="muted" style={{ fontSize: 24, fontWeight: 600 }}>
            {m.category} · {m.round}
          </span>
          <span className="an inplay">
            <Dot />
            <span>{sc && m.game ? `Game ${m.game}` : 'In play'}</span>
          </span>
        </div>
        <div className="vs-block">
          {row(m.a, 'a', 3 + i)}
          <div className="sf muted" style={{ fontSize: 44, lineHeight: 1 }}>
            versus
          </div>
          {row(m.b, 'b', 4 + i)}
        </div>
        {m.next && (
          <div className="next">
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
              <span className="kicker">Next on court {courtNo(m.court)}</span>
              <span className="an" style={{ fontSize: 30, lineHeight: 1 }}>
                {time(m.next.startsAt)}
              </span>
              <span className="muted" style={{ fontSize: 22, fontWeight: 500 }}>
                {m.next.category} · {m.next.round}
              </span>
            </div>
            <div className="clamp2" style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.3 }}>
              {!m.next.a.names.length && !m.next.b.names.length ? (
                'Players to be decided'
              ) : (
                <>
                  {names(m.next.a)} <span style={{ color: '#6E6E6E', fontWeight: 500 }}>vs</span> {names(m.next.b)}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.3 Champion

function ScoreWindow({ title, r, accent, dd }: { title: string; r: Result; accent?: boolean; dd: number }) {
  return (
    <div className="rv card" style={d(dd)}>
      <div className={`winbar${accent ? ' accent' : ''}`}>
        <span className="px wt">{title}</span>
        <WinDots />
      </div>
      <div className="score-rows">
        <div className="score-row">
          <span className="nm wrap">{names(r.winner)}</span>
          <span className="an tn sc">{r.winnerScore}</span>
        </div>
        <div className="score-row lose">
          <span className="nm wrap">{names(r.loser)}</span>
          <span className="an tn sc">{r.loserScore}</span>
        </div>
      </div>
    </div>
  )
}

function ChampionSlide({ c }: { c: Champion }) {
  const full = names(c.champion, '')
  const words = full.split(/\s+/)
  const last = words.length > 1 ? words.pop()! : full
  const first = words.length && full !== last ? words.join(' ') : ''
  const longestWord = Math.max(...full.split(/[\s/]+/).map((w) => w.length))
  // Wraps onto 2 lines past ~9 characters a line; steps down beyond that (SPEC §4.3).
  const size = longestWord > 10 ? ' xsmall' : longestWord > 8 || full.length > 18 ? ' small' : ''
  return (
    <div className="champ">
      <div className="col" style={{ alignItems: 'flex-start', minWidth: 0 }}>
        <div className="rv an label" style={d(0)}>
          {c.category} · Final
        </div>
        <div className="rv px champ-chip" style={d(1)}>
          <Trophy />
          <span>Champion</span>
        </div>
        <h2 className={`rv rvc an${size}`} style={d(2)}>
          {first && <span>{first}</span>}
          <span className="hl">{last}</span>
        </h2>
        <div className="rv sf" style={{ ...d(4), marginTop: 34, fontSize: 48, lineHeight: 1.1, color: '#2E2E2E' }}>
          won the final {c.final.winnerScore}–{c.final.loserScore} against {names(c.final.loser)}
        </div>
      </div>
      <div className="col" style={{ gap: 30, minWidth: 0 }}>
        <ScoreWindow title="Final" r={c.final} accent dd={3} />
        {(c.semiFinals ?? []).slice(0, 2).map((r, i) => (
          <ScoreWindow key={i} title="Semi-final" r={r} dd={5 + i} />
        ))}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.4 Latest results

function Results({ label, matches }: { label: string; matches: Result[] }) {
  return (
    <div className="col fill-h" style={{ gap: 40 }}>
      <Head label={label} title="Latest results" />
      <div className="col" style={{ flex: 1, justifyContent: 'center', gap: 36 }}>
        {matches.map((r, i) => (
          <div key={i} className="rv card result" style={d(2 + i)}>
            <div className="an nm wrap" style={{ textAlign: 'right', paddingRight: 32 }}>
              {names(r.winner)}
            </div>
            <div className="an tn big hl">{r.winnerScore}</div>
            <div className="an dim" style={{ fontSize: 60, lineHeight: 1, textAlign: 'center' }}>
              –
            </div>
            <div className="an tn big dim">{r.loserScore}</div>
            <div className="an nm dim wrap" style={{ paddingLeft: 32 }}>
              {names(r.loser)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.5 Round recap

function Recap({ r, played, walkovers }: { r: RoundRecap; played: Result[]; walkovers: RoundRecap['walkovers'] }) {
  const cols = [played.length > 0, walkovers.length > 0]
  const template = cols[0] && cols[1] ? 'minmax(0, 1.2fr) minmax(0, 1fr)' : 'minmax(0, 1fr)'
  return (
    <div className="col fill-h" style={{ gap: 36 }}>
      <Head label={r.category} title={`${r.round} results`} />
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: template, gap: 56, alignItems: 'start' }}>
        {cols[0] && (
          <div className="col" style={{ gap: 18 }}>
            <div className="rv px up muted" style={{ ...d(2), fontSize: 22 }}>
              Played
            </div>
            {played.map((m, i) => (
              <div key={i} className="rv card s6 mini" style={d(2 + i)}>
                <div className="row">
                  <span className="nm wrap">{names(m.winner)}</span>
                  <span className="an tn sc win">{m.winnerScore}</span>
                </div>
                <div className="row lose">
                  <span className="nm wrap">{names(m.loser)}</span>
                  <span className="an tn sc">{m.loserScore}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {cols[1] && (
          <div className="col" style={{ gap: 12 }}>
            <div className="rv px up muted" style={{ ...d(2), marginBottom: 6, fontSize: 22 }}>
              Through on a walkover
            </div>
            {walkovers.map((w, i) => (
              <div key={i} className="rv wo" style={d(3 + i)}>
                <div className="col" style={{ gap: 2, minWidth: 0 }}>
                  <span className="wrap" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.2 }}>
                    {names(w.winner)}
                  </span>
                  <span className="muted wrap" style={{ fontSize: 20, fontWeight: 500 }}>
                    over {names(w.opponent)}
                  </span>
                </div>
                <span className="px wo-chip">W/O</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.6 Coming up

function courtsLabel(courts: string[]) {
  if (courts.length <= 1) return courts[0] ?? 'Court'
  return `Courts ${courts.map(courtNo).join(' & ')}`
}

function ComingUp({ rows, date }: { rows: ScheduleRow[]; date: string }) {
  return (
    <div className="col fill-h" style={{ gap: 30 }}>
      <Head label={`Order of play · ${dateShort(date)}`} title="Coming up" />
      <div className="card col">
        {rows.map((r, i) => {
          const vs = r.line.split(' vs ')
          return (
            <div key={i} className={`rv sched-row${r.isFinal ? ' final' : ''}`} style={d(2 + i)}>
              <Time iso={r.startsAt} size={60} apSize={26} apColor={r.isFinal ? '#2E2E2E' : '#5C5C5C'} />
              <div className="an court-chip">{courtsLabel(r.courts)}</div>
              <div className="col" style={{ gap: 4, minWidth: 0 }}>
                <span className="kicker" style={r.isFinal ? { fontWeight: 800, color: '#0B0B0B' } : undefined}>
                  {r.category} · {r.round}
                </span>
                <span className="wrap" style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.2 }}>
                  {vs.length === 2 ? (
                    <>
                      {vs[0]} <span className="sf dim">vs</span> {vs[1]}
                    </>
                  ) : (
                    r.line
                  )}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.7 Draw

function Team({ e }: { e: Entrant }) {
  return (
    <div className="team">
      {e.names.map((n, i) => (
        <span key={i} className="p wrap">
          {n}
        </span>
      ))}
      {e.affiliation && <span className="aff wrap">{e.affiliation}</span>}
    </div>
  )
}

function Tbd({ awaiting }: { awaiting?: boolean }) {
  return (
    <div className="team" style={{ alignItems: 'flex-start', gap: 8 }}>
      <span className="p dim">To be decided</span>
      {awaiting && (
        <span className="px" style={{ padding: '5px 10px', border: '2px solid #0B0B0B', fontSize: 16, fontWeight: 600, textTransform: 'uppercase' }}>
          Awaiting players
        </span>
      )}
    </div>
  )
}

function DrawCell({ m, dd }: { m: DrawMatch; dd: number }) {
  return (
    <div className="rv draw-cell" style={d(dd)}>
      {m.a.names.length ? <Team e={m.a} /> : <Tbd awaiting={m.awaitingPlayers} />}
      <div className="sf dim" style={{ fontSize: 28, textAlign: 'center' }}>
        vs
      </div>
      {m.b.names.length ? <Team e={m.b} /> : <Tbd awaiting={m.awaitingPlayers} />}
    </div>
  )
}

function DrawSlide({ draw, slots }: { draw: Draw; slots: Draw['slots'] }) {
  return (
    <div className="col fill-h" style={{ gap: 24 }}>
      <Head label={`${draw.category} · ${draw.round} · From ${time(draw.slots[0].startsAt)}`} title={`${draw.category} draw`} />
      <div className="draw-grid" style={{ gridTemplateColumns: `140px repeat(${draw.courts.length}, minmax(0, 1fr))` }}>
        <div />
        {draw.courts.map((c) => (
          <div key={c} className="rv an up muted" style={{ ...d(1), fontSize: 24, lineHeight: 1.2, letterSpacing: '.04em' }}>
            {c}
          </div>
        ))}
        {slots.flatMap((slot, i) => [
          <div key={`t${i}`} className="rv" style={{ ...d(2 + i), alignSelf: 'center' }}>
            <Time iso={slot.startsAt} size={46} apSize={20} gap={6} />
          </div>,
          ...slot.matches.map((m, j) => (m ? <DrawCell key={`${i}-${j}`} m={m} dd={2 + i} /> : <div key={`${i}-${j}`} />)),
        ])}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.8 Finals

function FinalCardView({ f, dd }: { f: FinalCard; dd: number }) {
  if (f.status === 'complete' && f.champion && f.final) {
    return (
      <div className="rv card fcard done" style={d(dd)}>
        <div className="winbar">
          <span className="px wt">Champion</span>
          <WinDots color="#FBF6EA" small />
        </div>
        <div className="fbody">
          <div className="an fcat">{f.category}</div>
          <div className="px chip solid" style={{ marginTop: 12, alignSelf: 'flex-start' }}>
            Complete
          </div>
          <div className="col" style={{ flex: 1, justifyContent: 'center' }}>
            <div className="an up wrap" style={{ fontSize: 92, lineHeight: 0.92 }}>
              {names(f.champion)}
            </div>
          </div>
          <div style={{ borderTop: '2px solid #0B0B0B', paddingTop: 16, fontSize: 24, fontWeight: 600, lineHeight: 1.3 }}>
            Won {f.final.winnerScore}–{f.final.loserScore} against {names(f.final.loser)}
          </div>
        </div>
      </div>
    )
  }
  const known = [f.a, f.b].filter((e): e is Entrant => !!e && e.names.length > 0)
  const other = [f.a, f.b].find((e) => e && e !== known[0])
  return (
    <div className="rv card fcard" style={d(dd)}>
      <div className="winbar">
        <span className="px wt">Final</span>
        <WinDots small />
      </div>
      <div className="fbody">
        <div className="an fcat">{f.category}</div>
        <div className="px chip" style={{ marginTop: 12, alignSelf: 'flex-start', padding: '4px 10px' }}>
          {f.status === 'scheduled' ? 'Scheduled' : 'Players to be decided'}
        </div>
        <div className="col" style={{ flex: 1, justifyContent: 'center', gap: 8 }}>
          {f.startsAt && <Time iso={f.startsAt} size={100} apSize={32} gap={10} />}
          {f.court && (
            <div className="an up muted" style={{ fontSize: 26, letterSpacing: '.04em' }}>
              {f.court}
            </div>
          )}
        </div>
        <div style={{ borderTop: '2px solid #0B0B0B', paddingTop: 16 }}>
          {f.status === 'scheduled' && known.length ? (
            <div className="col" style={{ gap: 2 }}>
              <span className="wrap" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>
                {names(known[0])}
              </span>
              {known[0].affiliation && (
                <span className="muted wrap" style={{ fontSize: 20, fontWeight: 500 }}>
                  {known[0].affiliation}
                </span>
              )}
              <span className="dim wrap" style={{ marginTop: 6, fontSize: 24, fontWeight: 600 }}>
                vs {names(other)}
              </span>
            </div>
          ) : (
            <div className="muted" style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3 }}>
              {f.note ?? 'Players to be decided'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Finals({ cards, date }: { cards: FinalCard[]; date: string }) {
  return (
    <div className="col fill-h" style={{ gap: 32 }}>
      <Head label={`Finals · ${dateLong(date)}`} title="Today’s finals" />
      <div className="finals">
        {cards.map((f, i) => (
          <FinalCardView key={i} f={f} dd={2 + i} />
        ))}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4.9 Progress

function Progress({ p }: { p: TvData['progress'] }) {
  return (
    <div className="col fill-h" style={{ gap: 32 }}>
      <Head label="All categories" title="Tournament progress" />
      <div className="rv" style={d(2)}>
        <table className="pt">
          <thead>
            <tr>
              <th scope="col" className="px" style={{ width: '33%' }}>
                Category
              </th>
              <th scope="col" className="px" style={{ width: '41%' }}>
                Played
              </th>
              <th scope="col" className="px r" style={{ width: '13%' }}>
                Upcoming
              </th>
              <th scope="col" className="px r" style={{ width: '13%' }}>
                To be drawn
              </th>
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r) => (
              <tr key={r.category}>
                <th scope="row">
                  {r.complete ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <span>{r.category}</span>
                      <span className="px" style={{ padding: '5px 10px', background: '#0B0B0B', color: '#FBF6EA', fontSize: 16, fontWeight: 600, lineHeight: 1.2, textTransform: 'uppercase' }}>
                        Complete
                      </span>
                    </div>
                  ) : (
                    r.category
                  )}
                </th>
                <td>
                  <div className="pbar-row">
                    <div className="bar">
                      <div className={`grow${r.complete || r.played === 0 ? '' : ' edge'}`} style={{ width: `${pct(r.played, r.toFinal)}%` }} />
                    </div>
                    <div className="an tn x">
                      {r.played}
                      <span className="dim"> / {r.toFinal}</span>
                    </div>
                  </div>
                </td>
                <td className={`an tn n${r.upcoming ? '' : ' dim'}`}>{r.upcoming}</td>
                <td className={`an tn n${r.notDrawn ? '' : ' dim'}`}>{r.notDrawn}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="an">
                {p.total.category}
              </th>
              <td>
                <div className="pbar-row">
                  <div className="bar" style={{ background: '#FFFFFF' }}>
                    <div className="grow" style={{ width: `${pct(p.total.played, p.total.toFinal)}%`, background: '#0B0B0B' }} />
                  </div>
                  <div className="an tn x">
                    {p.total.played}
                    <span style={{ color: '#2E2E2E' }}> / {p.total.toFinal}</span>
                  </div>
                </div>
              </td>
              <td className="an tn n">{p.total.upcoming}</td>
              <td className="an tn n">{p.total.notDrawn}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
