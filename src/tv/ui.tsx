import type { CSSProperties, ReactNode } from 'react'
import { hmap } from './format'

export const d = (n: number) => ({ '--d': n }) as CSSProperties

/** Decorative "– □ ×" window controls. */
export function WinDots({ color = '#0B0B0B', small, noX }: { color?: string; small?: boolean; noX?: boolean }) {
  if (noX)
    return (
      <svg aria-hidden="true" width="50" height="20" viewBox="0 0 50 20" fill="none" stroke={color} strokeWidth="2.5">
        <path d="M2 14h16" />
        <rect x="34" y="3" width="14" height="14" />
      </svg>
    )
  return (
    <svg aria-hidden="true" width={small ? 72 : 84} height={small ? 18 : 20} viewBox="0 0 84 20" fill="none" stroke={color} strokeWidth="2.5">
      <path d="M2 14h16" />
      <rect x="34" y="3" width="14" height="14" />
      <path d="M66 3l14 14M80 3 66 17" />
    </svg>
  )
}

export const Dot = ({ off }: { off?: boolean }) => <span className={off ? 'dot off' : 'dot'} />

export function Head({ label, title, dot, h = 'h2' }: { label: ReactNode; title: ReactNode; dot?: boolean; h?: 'h1' | 'h2' }) {
  const H = h
  return (
    <div className="head">
      <div className={`rv an label${dot ? ' with-dot' : ''}`} style={d(0)}>
        {dot && <Dot />}
        <span>{label}</span>
      </div>
      <H className="rv an title" style={d(1)}>
        {title}
      </H>
    </div>
  )
}

/** Time in Anton with a smaller AM/PM. */
export function Time({ iso, size, apSize, apColor = '#5C5C5C', gap = 8 }: { iso: string; size: number; apSize: number; apColor?: string; gap?: number }) {
  const { hm, ap } = hmap(iso)
  return (
    <div className="an tn" style={{ display: 'flex', alignItems: 'baseline', gap }}>
      <span style={{ fontSize: size, lineHeight: size >= 90 ? 0.95 : 1 }}>{hm}</span>
      <span style={{ fontSize: apSize, color: apColor }}>{ap}</span>
    </div>
  )
}

export function Trophy() {
  return (
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </svg>
  )
}

export function Speaker({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10v4h4l6 4V6l-6 4H3z" />
      <path d="M16.5 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11" />
    </svg>
  )
}

export function BrandMark() {
  return (
    <svg aria-hidden="true" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 17 5 3.5h14L15 17" />
      <path d="M9.6 17 8.6 3.5M14.4 17l1-13.5M12 17V3.5" />
      <path d="M6.6 9.5h10.8" />
      <path d="M8.5 17h7v1.5a3.5 3.5 0 0 1-7 0z" />
    </svg>
  )
}

/** SPEC §3: never set digits in Pixelify Sans ("2" reads as "8"). Wraps digit runs in Anton. */
export function PixelSafe({ text }: { text: string }) {
  const parts = text.split(/(\d+)/)
  return (
    <>
      {parts.map((p, i) =>
        /^\d+$/.test(p) ? (
          <span key={i} className="an" style={{ letterSpacing: '.04em' }}>
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </>
  )
}

/** ₹ drawn as SVG: none of the bundled fonts contain U+20B9, and TV fallbacks may show a box. */
export function Rupee({ weight = 10 }: { weight?: number }) {
  return (
    <svg aria-label="₹" role="img" viewBox="0 0 56 100" style={{ height: '0.72em', width: 'auto', marginRight: '0.06em', verticalAlign: 'baseline', overflow: 'visible' }} fill="none" stroke="currentColor" strokeWidth={weight} strokeLinejoin="miter" strokeLinecap="butt">
      <path d="M4 8h50M4 31h50" />
      <path d="M8 8h12c17 0 25 10 25 23s-9 24-25 24H8l40 45" />
    </svg>
  )
}

/** "14843" → "14,843" (Indian grouping). */
export const inr = (n: number) => new Intl.NumberFormat('en-IN').format(n)
