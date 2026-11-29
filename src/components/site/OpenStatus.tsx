'use client'
import { useSyncExternalStore } from 'react'
import { getStatus, nowIn } from '@/lib/hours'
import { siteDict, tpl } from '@/lib/i18n/site'
import type { DayHours, Lang } from '@/lib/schema'

/* "Open now, until 21:00". Depends on the visitor's current time, so it renders only in the browser
   (the page itself is static), and refreshes every 30 seconds. */

const subscribe = (onTick: () => void) => {
  const id = setInterval(onTick, 30_000)
  return () => clearInterval(id)
}

function statusLine(lang: Lang, hours: DayHours[]): string {
  const t = siteDict[lang]
  const now = nowIn()
  const s = getStatus(hours, now)
  if (s.open) return `open|${tpl(t.status.openUntil, { time: s.until })}`
  if (s.opensAt === null) return `closed|${t.status.closed}`
  if (s.inDays === 0) return `closed|${tpl(t.status.opensToday, { time: s.opensAt })}`
  if (s.inDays === 1) return `closed|${tpl(t.status.opensTomorrow, { time: s.opensAt })}`
  return `closed|${tpl(t.status.opensOn, { day: t.daysOn[(now.day + s.inDays) % 7], time: s.opensAt })}`
}

// React compares snapshots between renders, so the value only changes once per 30-second bucket.
let cached: { key: string; value: string } | null = null
function snapshot(lang: Lang, hours: DayHours[]) {
  const key = `${lang}|${Math.floor(Date.now() / 30_000)}|${JSON.stringify(hours)}`
  if (cached?.key !== key) cached = { key, value: statusLine(lang, hours) }
  return cached.value
}

export function OpenStatus({ lang, hours }: { lang: Lang; hours: DayHours[] }) {
  const line = useSyncExternalStore(subscribe, () => snapshot(lang, hours), () => '')
  const [state, text] = line.split('|')
  return (
    <p className={`status${state === 'closed' ? ' closed' : ''}`} hidden={!line}>
      <i />
      {text}
    </p>
  )
}
