import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export const languages = ['en', 'te', 'hi'] as const
export const themes = ['light', 'dark', 'contrast'] as const
export const sizes = [18, 20, 22, 24, 28, 32] as const
export const rates = [0.65, 0.8, 1, 1.2, 1.4] as const
export type Language = (typeof languages)[number]
export type Theme = (typeof themes)[number]
export type Preferences = {
  language: Language
  theme: Theme
  size: (typeof sizes)[number]
  speed: (typeof rates)[number]
  completed: boolean
}
export const defaults: Preferences = {
  language: 'en', theme: 'light', size: 20, speed: 1, completed: false,
}
function known<T>(choices: readonly T[], value: unknown, fallback: T): T {
  return choices.find(option => option === value) ?? fallback
}

export function parsePreferences(value: unknown): Preferences {
  const input = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  return {
    language: known(languages, input.language, defaults.language),
    theme: known(themes, input.theme, defaults.theme),
    size: known(sizes, input.size, defaults.size),
    speed: known(rates, input.speed, defaults.speed),
    completed: input.completed === true,
  }
}

interface Store extends DBSchema {
  preferences: { key: 'device'; value: Preferences }
}
let database: Promise<IDBPDatabase<Store>> | undefined

function connect() {
  database ??= openDB<Store>('medimate', 1, {
    upgrade(db) { db.createObjectStore('preferences') },
    blocking() { void database?.then(db => db.close()); database = undefined },
    terminated() { database = undefined },
  })
  return database
}

export async function loadPreferences(): Promise<Preferences> {
  const db = await connect()
  return parsePreferences(await db.get('preferences', 'device'))
}

export async function savePreferences(settings: Preferences) {
  const db = await connect()
  await db.put('preferences', parsePreferences(settings), 'device')
}

export function applyPreferences(prefs: Preferences) {
  const root = document.documentElement
  root.lang = prefs.language + '-IN'
  root.dataset.theme = prefs.theme
  root.dataset.size = String(prefs.size)
}
