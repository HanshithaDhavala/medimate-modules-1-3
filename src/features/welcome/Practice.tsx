import { useRef, useState } from 'react'
import { ArrowLeft, Check, CheckCircle, CircleHelp, ExternalLink, FileText, ShieldAlert, Stethoscope } from 'lucide-react'
import { messages } from '../../i18n'
import medicine from '../../data/sample.json'
import { checkedDate, matchesSample } from '../../lib/sample'
import type { Language } from '../../lib/preferences'

export type Stage = 'check' | 'paused' | 'matched'
type Props = {
  lang: Language
  stage: Stage
  go: (stage: Stage | null) => void
  stopReading: () => void
}

export function Practice({ lang, stage, go, stopReading }: Props) {
  const t = messages[lang]
  const info = medicine[lang]
  const [name, setName] = useState(medicine.generic)
  const [invalid, setInvalid] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const matched = stage === 'matched'
  const badge = (
    <p className="progress-label" data-say>
      {matched ? <CheckCircle /> : <FileText />}{t.practice}
    </p>
  )

  if (matched) return (
    <div className="result">
      {badge}
      <h1 id="page-title" tabIndex={-1} data-say>{t.matched}</h1>
      <p className="lead" data-say>{t.practiceInfo}</p>
      <div className="result-grid">
        <dl className="details" data-say>
          {(['ingredient', 'use', 'food', 'effects'] as const).map(key =>
            <div key={key}><dt>{t[key]}</dt><dd>{info[key]}</dd></div>,
          )}
        </dl>
        <div>
          <div className="warning" data-say>
            <h2 className="flex items-center gap-2"><ShieldAlert />{t.warning}</h2>
            <p>{info.warning}</p>
            <p>{t.priority}</p>
          </div>
          <div className="source" data-say>
            <a href={medicine.source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2">
              {t.source}<ExternalLink size={19} />
            </a>
            <p>{t.checked} · {checkedDate(lang)}</p>
          </div>
        </div>
      </div>
      <div className="result-actions">
        <button type="button" className="primary" data-say onClick={() => go(null)}>{t.end}<Check /></button>
        <button type="button" className="back" data-say onClick={() => go('check')}><ArrowLeft />{t.edit}</button>
      </div>
    </div>
  )

  return (
    <div className="exercise">
      {badge}
      <h1 id="page-title" tabIndex={-1} data-say>{stage === 'paused' ? t.paused : t.check}</h1>
      <p className="lead" data-say>{stage === 'paused' ? t.pauseText : t.practiceInfo}</p>
      <div className="exercise-grid">
        <section className="paper" data-say>
          <h2><Stethoscope />{t.sample}</h2>
          <p>{t.printed}</p>
          <strong lang="en-IN">{medicine.generic}</strong>
          {lang !== 'en' && <p>{info.ingredient}</p>}
          <p>{t.adult}</p>
        </section>
        {stage === 'check'
          ? <form noValidate onSubmit={event => {
              event.preventDefault()
              stopReading()
              if (matchesSample(name, lang)) { go('matched'); return }
              setInvalid(true)
              field.current?.focus()
            }}>
              <p data-say>{t.compareNames}</p>
              <label htmlFor="to-review" data-say>{t.detected}</label>
              <input id="to-review" type="text" ref={field} value={name} required data-say
                autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={60}
                aria-describedby={invalid ? 'invalid-name' : undefined} aria-invalid={invalid}
                onChange={event => {
                  stopReading()
                  setName(event.target.value)
                  setInvalid(false)
                }} />
              {invalid && <p role="alert" id="invalid-name" data-say>{t.mismatch}</p>}
              <div className="actions">
                <button className="primary" data-say type="submit"><Check />{t.confirm}</button>
                <button className="secondary" data-say type="button" onClick={() => go('paused')}>
                  <CircleHelp />{t.unsure}
                </button>
              </div>
            </form>
          : <div className="actions">
              <p data-say>{t.priority}</p>
              <button className="primary" data-say type="button" onClick={() => go('check')}>{t.retry}</button>
            </div>}
      </div>
      <button type="button" className="back" data-say onClick={() => go(null)}>
        <ArrowLeft />{t.leave}
      </button>
    </div>
  )
}
