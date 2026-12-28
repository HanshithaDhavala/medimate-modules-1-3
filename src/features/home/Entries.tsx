import { useLayoutEffect, useRef, useState } from 'react'
import { Check, CheckCircle, CircleMinus, ClipboardList, Pencil, Plus, Trash2, Undo2, Info } from 'lucide-react'
import { dash, type Labels } from '../../i18n/home'
import type { Language } from '../../lib/preferences'
import { formatDay,formatTime,localDay,part,validate,type Entry,type Draft, type Mutation } from '../../lib/plan'
import { PeriodIcon } from './Home'
import { scanText } from '../../i18n/scan'
import { Picture } from '../scan/Picture'

export type EditorState = {
  kind: 'create' | 'edit' | 'delete' | 'clear'
  entry?: Entry
  scan?: {text:string; image:HTMLCanvasElement}
  date: string
}
type ListProps = {
  lang: Language
  entries: Entry[]
  now: Date
  day: string
  setDay: (date:string)=>void
  listing: boolean
  edit: (editor: EditorState)=>void
  commit: (op: Mutation | 'clear')=>void
  busy: boolean
}
export function Entries({lang,entries,now,day,setDay,listing,edit,commit,busy}:ListProps) {
  const t = dash[lang]
  const today = localDay(now)
  const list = listing ? entries : entries.filter(e=>e.date===day)
  const current = now.getHours()*60 + now.getMinutes()
  const showAdd = listing || day >= today
  const add = () => edit({kind:'create', date:listing?today:day})
  return <section className="panel entries">
    <div className="section-head">
      <h1 tabIndex={-1} id="page-title" data-say>{listing?t.medicines:t.schedule}</h1>
      {showAdd && <button type="button" className="primary" onClick={add} data-say><Plus/>{t.add}</button>}
    </div>
    {listing ? <p className="manual-text" data-say>{t.manual}</p> :
      <div className="day-picker">
        <label htmlFor="day" data-say>{t.selectDate}</label>
        <input id="day" type="date" value={day} min="1900-01-01" max="9999-12-31"
          onChange={e=>{if(e.target.value && e.target.validity.valid) setDay(e.target.value)}} />
        <button type="button" className="soft-button" onClick={()=>setDay(today)}>{t.today}</button>
      </div>}
    {!listing && <h2 data-say>{formatDay(day,lang)}</h2>}
    {list.length === 0 && <div className="empty-state"><ClipboardList size={46} /><p data-say>{listing?t.noList:t.empty}</p></div>}
    {list.map(item=>{
      const [h,m] = item.time.split(':').map(Number)
      const past = item.date < today || (item.date === today && h*60+m<current)
      const missed = past && item.state === 'planned'
      return <article className="entry" key={item.id}>
        <div className="entry-top" data-say>
          <PeriodIcon period={part(item.time)}/>
          <div className="entry-name">
            <h3>{item.name}</h3>
            <p>{listing ? formatDay(item.date,lang)+' · ':''}{formatTime(item.time,lang)}</p>
          </div>
          <span className={'entry-state '+(missed?'late':item.state)}>{missed?t.missed:t[item.state]}</span>
        </div>
        {missed && !listing && <p className="hint urgent" data-say>{t.noAdvice}</p>}
        <div className="tools-row">
          {!listing && item.date<=today && (item.state==='planned' ?
            <>
              <button type="button" className="soft-button" data-say disabled={busy}
                onClick={()=>commit({before:item,after:{...item,state:'taken'}})}><CheckCircle/>{t.taken}</button>
              <button type="button" className="soft-button" data-say disabled={busy}
                onClick={()=>commit({before:item,after:{...item,state:'skipped'}})}><CircleMinus/>{t.skipped}</button>
            </> :
            <button type="button" className="soft-button" data-say disabled={busy}
              onClick={()=>commit({before:item,after:{...item,state:'planned'}})}><Undo2/>{t.undo}</button>)}
          {item.state==='planned' && <button type="button" data-say className="text-action" disabled={busy}
            onClick={()=>edit({kind:'edit',entry:item,date:item.date})}><Pencil size={21}/>{t.edit}</button>}
          <button type="button" className="text-action destructive" disabled={busy} data-say
            onClick={()=>edit({kind:'delete',entry:item,date:item.date})}><Trash2 size={21}/>{t.remove}</button>
        </div>
      </article>
    })}
    {list.length>0 && <p className="hint" data-say><Info/>{listing?t.unknown:t.limit}</p>}
    <p className="hint" data-say>{t.noAlarm}</p>
  </section>
}

export function Editor({info,lang,entries,submit,close,busy,stop}:{
  info:EditorState
  lang:Language
  entries:Entry[]
  submit:ListProps['commit']
  close:()=>void
  busy:boolean
  stop:()=>void
}) {
  const t = dash[lang]
  const {entry,kind,scan} = info
  const text=scanText[lang]
  const [verified,setVerified]=useState(false)
  const [needsCheck,warn]=useState(false)
  const [check,setCheck] = useState(false)
  const titleRef=useRef<HTMLHeadingElement>(null)
  useLayoutEffect(()=>{
    stop()
    titleRef.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
  },[check,stop])
  const [draft,setDraft]=useState<Draft>({name:entry?.name??scan?.text??'',time:entry?.time??'',date:info.date})
  const [issue,setIssue]=useState<keyof Labels|null>(null)
  const removing = kind==='delete' || kind==='clear'
  const title = removing ? kind==='clear' ? t.clearAsk : t.removeTitle : check ? t.check : entry?t.edit:t.add
  function setField(patch:Partial<Draft>) {
    stop()
    setIssue(null)
    if(patch.name!==undefined){setVerified(false);warn(false)}
    setDraft({...draft,...patch})
  }
  function review() {
    const today=localDay(new Date())
    const issue = validate(draft,entries,entry?.id) ??
      (draft.date < today && draft.date!==entry?.date ? 'wrongDay':null)
    if(issue) {setIssue(issue);return}
    if(scan&&!verified){warn(true);return}
    if(!check) {
      setCheck(true)
      return
    }
    submit({before:entry,after:{...draft, name:draft.name.trim(), id:entry?.id??crypto.randomUUID(),state:'planned'}})
  }
  return <section className="panel editor">
    <h1 id="page-title" data-say tabIndex={-1} ref={titleRef}>{title}</h1>
    {scan && <>
      <p data-say>{text.compare}</p>
      <Picture image={scan.image} s={text}/>
    </>}
    {removing && kind==='delete' && <p data-say>{t.removeBody}</p>}
    {check || removing
      ? <div className="review-area">
          {kind!=='clear' && <div className="entry-confirm" data-say><h2>{draft.name}</h2>
            <p>{formatDay(draft.date,lang)} · {formatTime(draft.time,lang)}</p></div>}
          {check && <><p className="hint urgent" data-say><Info/>{t.unknown}</p><p data-say>{t.limit}</p><p data-say>{t.noAlarm}</p></>}
          {issue && <p className="issue" data-say role="alert">{t[issue]}</p>}
          <div className="tools-row">
            <button type="button" className={'primary'+(removing?' delete-button':'')} disabled={busy} data-say
              onClick={()=>removing ? submit(kind==='clear'?'clear':{before:entry}) : review()}>
              {removing?<Trash2/>:<Check/>}{busy?t.busy:removing?t.remove:t.confirm}
            </button>
            <button className="text-action" disabled={busy} type="button" data-say
              onClick={()=>{if(removing) close(); else {setCheck(false);setIssue(null)}}}>{removing?t.cancel:t.back}</button>
          </div>
        </div>
      : <form noValidate onSubmit={event=>{event.preventDefault(); review()}}>
          <p data-say>{t.once}</p>
          <label htmlFor="medicine-name" data-say>{t.name}</label>
          <input data-say type="text" id="medicine-name" autoComplete="off" spellCheck={false} required
            maxLength={90} value={draft.name} onChange={e=>setField({name:e.target.value})}/>
          {scan && <label className="scan-verify" data-say>
            <input type="checkbox" checked={verified} onChange={e=>{setVerified(e.target.checked);warn(false)}}/>{text.approved}
          </label>}
          {needsCheck && <p className="issue" role="alert" data-say>{text.needCheck}</p>}
          <div className="date-fields">
            <div><label htmlFor="medicine-date" data-say>{t.date}</label>
              <input data-say type="date" required id="medicine-date" max="9999-12-31" value={draft.date}
                onChange={e=>setField({date:e.target.value})}/></div>
            <div><label htmlFor="medicine-time" data-say>{t.time}</label>
              <input data-say type="time" required id="medicine-time" value={draft.time}
                onChange={e=>setField({time:e.target.value})}/></div>
          </div>
          {issue && <p className="issue" data-say role="alert">{t[issue]}</p>}
          <div className="tools-row">
            <button type="submit" className="primary" data-say>{t.save}</button>
            <button type="button" className="text-action" data-say onClick={close}>{t.cancel}</button>
          </div>
        </form>}
  </section>
}
