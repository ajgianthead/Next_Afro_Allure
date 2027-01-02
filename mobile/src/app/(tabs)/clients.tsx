import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { ClientRow, matches, SearchBox } from '@/components/clients'
import { Button, Card, Grow, IconButton, Line, Muted, Problem, Row, Screen, T, Title, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import type { Client } from '@/lib/types'

const PAGE = 60

export default function Clients() {
  const list = useLoad<Client[]>('/clients')
  const [search, setSearch] = useState('')
  const [count, setCount] = useState(PAGE)
  const found = (list.data ?? []).filter(c => matches(c, search))
  return (
    <Screen tab refreshing={list.refreshing} onRefresh={list.refresh}>
      <Row><Grow><Title size={29}>Clients</Title></Grow><IconButton icon="plus" label="Add client" onPress={() => router.push('/client/new')} /></Row>
      {!list.data ? <Waiting error={list.error} retry={list.refresh} /> : list.data.length === 0 ? (
        <Card><T size={15.5} w={600}>No clients yet</T><Muted style={{ marginTop: 4, marginBottom: 14 }}>People are added here when they book, or you can add them yourself.</Muted><Button label="Add a client" icon="plus" kind="line" onPress={() => router.push('/client/new')} /></Card>
      ) : (
        <>
          <Problem message={list.error?.message} />
          <SearchBox value={search} onChange={v => { setSearch(v); setCount(PAGE) }} />
          <Muted live>{search.trim() ? `${found.length} found` : `${list.data.length} ${list.data.length === 1 ? 'client' : 'clients'}`}</Muted>
          {found.length > 0 && <Card style={{ paddingVertical: 2 }}>{found.slice(0, count).map((c, i) => <View key={c.id}>{i > 0 && <Line inset={57} />}<Pressable onPress={() => router.push(`/client/${c.id}`)} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}><ClientRow c={c} /></Pressable></View>)}</Card>}
          {found.length > count && <Button label="Show more" kind="line" onPress={() => setCount(n => n + PAGE)} />}
        </>
      )}
    </Screen>
  )
}
