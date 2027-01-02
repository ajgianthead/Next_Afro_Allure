// Splits open times into pictures that stay easy to read. Sizes are for a
// picture 360 wide; it's drawn bigger or smaller to match.

import type { Openings } from './types'

export type Shape = 'story' | 'post' | 'square'
export const SHAPES: Record<Shape, { height: number; out: number; top: number; bottom: number; title: number; titleLines: number }> = {
  // Stories keep clear of Instagram's own buttons at the top and bottom.
  story: { height: 640, out: 1920, top: 74, bottom: 84, title: 42, titleLines: 2 },
  post: { height: 450, out: 1350, top: 26, bottom: 26, title: 27, titleLines: 1 },
  square: { height: 360, out: 1080, top: 22, bottom: 22, title: 25, titleLines: 1 },
}
export const LINE = 21, GAP = 19
/** Above and below the list: the name, title, services and link. */
export const HEAD = 30, FOOT = 74
/** Letters that fit beside the date. */
const ACROSS = 28

export type Row = { date: string; lines: string[] }

/** Puts times side by side while they fit. */
export function packLines(times: string[]) {
  const lines: string[] = []
  for (const t of times) {
    const last = lines[lines.length - 1]
    if (last && last.length + 2 + t.length <= ACROSS) lines[lines.length - 1] = `${last}, ${t}`
    else lines.push(t)
  }
  return lines
}

export function splitPages(days: Openings['days'], shape: Shape): Row[][] {
  const s = SHAPES[shape], room = s.height - s.top - s.bottom - HEAD - s.title * 1.2 * s.titleLines - FOOT
  const most = Math.max(1, Math.floor((room - GAP) / LINE))
  const pages: Row[][] = []
  let page: Row[] = [], used = 0
  for (const d of days) {
    const lines = packLines(d.times)
    // A day too long for one picture carries on in the next.
    for (let i = 0; i < lines.length; i += most) {
      const part = lines.slice(i, i + most), tall = part.length * LINE + GAP
      if (page.length && used + tall > room) { pages.push(page); page = []; used = 0 }
      page.push({ date: d.date, lines: part })
      used += tall
    }
  }
  if (page.length) pages.push(page)
  return pages
}
