import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { readConfig } from './config'
import { dateLong, hmap } from './format'
import { FundDesign, FundOverlay, useFundPhase } from './FundSlide'
import { buildSlides, type SlideDef } from './slides'
import './tv.css'
import { BrandMark, Dot, PixelSafe, Speaker, WinDots } from './ui'
import { usePlayback } from './usePlayback'
import { useTvData } from './useTvData'
import { SFX_NAMES } from './sfx'
import { useSfx, useSfxTriggers } from './useSfx'

/** Fit the 1920×1080 stage to any window, letterboxed (SPEC §2). */
function useFitScale() {
  const [k, setK] = useState(() => Math.min(innerWidth / 1920, innerHeight / 1080))
  useEffect(() => {
    const on = () => setK(Math.min(innerWidth / 1920, innerHeight / 1080))
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return k
}

/** Hide the cursor after 3 s without movement (kiosk nicety). */
function useHideCursor() {
  useEffect(() => {
    let t: number | undefined
    const on = () => {
      document.body.classList.remove('nocursor')
      clearTimeout(t)
      t = window.setTimeout(() => document.body.classList.add('nocursor'), 3000)
    }
    on()
    addEventListener('mousemove', on)
    return () => {
      clearTimeout(t)
      removeEventListener('mousemove', on)
      document.body.classList.remove('nocursor')
    }
  }, [])
}

/** Device clock, shown in Asia/Kolkata. Own component so the stage doesn't re-render every second. */
function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const { hm, ap } = hmap(now)
  return (
    <div className="an tn clock">
      <span className="hm">{hm}</span>
      <span className="ap">{ap}</span>
    </div>
  )
}

/** Keep a slide that just dropped out of the data on screen until its time is up (SPEC §8). */
function withGhost(slides: SlideDef[], cur: string | null, prev: SlideDef[]): SlideDef[] {
  if (!cur || slides.some((s) => s.key === cur)) return slides
  const at = prev.findIndex((s) => s.key === cur)
  if (at < 0) return slides
  return [...slides.slice(0, at), prev[at], ...slides.slice(at)]
}

export default function TvApp() {
  const cfg = useMemo(() => readConfig(), [])
  const { data, error, stale } = useTvData(cfg.tournamentId, cfg.fixture)
  const k = useFitScale()
  useHideCursor()

  const slides = useMemo(() => (data ? buildSlides(data, cfg.fundUrl) : []), [data, cfg.fundUrl])
  const announcements = useMemo(() => (data?.announcements ?? []).filter((a) => a.enabled), [data])
  const holdKey = cfg.hold && cfg.hold !== 'announcement' ? slides.find((s) => s.label.toLowerCase() === cfg.hold)?.key : undefined

  const keysRef = useRef<string[]>([])
  const shown = useRef<SlideDef[]>([])
  const hasFundIntro = !!data?.fund
  const durOf = (key: string) => (key === 'fund' ? (hasFundIntro ? cfg.fundIntroMs : 0) + cfg.fundPageMs : cfg.slideMs)
  const pb = usePlayback(keysRef, slides.length, cfg, announcements.length > 0, holdKey, durOf)
  const display = withGhost(slides, pb.cur, shown.current)
  shown.current = display
  keysRef.current = display.map((s) => s.key)
  const curIdx = display.findIndex((s) => s.key === pb.cur)
  const ann = announcements.length ? announcements[pb.popIdx % announcements.length] : undefined
  const sfx = useSfx(cfg)
  const fundPhase = useFundPhase(pb.cur === 'fund', hasFundIntro, cfg.fundIntroMs)
  useSfxTriggers(sfx.play, data, pb.cur, pb.wipe) // no sound when the fund design switches to the embedded page

  const t = data?.tournament
  const stageStyle = { '--dur': `${cfg.slideMs}ms`, '--pdur': `${cfg.popMs}ms`, ...(cfg.accent ? { '--accent': cfg.accent } : {}) } as CSSProperties

  return (
    <div className="fit" style={{ transform: `translate(-50%, -50%) scale(${k})` }}>
      <div className="stage" data-hold={String(pb.held || pb.pop)} style={stageStyle}>
        <div className="grid-bg" aria-hidden="true" />

        <header className="topbar">
          <div className="brand">
            <div className="brand-mark">
              <BrandMark />
            </div>
            <div className="col" style={{ gap: 6, minWidth: 0 }}>
              <div className="an brand-name">{t?.name ?? 'Space Bar Badminton'}</div>
              {t && (
                <div className="brand-sub">
                  {t.venue ? `${t.venue} · ` : ''}
                  {dateLong(t.startsAt)}
                </div>
              )}
            </div>
          </div>
          <div className="topright">
            <div className="ctrl">
              <button className="cb" type="button" onClick={pb.announce} aria-label="Show the announcement now" disabled={!ann}>
                <Speaker />
              </button>
              <button className="cb" type="button" onClick={pb.prevSlide} aria-label="Previous slide">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <button className="cb" type="button" onClick={pb.togglePause} aria-label={pb.paused ? 'Resume slideshow' : 'Pause slideshow'}>
                {pb.paused ? (
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5.5v13l11-6.5z" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6.5" y="5" width="4" height="14" />
                    <rect x="13.5" y="5" width="4" height="14" />
                  </svg>
                )}
              </button>
              <button className="cb" type="button" onClick={pb.next} aria-label="Next slide">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
              {cfg.sound && (
                <button className="cb" type="button" onClick={sfx.toggleMute} aria-label={sfx.muted ? 'Turn sound effects on' : 'Mute sound effects'} aria-pressed={sfx.muted}>
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18V5l11-2v13" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="17" cy="16" r="3" />
                    {sfx.muted && <path d="M3 3l18 18" />}
                  </svg>
                </button>
              )}
            </div>
            {sfx.locked && !sfx.muted && (
              <div className="an live-chip sound-chip" role="note">
                Press any key for sound
              </div>
            )}
            <div className="an live-chip" role="status">
              <Dot off={stale} />
              <span>{stale ? 'Reconnecting…' : 'Live'}</span>
            </div>
            <Clock />
          </div>
        </header>

        <main className="slides">
          {!data && (
            <div className="boot col">
              <div className="an">{error ? 'Waiting for live scores…' : 'Loading…'}</div>
              {/* Shown on the TV so a failure can be diagnosed without devtools. */}
              {error && <div className="boot-err">{error} · retrying</div>}
            </div>
          )}
          {display.map((s) => (
            <section key={s.key} className="slide" aria-label={s.aria} aria-hidden={s.key !== pb.cur} data-state={s.key === pb.cur ? 'in' : s.key === pb.prev ? 'out' : 'idle'}>
              {s.key === 'fund' ? data?.fund ? <FundDesign f={data.fund} /> : null : s.node}
            </section>
          ))}
        </main>

        <nav className="rail" aria-label="Slides">
          {display.map((s, i) => (
            <button key={s.key} className="seg" type="button" aria-label={`Show ${s.label}`} data-on={String(i === curIdx)} data-past={String(i < curIdx)} onClick={() => pb.goTo(i)}>
              <span className="lbl">
                <PixelSafe text={s.label} />
              </span>
              <span className="trk">
                <span className="fill" key={i === curIdx ? `run-${pb.run}` : 'idle'} style={i === curIdx ? ({ '--dur': `${durOf(s.key)}ms` } as CSSProperties) : undefined} />
              </span>
            </button>
          ))}
        </nav>

        <div className="pop" data-state={pb.pop && ann ? 'in' : pb.popSeen ? 'out' : 'idle'} data-hold={String(pb.popPinned || pb.paused)} role="dialog" aria-label={ann ? `Announcement: ${ann.alt.split(':')[0]}` : 'Announcement'} aria-hidden={!pb.pop}>
          <div className="scrim" aria-hidden="true" />
          <div className="win">
            <div className="pop-bar">
              <div className="px" style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 24, fontWeight: 600, textTransform: 'uppercase' }}>
                <Speaker size={24} />
                <span>Announcement</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <WinDots noX />
                <button className="xb" type="button" onClick={pb.close} aria-label="Close announcement">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.6">
                    <path d="M2 2l14 14M16 2 2 16" />
                  </svg>
                </button>
              </div>
            </div>
            <div style={{ position: 'relative' }}>
              {ann && <img src={ann.imageUrl} alt={ann.alt} style={{ display: 'block', width: 730, height: 912, objectFit: 'cover' }} />}
              <span className="ptrack" aria-hidden="true">
                <span className="pfill" key={`p-${pb.popRun}`} />
              </span>
            </div>
          </div>
        </div>

        {cfg.sfxPanel && (
          <div className="sfx-panel" role="group" aria-label="Sound effects">
            {SFX_NAMES.map((n) => (
              <button key={n} type="button" className="px" onClick={() => sfx.play(n)}>
                {n}
              </button>
            ))}
          </div>
        )}

        {cfg.fundUrl && <FundOverlay url={cfg.fundUrl} show={fundPhase.page} reload={fundPhase.reload} />}

        {/* The same wipe sweeps over the switch from the fund design to the full-screen page. */}
        <div className={`wipe${fundPhase.shows > 0 ? ' go' : ''}`} key={`fw-${fundPhase.shows}`} aria-hidden="true">
          <span className="w1" />
          <span className="w2" />
        </div>

        <div className={`wipe${pb.wipe > 0 ? ' go' : ''}`} key={`w-${pb.wipe}`} aria-hidden="true">
          <span className="w1" />
          <span className="w2" />
        </div>
      </div>
    </div>
  )
}
