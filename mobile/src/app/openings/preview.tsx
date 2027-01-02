import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { useRef, useState } from 'react'
import { PixelRatio, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { OpeningsPicture } from '@/components/OpeningsPicture'
import { Button, Card, goBack, Muted, Problem, Screen, T, Waiting } from '@/components/ui'
import { useLoad } from '@/lib/data'
import { nowIn } from '@/lib/format'
import { SHAPES, splitPages, type Shape } from '@/lib/openings'
import { useAccount } from '@/lib/session'
import type { Openings } from '@/lib/types'

export default function OpeningsPreview() {
  const { business } = useAccount()
  const q = useLocalSearchParams<{ range: string; times: string; shape: Shape; services?: string }>()
  const shape: Shape = q.shape in SHAPES ? q.shape : 'story'
  const { data, error, refreshing, refresh } = useLoad<Openings>(`/openings?range=${q.range}&times=${q.times}&services=${q.services ?? ''}`)
  const width = Math.min(useWindowDimensions().width - 32, 400)
  const pictures = useRef<(ViewInstance | null)[]>([])
  // Waits for the logo, so a picture is never shared without it. One that won't load is left out.
  const [logo, setLogo] = useState<'loading' | 'ready' | 'gone'>('loading')
  const [sharing, setSharing] = useState<number | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  if (!data) return <Screen title="Preview"><Waiting error={error} retry={refresh} /></Screen>

  const pages = splitPages(data.days, shape)
  const title = q.range === 'week' ? 'This week’s openings' : q.range === 'month' ? `${nowIn(business.timezone).toFormat('LLLL')} openings` : 'My next openings'
  const ready = !data.look.logoUrl || logo !== 'loading'

  const share = async (i: number) => {
    const view = pictures.current[i]
    if (!view || sharing !== null) return
    setSharing(i); setProblem(null)
    try {
      const d = PixelRatio.get()
      const file = await captureRef(view, { result: 'tmpfile', format: 'png', width: 1080 / d, height: SHAPES[shape].out / d })
      await Sharing.shareAsync(file, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your openings' })
    } catch { setProblem('That picture couldn’t be shared. Please try again.') }
    setSharing(null)
  }
  const copy = async () => { await Clipboard.setStringAsync(data.caption); setSaid('Caption copied') }

  if (!pages.length) {
    return (
      <Screen title="Preview" refreshing={refreshing} onRefresh={refresh}>
        <Card><T w={600} size={15.5}>No open times to share</T><Muted style={{ marginTop: 4, marginBottom: 14 }}>Everything in these dates is booked or outside your hours. Try other dates or services.</Muted><Button label="Change it" kind="line" onPress={goBack} /></Card>
      </Screen>
    )
  }
  const one = pages.length === 1
  return (
    <Screen title="Preview" refreshing={refreshing} onRefresh={refresh} footer={(
      <><Button label={said ?? 'Copy caption'} icon={said ? 'check' : 'copy'} kind="line" onPress={copy} style={{ flex: 1 }} />
        {one && <Button label="Share" icon="share" kind="coral" disabled={!ready} busy={sharing === 0} onPress={() => share(0)} style={{ flex: 1 }} />}</>
    )}>
      <Problem message={problem ?? error?.message} />
      {!one && <Muted size={14.5}>{`Your times fill ${pages.length} pictures. Share each one.${pages.length > 3 && q.times === 'every' ? ' “Open windows” needs fewer.' : ''}`}</Muted>}
      {pages.map((rows, i) => (
        <View key={i} style={{ gap: 10 }}>
          <View style={{ borderRadius: 14, overflow: 'hidden', alignSelf: 'center' }}>
            <OpeningsPicture ref={v => { pictures.current[i] = v }} rows={rows} shape={shape} width={width} title={title} name={business.name} data={data} logo={logo !== 'gone'} onLogo={ok => setLogo(ok ? 'ready' : 'gone')} />
          </View>
          {!one && <Button label={`Share picture ${i + 1}`} icon="share" kind="coral" disabled={!ready} busy={sharing === i} onPress={() => share(i)} />}
        </View>
      ))}
      <Muted style={{ textAlign: 'center' }}>Tap Share to post it, send it or save it to your photos.</Muted>
    </Screen>
  )
}
