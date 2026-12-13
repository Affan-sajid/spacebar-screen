import type { Entrant } from './types'

export const TZ = 'Asia/Kolkata'

const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true })
const longDate = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' })

/** { hm: "1:00", ap: "PM" } in Asia/Kolkata. */
export function hmap(input: string | Date): { hm: string; ap: string } {
  // Parse "1:00 PM" from format(): works on old TV browsers where formatToParts is missing or
  // names the AM/PM part "dayperiod".
  const s = timeFmt.format(typeof input === 'string' ? new Date(input) : input)
  const m = s.match(/(\d{1,2}:\d{2})\s*([AaPp]\.?\s*[Mm]\.?)?/)
  return { hm: m?.[1] ?? s, ap: (m?.[2] ?? '').replace(/[.\s]/g, '').toUpperCase() }
}
export const time = (iso: string) => {
  const { hm, ap } = hmap(iso)
  return `${hm} ${ap}`
}
/** "Sun 13 Dec 2026" */
export const dateLong = (iso: string) => longDate.format(new Date(iso)).replace(/,/g, '')
/** "Sun 13 Dec" */
export const dateShort = (iso: string) => shortDate.format(new Date(iso)).replace(/,/g, '')

export const names = (e?: Entrant, empty = 'TBA') => (e?.names.length ? e.names.join(' / ') : empty)

export const pct = (a: number, b: number) => (b > 0 ? Math.min(100, (a / b) * 100) : 0)

export function chunk<T>(xs: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n))
  return out
}

/** "Court 1" → "1" */
export const courtNo = (c?: string) => c?.replace(/^court\s*/i, '') ?? ''
