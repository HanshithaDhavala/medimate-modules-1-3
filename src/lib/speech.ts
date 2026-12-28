import { useCallback, useEffect, useRef, useState } from 'react'
import type { Language, Preferences } from './preferences'

export function findVoice<T extends Pick<SpeechSynthesisVoice, 'lang' | 'localService'>>(
  voices: T[], language: Language,
) {
  const tag = (v: T) => v.lang.toLowerCase().replaceAll('_', '-')
  const matches = voices.filter(v => v.localService && tag(v).split('-')[0] === language)
  return matches.find(v => tag(v) === language + '-in') ?? matches[0]
}

type ReadingState = 'idle' | 'reading' | 'unavailable' | 'speechError'

export function useReader(prefs: Preferences) {
  const [status, setStatus] = useState<ReadingState>('idle')
  const cancel = useRef<(() => void) | null>(null)
  const stop = useCallback(() => {
    cancel.current?.()
    cancel.current = null
    setStatus('idle')
  }, [])

  useEffect(() => {
    const leave = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', leave)
    return () => {
      document.removeEventListener('visibilitychange', leave)
      cancel.current?.()
    }
  }, [stop])

  function read(content: string) {
    stop()
    const speech = window.speechSynthesis
    if (!speech || !window.SpeechSynthesisUtterance) {
      setStatus('unavailable')
      return
    }
    let active = true
    let timeout: number | undefined
    const removeListener = () => {
      speech.removeEventListener('voiceschanged', onVoices)
      window.clearTimeout(timeout)
    }
    cancel.current = () => {
      active = false
      removeListener()
      speech.cancel()
    }
    const finish = (result: ReadingState) => {
      if (!active) return
      active = false
      removeListener()
      cancel.current = null
      setStatus(result)
    }
    function onVoices() {
      if (!active) return
      try {
        const voice = findVoice(speech.getVoices(), prefs.language)
        if (!voice) return
        removeListener()
        // Prefer a sentence break so the voice pauses at natural boundaries.
        const words = content.replace(/\s+/g, ' ').trim().split(' ')
        const parts: string[] = []
        for (const word of words) {
          const last = parts.length - 1
          if (last < 0 || parts[last].length + word.length >= 175 ||
            (parts[last].length > 80 && /[.!?।]$/u.test(parts[last]))) parts.push(word)
          else parts[last] += ' ' + word
        }
        const nextPart = () => {
          if (!active) return
          const part = parts.shift()
          if (!part) { finish('idle'); return }
          try {
            window.clearTimeout(timeout)
            const utterance = new SpeechSynthesisUtterance(part)
            utterance.lang = voice.lang
            utterance.voice = voice
            utterance.rate = prefs.speed
            utterance.onend = nextPart
            utterance.onerror = () => finish('speechError')
            utterance.onstart = () => window.clearTimeout(timeout)
            timeout = window.setTimeout(() => {
              finish('speechError')
              speech.cancel()
            }, 8000)
            speech.speak(utterance)
          } catch { finish('speechError') }
        }
        nextPart()
      } catch { finish('speechError') }
    }
    setStatus('reading')
    speech.addEventListener('voiceschanged', onVoices)
    timeout = window.setTimeout(() => finish('unavailable'), 1400)
    onVoices()
  }

  return { status, stop, read }
}
