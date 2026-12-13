export type MatchStatus = 'live' | 'scheduled' | 'tbd' | 'completed' | 'unknown'

export interface Side {
  name: string
  club?: string
  /** One entry per game (or the current game for live matches). */
  scores: number[]
  winner?: boolean
}

export interface Match {
  id: string
  status: MatchStatus
  /** Raw status label shown on the source site, e.g. "Scheduled", "Awaiting players", "Final", "W/O". */
  statusLabel?: string
  category: string
  round?: string
  court?: string
  game?: number
  sides: Side[]
  /** Only on live matches: the next match on that court. */
  next?: string
}

export interface CategoryProgress {
  id?: string
  name: string
  toFinal: number
  played: number
  live: number
  upcoming: number
  timed: number
  notDrawn: number
}

export interface ScheduleSlot {
  time: string
  matches: Match[]
}

export interface Tournament {
  id: string
  name: string
  venue?: string
  dates?: string
  stats: {
    live: number
    played: number
    totalToFinal: number
    categories: number
    players: number
  }
  categories: { id: string; name: string; count: number }[]
  progress: CategoryProgress[]
  onCourt: Match[]
  schedule: ScheduleSlot[]
  results: Match[]
  fetchedAt: string
  source: string
}
