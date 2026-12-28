import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {Camera, Check, Maximize2, Minus, Plus, X} from 'lucide-react'
import {edges,full,moveEdge,type Edge,type Rect} from './quality'
import type { ScanText } from '../../i18n/scan'

export function CameraView({s,receive,close,failed}:{
  s:ScanText; receive:(video:HTMLVideoElement)=>void;close:()=>void;failed:()=>void
}){
  const ref=useRef<HTMLVideoElement>(null)
  const [ready,setReady]=useState(false)
  const fallback=useRef(failed)
  useEffect(()=>{
    let disposed=false
    let stream:MediaStream|undefined
    const stop=()=>stream?.getTracks().forEach(t=>t.stop())
    async function open(){
      try {
        stream=await navigator.mediaDevices.getUserMedia({
          audio:false,video:{facingMode:{ideal:'environment'}, width:{ideal:2560},height:{ideal:1920}},
        })
        if(disposed || !ref.current){stop();return}
        ref.current.srcObject=stream
        await ref.current.play()
        if(!disposed)setReady(true)
      }catch{if(!disposed)fallback.current()}
    }
    // Defer acquisition by one task so StrictMode can dispose its test mount.
    const timer=window.setTimeout(open,0)
    const leave=()=>{if(document.hidden){stop();if(!disposed)fallback.current()}}
    document.addEventListener('visibilitychange',leave)
    return ()=>{disposed=true;clearTimeout(timer);stop();document.removeEventListener('visibilitychange',leave)}
  },[])
  return <div className="camera-box">
    <p data-say role="status">{ready?s.cameraHelp:s.opening}</p>
    <video autoPlay playsInline muted ref={ref} aria-label={s.cameraHelp}/>
    <div className="tools-row">
      <button type="button" className="primary" disabled={!ready} data-say onClick={()=>receive(ref.current!)}>
        <Camera/>{s.capture}
      </button>
      <button type="button" className="text-action" data-say onClick={close}>{s.cancel}</button>
    </div>
  </div>
}

function Paint({image,s,crop,onCrop}:{image:HTMLCanvasElement;s:ScanText;crop?:Rect;onCrop?:(r:Rect)=>void}) {
  const node=useRef<HTMLCanvasElement>(null)
  const drag=useRef<Edge[]>([])
  useLayoutEffect(()=>{
    const target=node.current!
    const g=target.getContext('2d')!
    g.drawImage(image,0,0)
    if(!crop)return
    const {width:w,height:h}=image
    const x=w*crop.left/100,y=h*crop.top/100,x2=w*crop.right/100,y2=h*crop.bottom/100
    const unit=Math.max(w,h)/560
    g.beginPath();g.rect(0,0,w,h);g.rect(x,y,x2-x,y2-y)
    g.fillStyle='rgba(0,20,32,.65)';g.fill('evenodd')
    g.strokeStyle='#064a46';g.lineWidth=6*unit;g.strokeRect(x,y,x2-x,y2-y)
    g.strokeStyle='#fff';g.lineWidth=2*unit;g.strokeRect(x,y,x2-x,y2-y)
    for(const [a,b] of [[x,y],[x2,y],[x,y2],[x2,y2],[x,(y+y2)/2],[x2,(y+y2)/2],[(x+x2)/2,y],[(x+x2)/2,y2]]){
      g.beginPath();g.arc(a,b,10*unit,0,Math.PI*2);g.fillStyle='#00796d';g.fill();g.stroke()
    }
  },[image,crop])
  function interact(event:PointerEvent<HTMLCanvasElement>){
    if(!crop||!onCrop)return
    const el=event.currentTarget
    const b=el.getBoundingClientRect()
    const x=(event.clientX-b.left)/b.width*100, y=(event.clientY-b.top)/b.height*100
    if(event.type==='pointerdown') {
      el.setPointerCapture(event.pointerId)
      const dx=Math.min(Math.abs(crop.left-x),Math.abs(crop.right-x))*b.width/100
      const dy=Math.min(Math.abs(crop.top-y),Math.abs(crop.bottom-y))*b.height/100
      const horiz:Edge=x<=(crop.left+crop.right)/2?'left':'right'
      const vert:Edge=y<=(crop.top+crop.bottom)/2?'top':'bottom'
      drag.current=dx<28 && dy<28?[horiz,vert]:dx<dy?[horiz]:[vert]
    }
    if(!el.hasPointerCapture(event.pointerId))return
    let rect=crop
    for(const edge of drag.current)rect=moveEdge(rect,edge,edge==='left'||edge==='right'?x:y)
    onCrop(rect)
  }
  return <canvas ref={node} width={image.width} height={image.height} role="img" aria-label={s.photo}
    className={crop?'crop-active':''} onPointerDown={interact} onPointerMove={interact}/>
}

export function Crop({image,s,apply,cancel}:{image:HTMLCanvasElement;s:ScanText;apply:(r:Rect)=>void;cancel:()=>void}){
  const [r,change]=useState(full)
  return <>
    <div className="picture-frame"><Paint image={image} s={s} crop={r} onCrop={change}/></div>
    <div className="crop-settings">
      <h2 data-say>{s.crop}</h2>
      <p data-say>{s.drag}</p>
      <div className="edge-grid">{edges.map(side=><label key={side}>
        {s.edges[side]} · {r[side]}%
        <input type="range" min={side==='right'?r.left+8:side==='bottom'?r.top+8:0}
          max={side==='left'?r.right-8:side==='top'?r.bottom-8:100} value={r[side]}
          onChange={e=>change(moveEdge(r,side,e.target.valueAsNumber))}/>
      </label>)}</div>
      <div className="tools-row">
        <button className="primary" type="button" data-say onClick={()=>apply(r)}><Check/>{s.apply}</button>
        <button type="button" className="text-action" onClick={cancel} data-say>{s.cancel}</button>
      </div>
    </div>
  </>
}

export function Picture({image,s}:{image:HTMLCanvasElement;s:ScanText}){
  const modal=useRef<HTMLDialogElement>(null)
  const [zoom,setZoom]=useState(0)
  return <div className="scan-preview">
    <div className="picture-frame"><Paint image={image} s={s}/></div>
    <button type="button" className="text-action zoom-photo" onClick={()=>{setZoom(2);modal.current?.showModal()}}>
      <Maximize2 size={21}/>{s.full}
    </button>
    <dialog ref={modal} className="enlarged" aria-label={s.full} onClose={()=>setZoom(0)}>
      <div className="zoom-header">
        <button type="button" className="soft-button" aria-label={s.full+' −'} disabled={zoom<=1} onClick={()=>setZoom(zoom-1)}><Minus/></button>
        <span>{zoom}×</span>
        <button type="button" className="soft-button" aria-label={s.full+' +'} disabled={zoom>=4} onClick={()=>setZoom(zoom+1)}><Plus/></button>
        <button type="button" className="dismiss" aria-label={s.closeZoom} onClick={()=>modal.current?.close()}><X/></button>
      </div>
      <div className="large-view" role="region" aria-label={s.photo} tabIndex={0}>
        {!!zoom && <div className={'zoom-'+zoom}><Paint image={image} s={s}/></div>}
      </div>
    </dialog>
  </div>
}
