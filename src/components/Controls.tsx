import { useEffect, useRef, type ReactNode } from 'react'
import {
  Check, ChevronDown, ChevronRight, Contrast, Gauge, Globe2, Moon, Square, Sun, Volume2, X,
} from 'lucide-react'
import { languageNames, messages } from '../i18n'
import { languages, themes, sizes, rates, type Preferences } from '../lib/preferences'

export type Setting = 'language' | 'theme' | 'speed'
export type ControlsProps = {
  prefs: Preferences
  change: (patch: Partial<Preferences>) => void
  open: (name: Setting) => void
}
const symbols = { light: Sun, dark: Moon, contrast: Contrast }

function SizeButtons({ prefs, change }: Pick<ControlsProps, 'prefs' | 'change'>) {
  const t = messages[prefs.language]
  const index = sizes.indexOf(prefs.size)
  return (
    <div className="size-control group-control" role="group" aria-label={t.size}>
      <button type="button" title={t.smaller} aria-label={'A− ' + t.smaller}
        disabled={index === 0} onClick={() => change({ size: sizes[index - 1] })}>
        <span aria-hidden="true">A−</span>
      </button>
      <button type="button" title={t.larger} aria-label={'A+ ' + t.larger}
        disabled={index === sizes.length - 1} onClick={() => change({ size: sizes[index + 1] })}>
        <span aria-hidden="true">A+</span>
      </button>
    </div>
  )
}

export function Header({ prefs, open, change, toggleReading, reading }: ControlsProps & {
  toggleReading: () => void
  reading: boolean
}) {
  const t = messages[prefs.language]
  const Symbol = symbols[prefs.theme]
  return (
    <header className="site-header">
      <div className="topbar flex items-center justify-between">
        <div className="brand inline-flex items-center" lang="en-IN">
          <img src="/mark.svg" width="52" height="52" alt="" />
          <span>Medi<span>Mate</span></span>
        </div>
        <div className="tools flex items-center">
          <button type="button" className="language-control tool" aria-haspopup="dialog"
            aria-label={t.language + ', ' + languageNames[prefs.language]} onClick={() => open('language')}>
            <Globe2 /><span>{languageNames[prefs.language]}</span><ChevronDown size={19} />
          </button>
          <SizeButtons prefs={prefs} change={change} />
          <button type="button" className="theme-control tool" title={t.theme} aria-haspopup="dialog"
            aria-label={t.theme + ', ' + t[prefs.theme]} onClick={() => open('theme')}>
            <Symbol size={25} />
          </button>
          <div className="speak-control group-control">
            <button type="button" onClick={toggleReading} aria-pressed={reading}>
              {reading ? <Square fill="currentColor" size={20} /> : <Volume2 />}
              <span>{reading ? t.stop : t.read}</span>
            </button>
            <button type="button" onClick={() => open('speed')} title={t.speed}
              aria-label={t.speed + ', ' + t.speeds[rates.indexOf(prefs.speed)]}
              aria-haspopup="dialog"><ChevronDown size={19} /></button>
          </div>
        </div>
      </div>
    </header>
  )
}

export function ReadingSettings({ prefs, change, open }: ControlsProps) {
  const t = messages[prefs.language]
  const Symbol = symbols[prefs.theme]
  const row = (setting: Setting, icon: ReactNode, value: string) => (
    <button type="button" onClick={() => open(setting)} aria-haspopup="dialog" className="setting-row">
      <span>{icon}{t[setting]}</span><strong>{value}<ChevronRight size={20} /></strong>
    </button>
  )
  return (
    <div className="choices">
      {row('language', <Globe2 />, languageNames[prefs.language])}
      <div className="setting-row">
        <span>{t.size} · {prefs.size}px</span>
        <SizeButtons prefs={prefs} change={change} />
      </div>
      {row('theme', <Symbol />, t[prefs.theme])}
      {row('speed', <Gauge />, t.speeds[rates.indexOf(prefs.speed)])}
    </div>
  )
}

export function Picker({ prefs, change, field, close }: Omit<ControlsProps, 'open'> & {
  field: Setting
  close: () => void
}) {
  const t = messages[prefs.language]
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    const trigger = document.activeElement
    el.showModal()
    el.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    return () => {
      el.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [])

  const option = (value: string | number, label: ReactNode, action: () => void) => (
    <button className="option" type="button" key={value} aria-pressed={prefs[field] === value}
      onClick={() => { action(); close() }}>
      <span className="flex items-center gap-3">{label}</span>
      {prefs[field] === value && <Check />}
    </button>
  )

  return (
    <dialog ref={dialog} aria-labelledby="picker-title" onCancel={close}
      onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="picker">
        <div className="flex items-center justify-between gap-3">
          <h2 id="picker-title">{t[field]}</h2>
          <button type="button" className="dismiss" aria-label={t.close} onClick={close}><X /></button>
        </div>
        <div className="mt-4 grid gap-2">
          {field === 'language' && languages.map(language =>
            option(language, <span lang={language + '-IN'}>{languageNames[language]}</span>, () => change({language})))}
          {field === 'theme' && themes.map(theme => {
            const Icon = symbols[theme]
            return option(theme, <><Icon />{t[theme]}</>, () => change({ theme }))
          })}
          {field === 'speed' && rates.map((speed, i) =>
            option(speed, <>{t.speeds[i]} · {speed}×</>, () => change({ speed })))}
        </div>
      </div>
    </dialog>
  )
}
