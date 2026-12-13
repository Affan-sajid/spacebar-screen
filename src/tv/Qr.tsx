import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

/** Crisp SVG QR code (quiet zone of 2 modules, as in the design). */
export function Qr({ value, size = 130, label }: { value: string; size?: number; label: string }) {
  const { n, d } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue
        let w = 1
        while (x + w < n && qr.isDark(y, x + w)) w++
        d += `M${x} ${y}h${w}v1h-${w}z`
        x += w - 1
      }
    return { n, d }
  }, [value])
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" style={{ flex: 'none' }}>
      <path fill="#0B0B0B" d={d} />
    </svg>
  )
}
