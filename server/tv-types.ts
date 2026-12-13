// Data contract for the Space Bar Badminton TV display.
// Build one TvData on the server from the app's own models; the TV view only reads this.
// All times are ISO 8601 strings with offset; the view formats them (Asia/Kolkata).
// See SPEC.md §4 for which slide each field feeds and when a slide is skipped.

export interface TvData {
  generatedAt: string;
  tournament: {
    id: string;
    name: string;            // "Space Bar Badminton"
    venue: string;           // "Bright Sports Centre"
    startsAt: string;        // first day, for the "Sun 13 Dec 2026" label
    publicUrl: string;       // full URL encoded in the Welcome QR code
    publicUrlLabel: string;  // short form shown on screen: "badminton-bice.vercel.app"
  };
  stats: {
    playersOrTeams: number;
    categories: number;
    matchesToFinal: number;  // every match up to and including the finals, drawn or not
    matchesPlayed: number;
    courts: number;
  };
  onCourt: LiveMatch[];               // §4.2: empty → slide skipped
  champions: Champion[];              // §4.3: one slide each, newest first
  latestResults: ResultGroup | null;  // §4.4
  roundRecap: RoundRecap | null;      // §4.5
  comingUp: ScheduleRow[];            // §4.6: next rows, already grouped (max 5 per page)
  draw: Draw | null;                  // §4.7
  finals: FinalCard[];                // §4.8: one per category, by time
  progress: {                         // §4.9
    rows: CategoryProgress[];
    total: CategoryProgress;
  };
  announcements: Announcement[];      // §7: shown in turn; empty → no pop-up
  fund?: Fund | null;                 // fund slide intro; null → page only
}

/** Singles: one name. Doubles: two names. Not decided yet: names = []. */
export interface Entrant {
  names: string[];
  affiliation?: string;  // college / company / community, e.g. "TinkerSpace"
}

export interface LiveMatch {
  court: string;          // "Court 1"
  category: string;       // "Men's Singles"
  round: string;          // "Round 2"
  game?: number;          // current game number, when known
  a: Entrant;
  b: Entrant;
  score?: { a: number; b: number };  // current game points, when known
  next?: ScheduledMatch;  // next match on this court
}

export interface ScheduledMatch {
  startsAt: string;
  category: string;
  round: string;
  a: Entrant;
  b: Entrant;
}

export interface Result {
  winner: Entrant;
  loser: Entrant;
  winnerScore: number;
  loserScore: number;
}

export interface ResultGroup {
  category: string;
  round: string;
  matches: Result[];      // newest first; 2 per page
}

export interface RoundRecap {
  category: string;
  round: string;
  played: Result[];       // 3 per page
  walkovers: { winner: Entrant; opponent: Entrant }[];  // 5 per page; winner = entrant who advanced
}

export interface Champion {
  category: string;
  champion: Entrant;
  final: Result;
  semiFinals?: Result[];
}

export interface ScheduleRow {
  startsAt: string;       // first slot of the row
  endsAt?: string;        // last slot, for grouped rows ("1:00–1:15 PM")
  courts: string[];       // ["Court 2"] or ["Court 1", "Court 2"]
  category: string;
  round: string;          // "Final", "Semi-finals", "Round 3"…
  line: string;           // "TBA vs Gopu Abhayan" · "Three matches, 1:00–1:15 PM" · "Winners of the two semi-finals"
  isFinal?: boolean;      // highlighted row
}

export interface Draw {
  category: string;
  round: string;
  courts: string[];       // column headers
  slots: {
    startsAt: string;
    matches: (DrawMatch | null)[];  // one per court column; null = empty cell
  }[];
}

export interface DrawMatch {
  a: Entrant;
  b: Entrant;             // names = [] → "To be decided"
  awaitingPlayers?: boolean;
}

export interface FinalCard {
  category: string;
  status: 'complete' | 'scheduled' | 'players-tbd';
  startsAt?: string;
  court?: string;
  champion?: Entrant;     // complete
  final?: Result;         // complete
  a?: Entrant;            // scheduled, when known
  b?: Entrant;
  note?: string;          // players-tbd: "Winners of the two semi-finals at 1:30 PM"
}

export interface CategoryProgress {
  category: string;
  played: number;
  toFinal: number;
  upcoming: number;       // drawn, not started
  notDrawn: number;
  complete: boolean;
}

export interface Announcement {
  id: string;
  imageUrl: string;       // portrait poster, shown as-is (designed for 1024×1280)
  alt: string;
  enabled: boolean;
}

/** Fund slide intro (last in the loop), from the Tourney fund page. Amounts in rupees. */
export interface Fund {
  goal: number
  raised: number           // verified donations
  sponsored: number        // covered by sponsors
  total: number            // raised + sponsored
  needed: number
  donors: number
  coveredBy: { by: string; items: string[] }[]
  upiId: string
  payeeName: string
  upiUri: string           // encoded in the slide's QR
  whatsapp: string         // "+91 89212 36124"
  pageUrl: string
  pageLabel: string        // "tourney.samadmj4.workers.dev/t/spacebar-cup/fund"
  recent: { name: string; amount: number }[]  // newest first
}
