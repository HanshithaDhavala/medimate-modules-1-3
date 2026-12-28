import { useState } from 'react'
import { CalendarDays, CalendarClock, Sun, Sunrise, Sunset, MoonStar, Pill, ScanLine, BookOpen, FileText, Plus, House, Ellipsis, ChevronDown, CalendarCheck } from 'lucide-react'
import type { Language } from '../../lib/preferences'
import { dash } from '../../i18n/home'
import { formatDay, formatTime, part, periods, type Entry, type Period, summarize } from '../../lib/plan'

export const tabs = ['home','scan','medicines','schedule','more'] as const
export type Tab = typeof tabs[number]
export type Screen = Tab | 'guide' | 'practice'
export const icons = { home:House, scan: ScanLine, medicines: Pill, schedule: CalendarDays, more: Ellipsis,
  guide: BookOpen, practice:FileText, morning: Sunrise, afternoon:Sun, evening: Sunset, night:MoonStar }
export type Common = {
  lang: Language
  go: (next: Screen) => void
}

export function Navigation({ lang, tab, go }: Common & { tab: Tab }) {
  const t = dash[lang]
  return (
    <nav className="bottom-bar" aria-label={t.nav}>
      <div className="nav-items">
        {tabs.map(key => {
          const Icon = icons[key]
          return <button type="button" key={key} aria-current={tab === key ? 'page' : undefined}
            onClick={() => go(key)}>
            <Icon size={27} strokeWidth={tab === key ? 2.4 : 2} />
            {key === 'medicines'
              ? <><span className="long-label">{t.medicines}</span><span className="mobile-label">{t.shortMeds}</span></>
              : <span>{t[key]}</span>}
          </button>
        })}
      </div>
    </nav>
  )
}

export function Shortcuts({lang, go, helpOnly=false}: Common & {helpOnly?:boolean}) {
  const t = dash[lang]
  const items = [
    { key: 'scan', title: t.scanTitle },
    { key: 'medicines', title: t.medicines },
    { key: 'practice', title: t.practice },
    { key: 'guide', title: t.guide },
  ] as const
  return <section className="panel shortcuts">
    <h2 data-say>{helpOnly ? t.tools : t.actions}</h2>
    <div className="shortcut-grid">
      {items.slice(helpOnly ? 2 : 0).map(({ key, title }) => {
        const Icon = icons[key]
        return <button key={key} className={'shortcut sc-'+key} type="button" data-say onClick={() => go(key)}>
          <Icon size={34} strokeWidth={1.9}/><span>{title}</span>
        </button>
      })}
    </div>
  </section>
}

export function PeriodIcon({period}:{period:Period}) {
  const Icon = icons[period]
  return <span className={'period-icon '+period}><Icon size={25}/></span>
}

export function Home({lang,go,entries,now,add,ready}: Common & {
  entries: Entry[]; now: Date; add:()=>void; ready:boolean
}) {
  const [expanded,setExpanded] = useState<Period|null>(null)
  const t = dash[lang]
  const {today, day, planned, taken, upcoming, past} = summarize(entries, now)
  const ranges = {morning:['05:00','12:00'],afternoon:['12:00','17:00'],evening:['17:00','21:00'],night:['21:00','05:00']}
  const hour = now.getHours()
  const greeting = t.greeting[hour < 5 ? 0 : hour < 12 ? 1 : hour < 17 ? 2 : 3]
  const status = !today.length ? t.none : !planned.length ? t.recorded :
    past.length ? t.unmarked + ' · '+past.length :
    upcoming ? t.next+' · '+formatTime(upcoming.time, lang)+' · '+upcoming.name : ''
  return (
    <div className="home-grid">
      <section className="greeting">
        <div className="greeting-copy">
          <p className="date-line" data-say><CalendarDays size={22} />{formatDay(day,lang)}</p>
          <h1 id="page-title" tabIndex={-1} data-say>{greeting}!</h1>
          {ready && <p className="summary" data-say>{status}</p>}
          {today.length > 0 && <div className="progress-line" data-say>
            <progress max={today.length} value={taken} aria-label={t.progress} />
            <span>{t.progress} · {taken}/{today.length}</span>
          </div>}
          <button type="button" className="primary" disabled={!ready} data-say onClick={planned.length ? () => go('schedule') : add}>
            {planned.length ? <><CalendarCheck/>{t.review}</> : <><Plus/>{t.add}</>}
          </button>
        </div>
        <img src="/today.webp" width="1858" height="846" alt="" fetchPriority="high" />
      </section>
      <div className="day-panels">
        <section className="panel overview">
          <div className="section-head">
            <h2 data-say>{t.daily}</h2>
            <button className="text-action" onClick={()=>go('schedule')} type="button">{t.view}</button>
          </div>
          {periods.map(period => {
            const slot = today.filter(item => part(item.time) === period)
            const first = slot.find(e=>e.state==='planned') ?? slot[0]
            const open = expanded === period
            return <div className="slot" key={period}>
              <button type="button" className="slot-button" data-say aria-expanded={open}
                aria-controls={period} onClick={()=>setExpanded(open ? null : period)}>
                <PeriodIcon period={period} />
                <span>{t[period]}</span>
                <span className="slot-sub">{first ?
                  formatTime(first.time,lang)+(slot.length>1 ? '  +'+(slot.length-1):'') :
                  ranges[period].map(tm=>formatTime(tm,lang).replace(':00','')).join(' – ')}</span>
                <ChevronDown className="disclosure" size={22}/>
              </button>
              <div id={period} hidden={!open} className="slot-expanded">
                {slot.map(e=><p key={e.id} data-say>{formatTime(e.time,lang)} · {e.name} · {past.includes(e)?t.missed:t[e.state]}</p>)}
                <button type="button" className="text-action" disabled={!ready} data-say
                  onClick={slot.length ? ()=>go('schedule') : add}>
                  {slot.length ? <><CalendarClock/>{t.review}</> : <><Plus/>{t.add}</>}
                </button>
              </div>
            </div>
          })}
        </section>
        <Shortcuts lang={lang} go={go} />
      </div>
      {entries.length>0 && <p className="text-center" data-say>{t.noAlarm}</p>}
    </div>
  )
}
