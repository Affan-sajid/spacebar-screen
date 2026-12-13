import * as cheerio from 'cheerio'

export const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
export const num = (s: string) => {
  const n = parseInt(s.replace(/[^\d-]/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

/**
 * Load a Next.js streamed page. Suspense content arrives in hidden <div id="S:x"> blocks that
 * client JS swaps into <template id="B:x"|"P:x"> placeholders; do that swap so the DOM is whole.
 */
export function loadWhole(html: string): cheerio.CheerioAPI {
  const $ = cheerio.load(html)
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
  $('script').remove()
  return $
}
