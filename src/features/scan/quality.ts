export type Rect = { left: number; top: number; right: number; bottom: number }
export type Quality = 'tiny' | 'dark' | 'glare' | 'blank' | 'blur' | 'ready'
export const full: Rect = { left:0, top:0, right:100, bottom:100 }
export const edges = ['left','right','top','bottom'] as const
export type Edge = typeof edges[number]

export function moveEdge(crop:Rect, side:Edge, value:number):Rect {
  const lower = side==='right' ? crop.left+8 : side==='bottom' ? crop.top+8 : 0
  const upper = side==='left' ? crop.right-8 : side==='top' ? crop.bottom-8 : 100
  return {...crop, [side]:Math.round(Math.min(upper,Math.max(lower,value)))}
}

// Thresholds reject unusable exposures and weak edges. These describe
// image quality only, never the probability of a correct medicine name.
export function qualityOf(pixels:Uint8ClampedArray, width:number, height:number):Quality {
  if(width<140 || height<42 || pixels.length!==width*height*4) return 'tiny'
  const gray = new Uint8Array(width * height)
  let sum=0, black=0, white=0
  for(let i=0;i<gray.length;i++){
    const j=i*4
    const v=(77*pixels[j]+150*pixels[j+1]+29*pixels[j+2])>>8
    gray[i]=v
    sum+=v
    if(v<20) black++
    if(v>246) white++
  }
  const mean=sum/gray.length
  if(mean<33 || black/gray.length>0.95) return 'dark'
  if(mean>254.4 || white/gray.length>0.995) return 'glare'
  let variance=0, strong=0, energy=0
  for(let y=1;y<height-1;y++) {
    for(let i=y*width+1; i<(y+1)*width-1;i++) {
      const lap=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-width]-gray[i+width]
      if(Math.abs(lap)>32) strong++
      energy+=lap*lap
      variance+=(gray[i]-mean)**2
    }
  }
  if(variance/gray.length < 30) return 'blank'
  if(strong/gray.length < 0.00055 || energy/gray.length < 7) return 'blur'
  return 'ready'
}

export function canvas(width:number,height:number) {
  const out = document.createElement('canvas')
  out.width=Math.max(1,Math.round(width))
  out.height=Math.max(1,Math.round(height))
  return out
}

export function fit(source:CanvasImageSource,w:number,h:number) {
  const scale=Math.min(1,3000/Math.max(w,h),Math.sqrt(6500000/(w*h)))
  const out=canvas(w*scale,h*scale)
  const g=out.getContext('2d')!
  g.fillStyle='white'
  g.fillRect(0,0,out.width,out.height)
  g.drawImage(source,0,0,out.width,out.height)
  return out
}

export function turn(input:HTMLCanvasElement) {
  const out=canvas(input.height,input.width)
  const g=out.getContext('2d')!
  g.translate(out.width,0)
  g.rotate(Math.PI/2)
  g.drawImage(input,0,0)
  return out
}

export function cut(input:HTMLCanvasElement,r:Rect) {
  const x=input.width*r.left/100, y=input.height*r.top/100
  const w=input.width*(r.right-r.left)/100, h=input.height*(r.bottom-r.top)/100
  const out=canvas(w,h)
  out.getContext('2d')!.drawImage(input,x,y,w,h,0,0,out.width,out.height)
  return out
}

export function assess(input:HTMLCanvasElement) {
  const scale=Math.min(1,1200/Math.max(input.width,input.height))
  const out=canvas(input.width*scale,input.height*scale)
  const g=out.getContext('2d')!
  g.drawImage(input,0,0,out.width,out.height)
  return qualityOf(g.getImageData(0,0,out.width,out.height).data,out.width,out.height)
}

// Two views of exactly the same selected pixels. Pad the edges so that a
// close crop does not join the first or last letter to the picture border.
export function prepare(input:HTMLCanvasElement, contrast:boolean) {
  const scale=Math.min(3,2500/Math.max(input.width,input.height),
    Math.sqrt(4200000/(input.width*input.height)),Math.max(1,1400/input.width))
  const w=Math.round(input.width*scale), h=Math.round(input.height*scale)
  const out=canvas(w+48,h+48)
  const g=out.getContext('2d')!
  g.fillStyle='white'
  g.fillRect(0,0,out.width,out.height)
  g.drawImage(input,24,24,w,h)
  const region=g.getImageData(24,24,w,h)
  const p=region.data
  let sum=0
  for(let i=0;i<p.length;i+=4){
    p[i]=(77*p[i]+150*p[i+1]+29*p[i+2])>>8
    sum+=p[i]
  }
  const inverse=sum/(w*h)<115
  for(let i=0;i<p.length;i+=4) {
    const v=inverse ? 255-p[i] : p[i]
    p[i]=p[i+1]=p[i+2]=contrast?(v-135)*1.7+135:v
  }
  g.putImageData(region,24,24)
  return out
}
