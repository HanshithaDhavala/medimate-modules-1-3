import {createWorker, OEM, PSM, type Worker as Reader} from 'tesseract.js'
import type {Language} from '../../lib/preferences'
import {prepare} from './quality'
import {consensus, readLine, type Reading, type Result} from './recognition'

const files={
  engine:'/ocr/recognizer.bin',
  eng:'/ocr/eng.model',
  tel:'/ocr/tel.model',
  hin:'/ocr/hin.model',
}

// The offline build embeds these four assets. The hosted build fetches only
// static, same-origin resources. No image, filename or OCR result is sent.
async function asset(file: keyof typeof files, signal:AbortSignal):Promise<Uint8Array<ArrayBuffer>> {
  const path=files[file]
  if(path.startsWith('data:')){
    const bytes=atob(path.slice(path.indexOf(',')+1))
    const result=new Uint8Array(bytes.length)
    for(let i=0;i<bytes.length;i++)result[i]=bytes.charCodeAt(i)
    return result
  }
  const r=await fetch(path,{signal,mode:'same-origin',credentials:'same-origin',cache:'force-cache'})
  if(!r.ok || r.headers.get('content-type')?.includes('text/html'))throw Error('OCR asset unavailable')
  return new Uint8Array(await r.arrayBuffer())
}

export async function recognize(input:HTMLCanvasElement,lang:Language,signal:AbortSignal,
  report:(percent:number)=>void):Promise<Result> {
  let reader:Reader|undefined
  let workerPath=''
  let disposed=false
  let pass=0
  let rejectRun!:(error:Error)=>void
  const failed=new Promise<never>((_,reject)=>{rejectRun=reject})
  const abort=()=>rejectRun(new Error('Scan cancelled'))
  const timeout=window.setTimeout(abort,90000)
  signal.addEventListener('abort',abort,{once:true})
  const active=()=>!disposed && !signal.aborted

  async function run() {
    report(3)
    const codes:('eng'|'tel'|'hin')[]=lang==='en'?['eng']:lang==='hi'?['hin','eng']:['tel','eng']
    const [program,models]=await Promise.all([
      asset('engine',signal),
      Promise.all(codes.map(async code=>({code,data:await asset(code,signal)}))),
    ])
    if(!active())throw Error('Cancelled')
    if(program.length<1000000 || models.some(model=>model.data.length<100000))throw Error('Incomplete OCR assets')
    workerPath=URL.createObjectURL(new Blob([program],{type:'application/javascript'}))
    report(12)
    reader=await createWorker(models,OEM.LSTM_ONLY,{
      workerPath,workerBlobURL:false,corePath:workerPath+'#core.js',cacheMethod:'none',
      errorHandler:()=>rejectRun(new Error('Recognition failed')),
      logger:event=>{
        if(!active())return
        if(event.status==='recognizing text') report(Math.floor(22+pass*38+event.progress*38))
      },
    })
    if(!active()){await reader.terminate();throw Error('Cancelled')}
    const passes:Reading[][]=[]
    const line=input.width/input.height>5
    for(pass=0;pass<2;pass++) {
      if(!active())throw Error('Cancelled')
      const mode=pass===0 ? (line?PSM.SINGLE_LINE:PSM.SPARSE_TEXT) : PSM.SINGLE_BLOCK
      await reader.setParameters({tessedit_pageseg_mode:mode,user_defined_dpi:'300'})
      const prepared=prepare(input,pass===1)
      const {data}=await reader.recognize(prepared,{}, {blocks:true,text:true})
      prepared.width=1
      const rows=(data.blocks??[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines))
      passes.push(rows.map(readLine).filter(r=>r.text))
    }
    return consensus(passes[0],passes[1])
  }
  try {
    return await Promise.race([failed,run()])
  } finally {
    disposed=true
    clearTimeout(timeout)
    signal.removeEventListener('abort',abort)
    if(reader)void reader.terminate()
    if(workerPath)URL.revokeObjectURL(workerPath)
  }
}
