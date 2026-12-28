import { openDB, type DBSchema } from 'idb'
import type { Language } from './preferences'

export type Entry = {
  id: string
  name: string
  date: string
  time: string
  state: 'planned' | 'taken' | 'skipped'
}
export type Draft = Pick<Entry, 'name' | 'date' | 'time'>
export const periods = ['morning', 'afternoon', 'evening', 'night'] as const
export type Period = typeof periods[number]

function pair(n: number) { return String(n).padStart(2, '0') }
export function localDay(d: Date) {
  return [d.getFullYear(), pair(d.getMonth() + 1), pair(d.getDate())].join('-')
}
export function formatDay(day: string, lang: Language) {
  return new Intl.DateTimeFormat(lang + '-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(day + 'T12:00'))
}
export function formatTime(time: string, lang: Language) {
  return new Intl.DateTimeFormat(lang + '-IN', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(new Date('2000-01-01T' + time)).toUpperCase()
}
export function part(time: string): Period {
  if (time < '05:00' || time >= '21:00') return 'night'
  if (time < '12:00') return 'morning'
  if (time < '17:00') return 'afternoon'
  return 'evening'
}
export function validDay(day: string) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && localDay(new Date(day + 'T12:00')) === day
}
export function validate(draft: Draft, entries: Entry[], editing?: string) {
  const name = draft.name.trim().normalize()
  if (!/[\p{L}\p{N}]/u.test(name) || name.length > 90 || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)) return 'invalidName'
  if (!validDay(draft.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) return 'invalidDate'
  const key = (s: string) => s.normalize().toLowerCase().replace(/\s+/g, '')
  if (entries.some(item => item.id !== editing && key(item.name) === key(name) &&
    item.date === draft.date && item.time === draft.time)) return 'duplicate'
  return null
}
export function summarize(entries: Entry[], now: Date) {
  const day = localDay(now)
  const clock = pair(now.getHours()) + ':' + pair(now.getMinutes())
  const today = entries.filter(item => item.date === day).sort((a,b) => a.time.localeCompare(b.time))
  const planned = today.filter(item => item.state === 'planned')
  const taken = today.filter(item => item.state === 'taken').length
  const past = planned.filter(item => item.time < clock)
  const upcoming = planned.find(item => item.time >= clock)
  return { today, planned, taken, past, upcoming, day }
}

interface LocalPlan extends DBSchema {
  doses: {key: string; value: Entry}
}
let db: ReturnType<typeof openDB<LocalPlan>> | null = null
function connect() {
  return db ??= openDB<LocalPlan>('medimate-plan', 1, {
    upgrade(d) { d.createObjectStore('doses', {keyPath:'id'}) },
    terminated() { db = null },
    blocking() { void db?.then(active => active.close()); db = null },
  })
}
function validateRows(values: Entry[]) {
  if (values.some(e => !e || typeof e.name !== 'string' || typeof e.date !== 'string' ||
    typeof e.time !== 'string' || typeof e.id !== 'string' || validate(e, []) ||
    !['taken','planned','skipped'].includes(e.state))) throw new Error('invalid')
  return values.sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time))
}
export async function loadPlan(): Promise<Entry[]> {
  return validateRows(await (await connect()).getAll('doses'))
}
export type Mutation = { before?: Entry; after?: Entry }
export async function clearPlan(existing: Entry[]) {
  const tx = (await connect()).transaction('doses','readwrite')
  const rows = validateRows(await tx.store.getAll())
  if (JSON.stringify(rows) !== JSON.stringify(existing)) throw new Error('stale')
  await tx.store.clear()
  await tx.done
  return []
}
export async function updatePlan({before, after}: Mutation) {
  const store = await connect()
  const tx = store.transaction('doses','readwrite')
  const rows = validateRows(await tx.store.getAll())
  const existing = rows.find(row => row.id === (before ?? after)?.id)
  if (JSON.stringify(existing) !== JSON.stringify(before)) throw new Error('stale')
  if (after) {
    const error = validate(after, rows, before?.id)
    if (error) throw new Error(error)
    await tx.store.put(after)
  } else if (before) await tx.store.delete(before.id)
  await tx.done
  return loadPlan()
}
