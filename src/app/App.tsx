import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CircleAlert, ShieldCheck, Trash2, X } from 'lucide-react'
import { Header, Picker, ReadingSettings, type Setting } from '../components/Controls'
import { Welcome, type Step } from '../features/welcome/Welcome'
import { Practice, type Stage } from '../features/welcome/Practice'
import { Home, Navigation, Shortcuts, tabs, type Tab, type Screen } from '../features/home/Home'
import { Entries, Editor, type EditorState } from '../features/home/Entries'
import { Photo } from '../features/home/Photo'
import { messages } from '../i18n'
import { dash, type Labels } from '../i18n/home'
import { applyPreferences, savePreferences, type Preferences } from '../lib/preferences'
import { useReader } from '../lib/speech'
import { clearPlan, loadPlan, localDay, updatePlan, type Entry, type Mutation } from '../lib/plan'

function currentTab(): Tab {
  return tabs.find(tab => tab === window.location.hash.slice(1)) ?? 'home'
}

export function App({ initial, storageAvailable }: { initial: Preferences; storageAvailable: boolean }) {
  const [prefs, setPrefs] = useState(initial)
  const [canStore, setCanStore] = useState(storageAvailable)
  const [step, setStep] = useState<Step>(1)
  const [tab, setTab] = useState<Tab>(currentTab)
  const [guide, setGuide] = useState(false)
  const [demo, setDemo] = useState<Stage | null>(null)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [picker, setPicker] = useState<Setting | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<Exclude<keyof Labels,'greeting'>|null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<keyof Labels|null>(null)
  const [now, setNow] = useState(()=>new Date())
  const [selected, setSelected] = useState<string|null>(null)
  const page = useRef<HTMLElement>(null)

  const mounted = useRef(false)
  const lang = prefs.language
  const t = messages[lang]
  const ui = dash[lang]
  const reader = useReader(prefs)
  const reading = reader.status === 'reading'
  const speechError = reader.status === 'speechError' || reader.status === 'unavailable' ? reader.status : null
  const today = localDay(now)
  const day = selected ?? today
  const welcome = guide || !!demo

  const refresh = useCallback(async()=>{
    try {
      setEntries(await loadPlan())
      setError(null)
      setReady(true)
    } catch { setError('storage'); setReady(false) }
  }, [])
  useEffect(()=>{
    const tick=()=>setNow(new Date())
    const resume=()=>{tick();void refresh()}
    resume()
    window.addEventListener('focus',resume)
    const timer=window.setInterval(tick,15000)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',resume)}
  },[refresh])
  useEffect(()=>{
    if(!notice) return
    const timer=window.setTimeout(()=>setNotice(null),4000)
    return ()=>clearTimeout(timer)
  },[notice])

  const switchTab = useCallback((next:Tab)=>{
    reader.stop()
    setGuide(false)
    setDemo(null)
    setEditor(null)
    setSelected(null)
    setTab(next)
    setNotice(null)
    setError(old=>old==='storage'?old:null)
    window.scrollTo(0,0)
  },[reader.stop])
  useEffect(()=>{
    const change=()=>switchTab(currentTab())
    window.addEventListener('hashchange',change)
    return ()=>window.removeEventListener('hashchange',change)
  },[switchTab])

  function go(next:Screen) {
    reader.stop()
    if(next==='guide') {setStep(1);setGuide(true);return}
    if(next==='practice') {setDemo('check');return}
    if(currentTab()!==next) window.location.hash=next
    switchTab(next)
  }
  function change(updates: Partial<Preferences>) {
    reader.stop()
    const next = { ...prefs, ...updates }
    setPrefs(next)
    applyPreferences(next)
    if (canStore) void savePreferences(next).catch(() => setCanStore(false))
  }
  const controls = {
    prefs, change,
    open: (name: Setting) => { reader.stop(); setPicker(name) },
  }

  function edit(next:EditorState|null) {
    setEditor(next)
    reader.stop()
    setNotice(null)
    if(ready) setError(null)
  }
  function add() { edit({kind:'create', date:today}) }
  async function commit(op:Mutation|'clear') {
    if(busy || !ready)return false
    reader.stop()
    setBusy(true)
    try {
      const list = op==='clear' ? await clearPlan(entries) : await updatePlan(op)
      setEntries(list)
      if(editor?.kind==='create' && (tab==='scan'||tab==='home')) {
        const next=op!=='clear' && op.after?.date!==today?'schedule':'home'
        if(tab!==next) {
          window.history.replaceState(null,'','#'+next)
          switchTab(next)
        }
      }
      if(op!=='clear' && op.after && editor) setSelected(op.after.date===today?null:op.after.date)
      setNotice(op==='clear'||!op.after?'removed':editor?'saved':'updated')
      setEditor(null)
      setError(null)
      return true
    } catch(e) {
      const issue=e instanceof Error?e.message:''
      await refresh()
      if(issue==='stale') setEditor(null)
      setError(issue==='duplicate'||issue==='stale'?issue:'storage')
      window.scrollTo(0,0)
      return false
    } finally {setBusy(false)}
  }

  useLayoutEffect(() => {
    const title = page.current?.querySelector('h1')
    document.title = (title?.innerText.replace(/\s+/g, ' ') ?? 'MediMate') + ' · MediMate'
    if(mounted.current) {
      reader.stop()
      title?.focus({ preventScroll: true })
      window.scrollTo(0,0)
    }
    mounted.current=true
  }, [demo, step, guide, tab, editor, lang, ready, reader.stop])

  function toggleReading() {
    if (reading) { reader.stop(); return }
    if (!page.current) return
    const content = [...page.current.querySelectorAll<HTMLElement>('[data-say]')]
      .filter(el=>el.getClientRects().length)
      .map(el => el instanceof HTMLInputElement ? el.value : el.innerText)
    if (error) content.unshift(ui[error])
    reader.read([...content, t.disclaimer]
      .map(text => text.trim().replace(/([^.!?।])$/u, '$1.'))
      .join(' '))
  }

  function renderScreen() {
    if(demo) return <Practice lang={lang} stage={demo} go={setDemo} stopReading={reader.stop} />
    if(guide) return <>
      <Welcome {...controls} step={step} go={next=>{
        if(next==='done') { change({completed:true}); go('home') }
        else setStep(next)
      }} sample={()=>setDemo('check')} />
      <button className="text-action leave-guide" type="button" data-say onClick={()=>go('home')}>{ui.guideExit}</button>
    </>
    if(editor) return <Editor info={editor} lang={lang} entries={entries} submit={commit} close={()=>edit(null)}
      busy={busy||!ready} stop={reader.stop}/>
    switch(tab) {
      case 'home': return <Home lang={lang} go={go} entries={entries} now={now} add={add} ready={ready}/>
      case 'scan': return <Photo lang={lang} ready={ready} busy={busy} entries={entries} day={today}
        save={commit} stop={reader.stop} finish={()=>go('home')} practice={()=>go('practice')}/>
      case 'medicines':
      case 'schedule':
        return ready ? <Entries lang={lang} entries={entries} now={now} day={day} setDay={v=>setSelected(v===today?null:v)}
          listing={tab==='medicines'} edit={edit} commit={commit} busy={busy}/>
          : <h1 id="page-title" tabIndex={-1}>{error?ui[tab]:ui.wait}</h1>
      case 'more': return <div className="day-panels more-page">
        <section className="panel">
          <h1 id="page-title" data-say tabIndex={-1}>{ui.settings}</h1>
          <div data-say><ReadingSettings {...controls}/></div>
        </section>
        <div className="more-side">
          <Shortcuts lang={lang} go={go} helpOnly/>
          <section className="panel">
            <p data-say>{ui.savedLocally}</p>
            <p className="hint" data-say>{ui.noAlarm}</p>
            {ready && entries.length>0 && <button type="button" className="text-action destructive" data-say
              onClick={()=>edit({kind:'clear',date:today})}><Trash2/>{ui.clear}</button>}
          </section>
        </div>
      </div>
    }
  }

  return (
    <div className={'app-shell '+(welcome?'':'dashboard')}>
      <Header {...controls} reading={reading} toggleReading={toggleReading} />
      <div className="status-region" aria-live="polite" aria-atomic="true">
        {!canStore && <div className="notice"><CircleAlert /><p>{t.storageError}</p></div>}
        {speechError && <div className="notice">
          <CircleAlert /><p>{t[speechError]}</p>
          <button type="button" className="dismiss" aria-label={t.close} onClick={reader.stop}><X /></button>
        </div>}
        {error && <div className="notice"><CircleAlert/><p>{ui[error]}</p>
          <button type="button" className="text-action" onClick={refresh}>{ui.retry}</button></div>}
        {notice && <span role="status" className="sr-only">{ui[notice]}</span>}
        <span className="sr-only">{t.size} {prefs.size}px</span>
      </div>
      <div className={welcome?'stage':'workspace'}>
        <main ref={page} aria-labelledby="page-title" className={welcome?'welcome-card':'content'} key={demo??(guide?step:tab)}>
          {renderScreen()}
        </main>
        <footer className="safety-note flex items-center justify-center">
          <ShieldCheck size={23} /><span>{t.disclaimer}</span>
        </footer>
      </div>
      {!welcome && !editor && <Navigation lang={lang} go={go} tab={tab}/>}
      {picker && <Picker prefs={prefs} change={change} field={picker} close={() => setPicker(null)} />}
    </div>
  )
}
