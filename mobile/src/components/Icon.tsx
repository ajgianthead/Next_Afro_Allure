import { SvgXml } from 'react-native-svg'

// The line icons from the approved screens, drawn on a 24 by 24 grid.
const PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
  phone: '<path d="M5 3h4l1.500 5-2.500 1.500a12 12 0 0 0 6.500 6.500L16 13.500l5 1.500v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  msg: '<path d="M4 5h16v11H9l-5 4z"/>',
  card: '<rect x="2.500" y="5" width="19" height="14" rx="3"/><path d="M2.500 10h19"/>',
  share: '<path d="M12 15V3.500M7.500 7.500 12 3l4.500 4.500M5 12v8h14v-8"/>',
  scissors: '<circle cx="6" cy="6" r="2.800"/><circle cx="6" cy="18" r="2.800"/><path d="M8.300 7.800 20 18M8.300 16.200 20 6"/>',
  dollar: '<path d="M12 2.500v19M16.500 7c-.6-1.600-2.200-2.300-4.500-2.300-2.700 0-4.500 1.200-4.500 3.400 0 4.800 9.500 2.400 9.500 7.300 0 2.400-2 3.900-5 3.900-2.700 0-4.500-1.100-5-3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  move: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>',
  refund: '<path d="M4 9h11a5 5 0 0 1 0 10H8M8 5 4 9l4 4"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.800v.2"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 6 8-6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="m3.500 17 5-4.500 4 3.500 3-2.500 5 4"/>',
  coffee: '<path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM16 10.500h2a2.500 2.500 0 0 1 0 5h-2M8 3v2.500M12 3v2.500"/>',
  copy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 5.500v-2h-12v12h2"/>',
  cloud: '<path d="M3 3l18 18M8 7.500A6 6 0 0 1 17.500 11 4 4 0 0 1 20 17M15 18.500H7a4 4 0 0 1-1-7.800"/>',
  lock: '<rect x="4.500" y="10.500" width="15" height="10" rx="3"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.500 7 2.500 7h-17S6 15 6 9M10 20a2.200 2.200 0 0 0 4 0"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>',
  face: '<path d="M3.500 8V6A2.500 2.500 0 0 1 6 3.500h2M16 3.500h2A2.500 2.500 0 0 1 20.500 6v2M20.500 16v2a2.500 2.500 0 0 1-2.500 2.500h-2M8 20.500H6A2.500 2.500 0 0 1 3.500 18v-2M8.500 9v1.500M15.500 9v1.500M12 9v4h-1M8.500 15.500c2 1.700 5 1.700 7 0"/>',
} as const

export type IconName = keyof typeof PATHS

/** Decoration only: whatever holds it carries the words. */
export function Icon({ name, size = 22, color = '#0F0E0E', width = 1.8 }: { name: IconName; size?: number; color?: string; width?: number }) {
  const xml = `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`
  return <SvgXml xml={xml} width={size} height={size} />
}
