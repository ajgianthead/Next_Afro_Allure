import { TextInput, View } from 'react-native'
import { fullName, initials } from '@/lib/format'
import { C, FONT } from '@/lib/theme'
import type { Client } from '@/lib/types'
import { Icon } from './Icon'
import { Avatar, Grow, Muted, Row, T } from './ui'

/** Finds by any part of the name or email, or by phone digits. */
export function matches(c: Client, search: string) {
  const q = search.trim().toLowerCase(), digits = q.replace(/\D/g, '')
  if (!q) return true
  if (`${fullName(c)} ${c.email ?? ''}`.toLowerCase().includes(q)) return true
  return digits.length >= 3 && !/[a-z@]/.test(q) && (c.phone ?? '').replace(/\D/g, '').includes(digits)
}

export const SearchBox = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <View>
    <View style={{ position: 'absolute', left: 16, top: 15, zIndex: 1 }} pointerEvents="none"><Icon name="search" size={21} color={C.warm} /></View>
    <TextInput value={value} onChangeText={onChange} accessibilityLabel="Search clients" placeholder="Name, phone or email" placeholderTextColor="#857D76" autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" returnKeyType="search" maxFontSizeMultiplier={1.4}
      style={{ height: 52, borderRadius: 10, borderWidth: 1, borderColor: C.sand, backgroundColor: C.white, paddingLeft: 48, paddingRight: 14, fontFamily: FONT[400], fontSize: 16, color: C.ink }} />
  </View>
)

export const ClientRow = ({ c }: { c: Client }) => (
  <Row gap={13} style={{ minHeight: 68 }}><Avatar text={initials(c)} seed={c.id} /><Grow><T size={16} w={600} lines={1}>{fullName(c)}</T><Muted size={13.5} lines={1}>{c.phone || c.email || 'No contact details'}</Muted></Grow><Icon name="right" size={18} color={C.warm} /></Row>
)
