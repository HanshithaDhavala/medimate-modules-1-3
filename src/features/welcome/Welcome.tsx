import { ArrowLeft, ArrowRight, Check, CircleCheck, ClipboardCheck, FileText, HeartHandshake, LockKeyhole, RotateCcw } from 'lucide-react'
import { ReadingSettings, type ControlsProps } from '../../components/Controls'
import { messages } from '../../i18n'

export type Step = 1 | 2 | 3 | 'done'

type WelcomeProps = ControlsProps & {
  step: Step
  go: (step: Step) => void
  sample: () => void
}

function WelcomeArt() {
  return (
    <div className="welcome-art" aria-hidden="true">
      <img src="/welcome.webp" width="1402" height="1122" alt="" fetchPriority="high" />
    </div>
  )
}

export function Welcome({ step, go, sample, ...controls }: WelcomeProps) {
  const t = messages[controls.prefs.language]
  const progress = step === 'done'
    ? <p className="progress-label" data-say><CircleCheck />{t.done}</p>
    : <p className="progress-label" data-say>
        <span className="markers flex items-center" aria-hidden="true">
          {[1, 2, 3].map(number => <i key={number} className={number <= step ? 'reached' : ''} />)}
        </span>
        {t.step[step - 1]}
      </p>
  const tryButton = (
    <button type="button" data-say className={step === 1 ? 'secondary' : 'primary'} onClick={sample}>
      <FileText /><span>{t.trySample}</span>
    </button>
  )

  if (step === 1 || step === 'done') return (
    <div className="hero">
      {progress}
      {step === 1
        ? <h1 id="page-title" tabIndex={-1} data-say className="hello">
            {t.before && <span>{t.before} </span>}
            <span className="name" lang="en-IN">MediMate<svg viewBox="0 0 46 44" fill="none" aria-hidden="true">
              <path d="m6 20 6-15m9 22 14-12m-8 24 14-2" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/>
            </svg></span>
            {t.after && <span> {t.after}</span>}
          </h1>
        : <h1 id="page-title" tabIndex={-1} data-say className="hello">{t.ready}</h1>}
      <p className="lead" data-say>{step === 1 ? t.intro : t.doneText}</p>
      <WelcomeArt />
      <div className="actions">
        {step === 1
          ? <><button type="button" className="primary" data-say onClick={() => go(2)}>{t.start}<ArrowRight /></button>
              {tryButton}</>
          : <>{tryButton}
              <button type="button" className="secondary" data-say onClick={() => go(1)}><RotateCcw />{t.replay}</button></>}
      </div>
    </div>
  )

  return (
    <div className="guide">
      <div className="intro">
        {progress}
        <h1 id="page-title" tabIndex={-1} data-say>{step === 2 ? t.choose : t.safety}</h1>
        <p className="lead" data-say>{step === 2 ? t.chooseText : t.priority}</p>
      </div>
      <div className="side-content" data-say>
        {step === 2 ? <ReadingSettings {...controls} /> : (
          <ul className="tips">
            <li><span><ClipboardCheck /></span>{t.compare}</li>
            <li><span><HeartHandshake /></span>{t.uncertain}</li>
            <li><span><LockKeyhole /></span>{t.privacy}</li>
          </ul>
        )}
      </div>
      <div className="actions">
        <button type="button" className="primary" data-say onClick={() => go(step === 2 ? 3 : 'done')}>
          {step === 2 ? <>{t.next}<ArrowRight /></> : <>{t.finish}<Check /></>}
        </button>
        <button type="button" className="back" data-say onClick={() => go(step === 2 ? 1 : 2)}>
          <ArrowLeft />{t.back}
        </button>
      </div>
    </div>
  )
}
