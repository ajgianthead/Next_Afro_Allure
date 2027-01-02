// AfroAllure's colours and type, from the approved app screens.

export const C = {
  ink: '#0F0E0E', coral: '#FC6161', gold: '#C9974A', goldText: '#80571B', cream: '#FAF7F2', sand: '#E8E2D6',
  warm: '#665E59', green: '#15703A', red: '#B3261E', purple: '#8A78B8', white: '#FFFFFF', tint: '#FBEFE0', track: '#EFE9DF',
} as const

export const FONT = {
  400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold', serif: 'Fraunces_600SemiBold',
} as const

/** Colours appointments take turns with, so neighbours are easy to tell apart. */
export const TONES = [
  { bar: C.coral, fill: '#FFE3E0' }, { bar: C.gold, fill: '#F8EAD2' }, { bar: C.purple, fill: '#E9E3F3' },
] as const
