import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ChangeEvent} from 'react'
import {AlertCircle,Camera,CheckCircle2,Check,Crop as CropIcon,ImagePlus,Lightbulb,Pencil,RotateCcw,RotateCw,ScanLine,ShieldCheck,ScanText} from 'lucide-react'
import {Editor} from './Entries'
import {dash} from '../../i18n/home'
import {languageNames} from '../../i18n'
import {scanText} from '../../i18n/scan'
import {languages,type Language} from '../../lib/preferences'
import type {Entry,Mutation} from '../../lib/plan'
import {CameraView,Crop,Picture} from '../scan/Picture'
import {assess,canvas,cut,fit,turn} from '../scan/quality'
import {knownName,type Result} from '../scan/recognition'
import {recognize} from '../scan/engine'
import sample from '../../data/sample.json'

type Props={
  lang: Language
  entries: Entry[]
  day:string
  ready:boolean
  busy:boolean
  save:(op:Mutation|'clear')=>Promise<boolean>
  stop:()=>void
  finish:()=>void
  practice:()=>void
}
type Screen='start'|'camera'|'photo'|'crop'|'busy'|'review'|'entry'|'saved'
type Issue='invalid'|'noCamera'|'failed'

export function Photo({lang,entries,day,ready,busy,save,stop,finish,practice}:Props) {
  const s=scanText[lang]
  const t=dash[lang]
  const picker=useRef<HTMLInputElement>(null)
  const useDevice=useRef<HTMLInputElement>(null)
  const title=useRef<HTMLHeadingElement>(null)
  const request=useRef<AbortController|null>(null)
  const [screen,show]=useState<Screen>('start')
  const [image,setImage]=useState<HTMLCanvasElement|null>(null)
  const original=useRef<HTMLCanvasElement|null>(null)
  const [issue,setIssue]=useState<Issue|null>(null)
  const [language,setLanguage]=useState<Language>(lang)
  const [progress,setProgress]=useState(0)
  const [result,setResult]=useState<Result|null>(null)
  const [draft,setDraft]=useState('')
  const [saved,setSaved]=useState<string[]>([])
  const [demo,setDemo]=useState(false)
  const [loading,setLoading]=useState(false)
  const task=useRef(0)
  const quality=useMemo(()=>image?assess(image):null,[image])
  const review=screen==='review'
  const inCamera=screen==='camera'
  const checking=screen==='photo'
  const step=screen==='start'||inCamera?0:review||screen==='saved'?2:1
  const canRead=quality==='ready'
  const hasCamera=!!navigator.mediaDevices?.getUserMedia
  const sampleMatches=result?.lines.some(knownName)===true
  useEffect(()=>()=>{request.current?.abort();task.current++},[])
  useLayoutEffect(()=>{
    stop()
    title.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
  },[screen,stop])

  function reset(next:Screen='start'){
    task.current++
    request.current?.abort()
    request.current=null
    original.current=null
    setImage(null);setResult(null);setDemo(false);setLoading(false)
    setIssue(null);setSaved([]);setDraft('');setProgress(0);show(next)
  }
  function accept(pic:HTMLCanvasElement,example=false){
    original.current=pic
    setImage(pic);setDemo(example);setIssue(null);setLoading(false);setResult(null)
    setSaved([]);setLanguage(example?'en':lang);show('photo')
  }
  async function select(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file)return
    const id=++task.current
    setIssue(null);setLoading(true);stop()
    let url=''
    try{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>15*1024*1024)
        throw Error('Unsupported file')
      url=URL.createObjectURL(file)
      const photo=new Image()
      photo.src=url
      await photo.decode()
      if(photo.naturalWidth*photo.naturalHeight>48000000)throw Error('Large image')
      if(id===task.current)accept(fit(photo,photo.naturalWidth,photo.naturalHeight))
    }catch{
      if(id===task.current){setIssue('invalid');setLoading(false)}
    }finally{if(url)URL.revokeObjectURL(url)}
  }
  function camera(){
    if(hasCamera)reset('camera')
    else useDevice.current?.click()
  }
  function example(){
    const picture=canvas(1250,300)
    const g=picture.getContext('2d')!
    g.fillStyle='#fff';g.fillRect(0,0,1250,300)
    g.textAlign='center';g.font='bold 112px Arial';g.fillStyle='#102f45'
    g.fillText(sample.generic,625,182)
    accept(picture,true)
  }
  async function scan(){
    if(!image||!canRead||request.current)return
    const run=new AbortController()
    request.current=run
    setProgress(0);setIssue(null);show('busy')
    try{
      const response=await recognize(image,language,run.signal,n=>setProgress(prev=>Math.max(prev,n)))
      if(!run.signal.aborted){setResult(response);show('review')}
    }catch{
      if(!run.signal.aborted){setIssue('failed');show('photo')}
    }finally{if(request.current===run)request.current=null}
  }
  function enter(text=''){
    if(demo)return
    setDraft(text)
    show('entry')
  }
  const manual=<button className="text-action manual-entry" type="button" disabled={!ready||loading}
    onClick={()=>enter()} data-say><Pencil size={21}/>{s.type}</button>
  if(screen==='entry')return <Editor info={{kind:'create',date:day,scan:image?{image,text:draft}:undefined}}
    lang={lang} entries={entries} busy={busy||!ready} stop={stop}
    close={()=>show(result?'review':image?'photo':'start')}
    submit={async op=>{
      if(!await save(op))return
      if(draft)setSaved(prev=>[...prev,draft])
      show('saved')
    }}/>

  return <section className={'panel scanner screen-'+screen}>
    <input aria-label={t.camera} type="file" hidden ref={useDevice} accept="image/jpeg,image/png,image/webp" capture="environment" onChange={select}/>
    <input aria-label={t.upload} type="file" hidden ref={picker} accept="image/jpeg,image/png,image/webp" onChange={select}/>
    <div className="scan-intro">
      <p className="progress-label" data-say>
        <span aria-hidden="true" className="markers flex items-center">{[0,1,2].map(n=><i key={n} className={step>=n?'reached':''}/>)}</span>
        {s.steps[step]}
      </p>
      <h1 id="page-title" tabIndex={-1} ref={title} data-say>
        {screen==='saved'?s.saved:screen==='busy'?(progress<22?s.loading:s.reading):review?s.review:step===0?s.title:s.check}
      </h1>
      {demo && <p className="practice-note" data-say>{s.sampleOnly}</p>}
      {issue && <p role="alert" className="issue" data-say>{s[issue]}</p>}
    </div>
    {screen==='start' && <>
      <p className="scan-lead" data-say>{s.intro}</p>
      <img src="/scan.webp" width="1402" height="1122" alt="" className="scan-art"/>
      <div className="capture-options">
        <button type="button" disabled={loading} className="primary" data-say onClick={camera}><Camera/>{t.camera}</button>
        <button type="button" disabled={loading} className="secondary choose-photo" data-say onClick={()=>picker.current?.click()}><ImagePlus/>{t.upload}</button>
        <div className="scan-links">
          <button type="button" className="text-action try-scan" data-say disabled={loading} onClick={example}><ScanLine/>{s.sample}</button>
          {manual}
        </div>
      </div>
      <p className="scan-tip" data-say><Lightbulb/>{s.hint}</p>
    </>}
    {inCamera && <CameraView s={s} close={()=>reset()} failed={()=>{reset();setIssue('noCamera')}}
      receive={video=>{
        if(video.videoWidth && video.videoHeight)accept(fit(video,video.videoWidth,video.videoHeight))
      }}/>}
    {screen==='saved' && <div className="scan-saved">
      <CheckCircle2 size={60}/>
      <p data-say>{t.noAlarm}</p>
      <div className="tools-row">
        <button className="primary" type="button" data-say onClick={finish}>{s.done}</button>
        {image && <button className="secondary" type="button" data-say onClick={()=>show(result?'review':'photo')}>{s.other}</button>}
      </div>
    </div>}
    {screen==='busy' && <div className="scan-wait">
      <ScanText size={70}/>
      <progress value={progress} max="100" aria-label={s.reading}/>
      <p aria-live="polite">{progress}%</p>
      <button type="button" className="soft-button" onClick={()=>{request.current?.abort();show('photo')}}>{s.cancel}</button>
    </div>}
    {screen==='crop' && image && <div className="scanner-grid">
      <Crop image={image} s={s} apply={rect=>{setImage(cut(image,rect));show('photo')}} cancel={()=>show('photo')}/>
    </div>}
    {image && (checking||review) && <div className="scanner-grid">
      <div className="selected-photo">
        <Picture image={image} s={s}/>
        {checking && <div className="image-tools">
          <button type="button" className="soft-button" onClick={()=>show('crop')}><CropIcon/>{s.crop}</button>
          <button type="button" className="soft-button" onClick={()=>setImage(turn(image))}><RotateCw/>{t.rotate}</button>
          {image!==original.current && <button type="button" className="text-action" onClick={()=>setImage(original.current)}>
            <RotateCcw/>{s.reset}
          </button>}
        </div>}
      </div>
      <div className="scanner-controls">
        {checking && quality && <>
          <p data-say className={'quality '+(canRead?'good':'attention')} role="status">
            {canRead?<CheckCircle2/>:<AlertCircle/>}{s[quality]}
          </p>
          {canRead && <>
            <fieldset>
              <legend data-say>{s.language}</legend>
              <div className="print-options">
                {languages.map(id=><button key={id} type="button" lang={id+'-IN'} aria-pressed={language===id}
                  onClick={()=>setLanguage(id)}>{language===id&&<Check size={20}/>}{languageNames[id]}</button>)}
              </div>
            </fieldset>
            <button type="button" className="primary run-ocr" onClick={scan} data-say><ScanText/>{s.read}</button>
          </>}
        </>}
        {review && result && <>
          {result.uncertain && <p className="quality attention" role="alert" data-say><AlertCircle/>{result.lines.length?s.partial:s.nothing}</p>}
          {demo && !sampleMatches && result.lines.length>0 && <p className="issue" data-say>{s.sampleFail}</p>}
          {result.lines.length>0 && <>
            {!demo && <p data-say>{s.choose}</p>}
            <div className="recognized-lines">
              {result.lines.map(line=>demo
                ? <p data-say className="sample-reading" key={line}>{line}</p>
                : <button key={line} type="button" data-say disabled={!ready||saved.includes(line)} onClick={()=>enter(line)}>
                    <span>{line}</span>{saved.includes(line)?<span><CheckCircle2/> {s.picked}</span>:<Pencil size={22}/>}
                  </button>)}
            </div>
            {!demo && result.lines.some(line=>!knownName(line)) && <p className="unverified" data-say>{s.unknown}</p>}
            {demo && sampleMatches && <button type="button" className="primary" onClick={practice} data-say>{s.sampleCheck}</button>}
          </>}
          <button type="button" className="soft-button back-photo" data-say onClick={()=>{setResult(null);show('photo')}}>{s.again}</button>
        </>}
        <div className="retry-links">
          {(!canRead||review&&!result?.lines.length)&&!demo && <button type="button" className="primary retake" data-say onClick={camera}><Camera/>{s.retake}</button>}
          <button type="button" className="text-action discard-photo" data-say onClick={()=>reset()}>{demo?s.exit:s.new}</button>
          {!demo && manual}
        </div>
        <p className="scan-safety" data-say>{s.safety}</p>
      </div>
    </div>}
    <p className="scan-private" data-say><ShieldCheck size={23}/>{s.private}</p>
  </section>
}
