import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { defaults, languages, loadPreferences, parsePreferences, rates, savePreferences } from '../src/lib/preferences'
import { findVoice } from '../src/lib/speech'
import { checkedDate, matchesSample } from '../src/lib/sample'
import { messages } from '../src/i18n'
import sample from '../src/data/sample.json'

describe('local preferences', () => {
  it('starts in English with a legible text size', async () => {
    expect(await loadPreferences()).toEqual(defaults)
    expect(defaults.size).toBeGreaterThanOrEqual(18)
  })
  it('ignores invalid values and extraneous keys in storage', () => {
    expect(parsePreferences({ language: 'x', size: 8, speed: Infinity, theme: 'x', completed: 'yes', data: 'x' })).toEqual(defaults)
    expect(parsePreferences(null)).toEqual(defaults)
  })
  it('retains only preferences and guide completion on reload', async () => {
    const prefs = { language: 'te', size: 28, theme: 'contrast', speed: 0.8, completed: true } as const
    const withExtra = { ...prefs, input: 'never persist' }
    await savePreferences(withExtra)
    expect(await loadPreferences()).toEqual(prefs)
  })
})

describe('read aloud', () => {
  const us = { lang: 'en-US', localService: true }
  const india = { lang: 'en_IN', localService: true }
  const hindi = { lang: 'hi-IN', localService: true }
  it('prefers an Indian voice in the requested language', () => {
    expect(findVoice([us, india, hindi], 'en')).toBe(india)
    expect(findVoice([us, india, hindi], 'hi')).toBe(hindi)
    expect(findVoice([us], 'en')).toBe(us)
  })
  it('does not fall back to other languages or send text to remote services', () => {
    expect(findVoice([us, hindi, {lang:'te-IN', localService:false}], 'te')).toBeUndefined()
    expect(findVoice([], 'en')).toBeUndefined()
  })
})

describe('sample safety', () => {
  it('checks only the exact printed name ignoring case and surrounding spaces', () => {
    expect(matchesSample('  PARACETAMOL  ')).toBe(true)
    for (const value of ['', 'para', 'paracetamo1', 'paracetámol', 'paracetamol +', 'paracetamol 500 mg', '<img>']) {
      expect(matchesSample(value)).toBe(false)
    }
  })
  it('keeps a traceable source and no dose', () => {
    expect(new URL(sample.source).hostname).toBe('www.nhs.uk')
    expect(new Date(sample.lastChecked).toISOString().slice(0, 10)).toBe(sample.lastChecked)
    expect(JSON.stringify(sample)).not.toMatch(/\b\d+\s*(?:mg|ml|g)\b/i)
  })
  it('also accepts the exact local spelling printed on the current sample', () => {
    expect(matchesSample('పారాసిటమాల్', 'te')).toBe(true)
    expect(matchesSample('पैरासिटामोल', 'hi')).toBe(true)
    expect(matchesSample('పారాసిటమాల్', 'hi')).toBe(false)
    expect(matchesSample('पैरा', 'hi')).toBe(false)
  })
  it.each(languages)('has three steps, five speeds and complete text for %s', language => {
    const copy = messages[language]
    expect(copy.step).toHaveLength(3)
    expect(copy.speeds).toHaveLength(rates.length)
    for (const [key, value] of Object.entries(copy)) {
      if (!['before', 'after'].includes(key)) expect(value).toBeTruthy()
    }
    expect(Object.keys(sample[language])).toEqual(['ingredient', 'use', 'food', 'effects', 'warning'])
    expect(checkedDate(language)).toContain('2026')
  })
})
