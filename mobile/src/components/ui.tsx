// The building blocks every screen uses, matching the approved designs.

import { router } from 'expo-router'
import { useEffect, type ReactNode, type Ref } from 'react'
import { AccessibilityInfo, ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { ApiError } from '@/lib/api'
import { C, FONT } from '@/lib/theme'
import { Icon, type IconName } from './Icon'

type Weight = 400 | 500 | 600 | 700
type TProps = { children: ReactNode; size?: number; w?: Weight; color?: string; style?: StyleProp<TextStyle>; lines?: number; live?: boolean }

/** All text. Grows with the phone's text size, up to where layouts still hold. */
export const T = ({ children, size = 15, w = 400, color = C.ink, style, lines, live }: TProps) => (
  <Text maxFontSizeMultiplier={1.5} numberOfLines={lines} accessibilityLiveRegion={live ? 'polite' : undefined} style={[{ fontFamily: FONT[w], fontSize: size, lineHeight: Math.round(size * 1.35), color }, style]}>{children}</Text>
)
export const Muted = ({ size = 14, ...p }: TProps) => <T size={size} color={C.warm} {...p} />
export const Title = ({ children, size = 28, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) => (
  <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[{ fontFamily: FONT.serif, fontSize: size, lineHeight: Math.round(size * 1.18), letterSpacing: -0.3, color: C.ink }, style]}>{children}</Text>
)
export const Sub = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[{ fontFamily: FONT[600], fontSize: 16, lineHeight: 22, color: C.ink }, style]}>{children}</Text>
)
/** Money and times: digits line up. */
export const Num = ({ children, size = 16, style, color = C.ink }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle>; color?: string }) => (
  <Text maxFontSizeMultiplier={1.4} style={[{ fontFamily: FONT[700], fontSize: size, lineHeight: Math.round(size * 1.25), letterSpacing: -0.3, fontVariant: ['tabular-nums'], color }, style]}>{children}</Text>
)

export const Row = ({ children, gap = 10, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
export const Grow = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flex: 1, minWidth: 0 }, style]}>{children}</View>
export const Line = ({ inset = 0 }: { inset?: number }) => <View style={{ height: 1, backgroundColor: C.sand, marginLeft: inset }} />
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>
export const Tan = ({ children }: { children: ReactNode }) => <View style={s.tan}>{children}</View>

type Kind = 'ink' | 'coral' | 'line' | 'ghost' | 'red' | 'glass' | 'bare'
const KIND: Record<Kind, { bg: string; fg: string; border?: string }> = {
  ink: { bg: C.ink, fg: C.white }, coral: { bg: C.coral, fg: C.ink }, line: { bg: C.white, fg: C.ink, border: C.sand },
  ghost: { bg: 'transparent', fg: C.ink }, red: { bg: C.white, fg: C.red, border: '#E0B4AE' }, glass: { bg: 'rgba(255,255,255,0.5)', fg: C.ink, border: 'rgba(128,87,27,0.28)' },
  /** For dark screens. */
  bare: { bg: 'transparent', fg: C.white },
}

export function Button({ label, onPress, kind = 'ink', icon, busy, disabled, style, hint }: { label: string; onPress: () => void; kind?: Kind; icon?: IconName; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string }) {
  const k = KIND[kind], off = disabled || busy
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [s.button, { backgroundColor: k.bg, borderColor: k.border ?? 'transparent', opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {busy ? <ActivityIndicator color={k.fg} /> : <>{icon && <Icon name={icon} size={19} color={k.fg} />}<T size={15.5} w={600} color={k.fg} lines={1}>{label}</T></>}
    </Pressable>
  )
}

export const IconButton = ({ icon, label, onPress, glass }: { icon: IconName; label: string; onPress: () => void; glass?: boolean }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [s.iconButton, glass && { backgroundColor: KIND.glass.bg, borderColor: KIND.glass.border, width: 48, height: 48 }, pressed && { opacity: 0.6 }]}>
    <Icon name={icon} size={21} />
  </Pressable>
)

/** A small text button, for the corner of a card. */
export const LinkButton = ({ label, onPress, icon }: { label: string; onPress: () => void; icon?: IconName }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 24, paddingLeft: 8 }, pressed && { opacity: 0.5 }]}>
    {icon && <Icon name={icon} size={15} color={C.warm} />}<T size={14} w={600} color={C.warm}>{label}</T>
  </Pressable>
)

const PILL = { gold: ['#F6E8D2', C.goldText], green: ['#DDF0E3', C.green], ink: [C.ink, C.white], grey: ['#EFEAE2', C.warm], coral: ['#FFE1DF', '#9C2424'] } as const
export const Pill = ({ label, tone = 'gold' }: { label: string; tone?: keyof typeof PILL }) => (
  <View style={{ alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: PILL[tone][0] }}><T size={12.5} w={600} color={PILL[tone][1]}>{label}</T></View>
)

export const Chip = ({ label, on, onPress, disabled, style }: { label: string; on?: boolean; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) => (
  <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on, disabled: !!disabled }}
    style={({ pressed }) => [s.chip, { backgroundColor: on ? C.ink : C.white, borderColor: on ? C.ink : C.sand, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }, style]}>
    <T size={14} w={600} color={on ? C.white : C.ink}>{label}</T>
  </Pressable>
)

export const Avatar = ({ text, seed = '', size = 44 }: { text: string; seed?: string; size?: number }) => {
  const tones = ['#F3DEC0', '#E4DDF0', '#FFE1DF', '#DCD3EC']
  const n = [...seed].reduce((t, c) => t + c.charCodeAt(0), 0)
  return <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tones[n % tones.length], alignItems: 'center', justifyContent: 'center' }}><T size={size * 0.34} w={600}>{text}</T></View>
}

export const IconTile = ({ icon, bg = C.tint, color = C.goldText }: { icon: IconName; bg?: string; color?: string }) => (
  <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={19} color={color} /></View>
)

/** A card with an icon and a name at the top. */
export const Section = ({ icon, title, action, children }: { icon: IconName; title: string; action?: ReactNode; children: ReactNode }) => (
  <Card><Row gap={8} style={{ minHeight: 24, marginBottom: 8 }}><Icon name={icon} size={18} color={C.goldText} /><Sub style={{ flex: 1, fontSize: 15.5 }}>{title}</Sub>{action}</Row>{children}</Card>
)

export const Pair = ({ label, value, big }: { label: string; value: string; big?: boolean }) => (
  <Row gap={12} style={{ justifyContent: 'space-between', paddingVertical: 7 }}><T color={C.warm} style={{ flexShrink: 1 }}>{label}</T>{big ? <Num size={20}>{value}</Num> : <T w={600} style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>}</Row>
)

/** A row that opens something. */
export const Item = ({ icon, label, sub, onPress, right }: { icon: IconName; label: string; sub?: string; onPress: () => void; right?: IconName }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[label, sub].filter(Boolean).join(', ')} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 }, pressed && { opacity: 0.6 }]}>
    <IconTile icon={icon} /><Grow><T size={15.5} w={600}>{label}</T>{!!sub && <Muted size={13.5}>{sub}</Muted>}</Grow><Icon name={right ?? 'right'} size={18} color={C.warm} />
  </Pressable>
)

export function Field({ label, style, ...p }: TextInputProps & { label: string; ref?: Ref<TextInputInstance> }) {
  return (
    <View style={{ gap: 7 }}>
      <T size={14} w={600}>{label}</T>
      <TextInput accessibilityLabel={label} maxFontSizeMultiplier={1.4} placeholderTextColor="#857D76" {...p}
        style={[s.input, p.multiline && { height: 96, paddingTop: 13, textAlignVertical: 'top' }, style]} />
    </View>
  )
}

export const Toggle = ({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) => (
  <Row style={{ minHeight: 48, paddingVertical: sub ? 9 : 0 }}><Grow><T size={15.5} w={600}>{label}</T>{!!sub && <Muted size={13.5}>{sub}</Muted>}</Grow>
    <Switch value={on} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: C.ink, false: '#CFC6B8' }} thumbColor={C.white} ios_backgroundColor="#CFC6B8" />
  </Row>
)

export const Segments = <V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void }) => (
  <View style={{ flexDirection: 'row', backgroundColor: C.track, borderRadius: 10, padding: 3 }}>
    {options.map(o => (
      <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: o.value === value }}
        style={{ flex: 1, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: o.value === value ? C.white : 'transparent' }}><T size={14} w={600}>{o.label}</T></Pressable>
    ))}
  </View>
)

/** A problem, in plain words. Read aloud when it appears. */
export function Problem({ message }: { message: string | null | undefined }) {
  useEffect(() => { if (message) AccessibilityInfo.announceForAccessibility(message) }, [message])
  return message ? <View style={s.problem}><T size={14.5} color="#8A1F18">{message}</T></View> : null
}

export const Spinner = () => <View style={{ paddingVertical: 48, alignItems: 'center' }}><ActivityIndicator color={C.ink} accessibilityLabel="Loading" /></View>

/** What a screen shows until its information arrives. */
export const Waiting = ({ error, retry }: { error: ApiError | null; retry: () => void }) => (error
  ? <Card><T w={600} size={15.5}>That didn’t load</T><Muted style={{ marginTop: 4, marginBottom: 14 }}>{error.message}</Muted><Button label="Try again" kind="line" onPress={retry} /></Card>
  : <Spinner />)

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'))

/** A full screen with a back button, and buttons held at the bottom. */
export function Screen({ title, right, children, footer, refreshing, onRefresh, tab }: { title?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode; refreshing?: boolean; onRefresh?: () => void; tab?: boolean }) {
  const inset = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Keeps scrolled content from showing behind the clock and battery. */}
      <View style={{ height: inset.top, backgroundColor: C.cream }} />
      {!tab && (
        <Row gap={2} style={{ paddingHorizontal: 16, minHeight: 52 }}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back" hitSlop={6} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, minWidth: 34, marginLeft: -6 }, pressed && { opacity: 0.5 }]}><Icon name="left" />{!title && <T size={15.5} w={500}>Back</T>}</Pressable>
          <Text accessibilityRole={title ? 'header' : undefined} numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ flex: 1, fontFamily: FONT[700], fontSize: 21, letterSpacing: -0.4, color: C.ink }}>{title}</Text>{right}
        </Row>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ padding: 16, paddingTop: tab ? 14 : 4, gap: 12, paddingBottom: footer || tab ? 24 : inset.bottom + 24 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.ink} /> : undefined}>{children}</ScrollView>
      {footer && <View style={[s.footer, { paddingBottom: Math.max(inset.bottom, 14) }]}>{footer}</View>}
    </KeyboardAvoidingView>
  )
}

/** Slides up from the bottom, over the screen. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const inset = useSafeAreaInsets()
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,14,14,0.55)' }]} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View accessibilityViewIsModal style={[s.sheet, { maxHeight: '88%' }]}>
          <View style={{ width: 40, height: 5, borderRadius: 9, backgroundColor: '#CFC6B8', alignSelf: 'center' }} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingTop: 12, paddingBottom: Math.max(inset.bottom, 16) + 8 }}><Title size={24}>{title}</Title>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const s = StyleSheet.create({
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.sand, borderRadius: 12, padding: 14 },
  tan: { borderRadius: 14, padding: 16, backgroundColor: '#F0D9B4', backgroundImage: 'linear-gradient(135deg, #F8EAD2 0%, #E6C79B 100%)' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1 },
  iconButton: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.sand, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { height: 48, borderWidth: 1, borderColor: C.sand, borderRadius: 10, backgroundColor: C.white, paddingHorizontal: 14, fontFamily: FONT[500], fontSize: 16, color: C.ink },
  problem: { borderRadius: 10, backgroundColor: '#FFF1EF', borderWidth: 1, borderColor: '#F3B9B5', padding: 12 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 14, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.sand },
  sheet: { backgroundColor: C.cream, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10 },
})
