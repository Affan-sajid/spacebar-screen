import { useEffect, useRef, useState } from 'react'
import { pct } from './format'
import { Qr } from './Qr'
import type { Fund } from './types'
import { d, Head, inr, Rupee, WinDots } from './ui'

/**
 * Fund slide timing: the design (live numbers) for `introMs`, then the fund page full screen.
 * `shows` counts page reveals (drives the wipe over the switch); `reload` refreshes the page a
 * moment after the slide leaves, so it is fresh and already loaded next time round.
 */
export function useFundPhase(active: boolean, hasIntro: boolean, introMs: number) {
  const [page, setPage] = useState(false)
  const [shows, setShows] = useState(0)
  const [reload, setReload] = useState(0)
  const was = useRef(active)
  useEffect(() => {
    let t: number | undefined
    if (active && !was.current) {
      setPage(false)
      t = window.setTimeout(
        () => {
          setPage(true)
          setShows((n) => n + 1)
        },
        hasIntro ? introMs : 700, // no intro data: let the slide wipe pass first
      )
    } else if (!active && was.current) {
      t = window.setTimeout(() => {
        setPage(false)
        setReload((n) => n + 1)
      }, 1500) // after the overlay has faded out
    }
    was.current = active
    return () => window.clearTimeout(t)
  }, [active, hasIntro, introMs])
  return { page: active && page, shows, reload }
}

/** The fund page, embedded exactly as it is, covering the whole screen (the wipe still passes over it). */
export function FundOverlay({ url, show, reload }: { url: string; show: boolean; reload: number }) {
  return (
    <div className="fund-overlay" data-show={String(show)} aria-hidden={!show}>
      <iframe key={reload} src={url} title="SpaceBar Cup fund" tabIndex={-1} />
    </div>
  )
}

function Money({ n, unitWeight }: { n: number; unitWeight?: number }) {
  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      <Rupee weight={unitWeight} />
      {inr(n)}
    </span>
  )
}

export function FundDesign({ f }: { f: Fund }) {
  const pctTotal = pct(f.total, f.goal)
  const pctSponsored = pct(f.sponsored, f.goal)
  const steps: [string, string][] = [
    ['Scan and pay any amount', `by UPI to ${f.upiId}`],
    [`Send the screenshot on WhatsApp`, f.whatsapp],
    ['See it verified on the live fund page', f.pageLabel],
  ]
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: 64, alignItems: 'stretch' }}>
      <div className="col" style={{ minWidth: 0, justifyContent: 'center' }}>
        <Head label="SpaceBar Cup · Community fund" title="Chip in for the cup" />
        <div className="rv" style={{ ...d(2), marginTop: 30, display: 'flex', alignItems: 'baseline', gap: 22, flexWrap: 'wrap' }}>
          <span className="an tn" style={{ fontSize: 150, lineHeight: 0.9 }}>
            <Money n={f.total} unitWeight={11} />
          </span>
          <span className="muted" style={{ fontSize: 30, fontWeight: 600 }}>
            raised of <Money n={f.goal} unitWeight={9} />
          </span>
        </div>
        <div className="rv" style={{ ...d(3), marginTop: 22 }}>
          <div className="bar" style={{ display: 'flex', boxShadow: '4px 4px 0 #0B0B0B' }}>
            <div className="grow" style={{ width: `${pctSponsored}%`, background: '#0B0B0B' }} />
            <div className="grow edge" style={{ width: `${Math.max(0, pctTotal - pctSponsored)}%` }} />
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 24, fontSize: 20, fontWeight: 600, flexWrap: 'wrap' }} className="muted">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <i style={{ width: 16, height: 16, background: '#0B0B0B', display: 'inline-block' }} /> Sponsors <Money n={f.sponsored} unitWeight={12} />
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <i style={{ width: 16, height: 16, background: 'var(--accent)', border: '2px solid #0B0B0B', display: 'inline-block' }} /> Supporters <Money n={f.raised} unitWeight={12} />
            </span>
          </div>
        </div>
        <div style={{ marginTop: 30, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22 }}>
          <div className="rv card s6 stat" style={{ ...d(4), padding: '18px 24px' }}>
            <div className="an tn n" style={{ fontSize: 72 }}>
              <Money n={f.needed} unitWeight={11} />
            </div>
            <div className="l">Still needed</div>
          </div>
          <div className="rv card s6 stat" style={{ ...d(5), padding: '18px 24px' }}>
            <div className="an tn n" style={{ fontSize: 72 }}>
              {f.donors}
            </div>
            <div className="l">Supporters so far</div>
          </div>
        </div>
        {(f.recent.length > 0 || f.coveredBy.length > 0) && (
          <div className="rv col" style={{ ...d(6), marginTop: 26, gap: 8 }}>
            {f.recent.length > 0 && (
              <div className="clamp2" style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.35 }}>
                <span className="sf" style={{ fontSize: 34, color: '#2E2E2E', marginRight: 10 }}>
                  Thank you
                </span>
                {f.recent.map((r) => r.name).join(' · ')}
              </div>
            )}
            {f.coveredBy.map((c) => (
              <div key={c.by} className="muted" style={{ fontSize: 20, fontWeight: 600 }}>
                {c.items.join(', ')} covered by {c.by}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="rv card col" style={{ ...d(3), minWidth: 0, alignSelf: 'center' }}>
        <div className="winbar accent">
          <span className="px wt">Pay by UPI</span>
          <WinDots />
        </div>
        <div className="col" style={{ padding: '24px 30px 26px', gap: 20 }}>
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <div style={{ padding: 10, border: '2px solid #0B0B0B', background: '#fff', flex: 'none' }}>
              <Qr value={f.upiUri} size={250} label={`UPI QR code to pay ${f.payeeName}`} />
            </div>
            <div className="col" style={{ gap: 8, minWidth: 0 }}>
              <div className="an up" style={{ fontSize: 34, lineHeight: 1.05 }}>
                Any amount helps
              </div>
              <div className="muted" style={{ fontSize: 19, fontWeight: 500, lineHeight: 1.35 }}>
                GPay, PhonePe, Paytm or any UPI app
              </div>
              <div className="wrap" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25 }}>
                {f.upiId}
              </div>
              <div className="muted" style={{ fontSize: 18, fontWeight: 500 }}>
                {f.payeeName}
              </div>
            </div>
          </div>
          <div className="col" style={{ gap: 14, borderTop: '2px solid #0B0B0B', paddingTop: 18 }}>
            {steps.map(([a, b], i) => (
              <div key={i} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <span className="an hl" style={{ flex: 'none', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, border: '2px solid #0B0B0B' }}>
                  {i + 1}
                </span>
                <div className="col" style={{ gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25 }}>{a}</span>
                  <span className="muted wrap" style={{ fontSize: 18, fontWeight: 500 }}>
                    {b}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
