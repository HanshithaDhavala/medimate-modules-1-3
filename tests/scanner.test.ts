import {describe,expect,it} from 'vitest'
import {full,moveEdge,qualityOf} from '../src/features/scan/quality'
import {consensus,knownName,type Reading} from '../src/features/scan/recognition'

const reading=(text:string,confidence=94,weakest=92):Reading=>({text,confidence,weakest})
describe('scan agreement',()=>{
  it('retains only literal lines supported by both passes',()=>{
    const name=reading('Paracetamol')
    const other=reading('Second line')
    expect(consensus([name,other,name],[other,name])).toEqual({lines:['Paracetamol','Second line'],uncertain:false})
  })
  it('does not fuzzy match spelling, units or changed digits',()=>{
    for(const [a,b] of [['Paracetamol','Paracetamo1'],['Example 10','Example 100'],['Test mg','Test mcg']]){
      expect(consensus([reading(a)],[reading(b)])).toEqual({lines:[],uncertain:true})
    }
  })
  it('does not use a strong score to override a weak pass or a weak word',()=>{
    for(const bad of [reading('name',45),reading('name',98,25),reading('name',NaN)]) {
      expect(consensus([bad],[reading('name')]).lines).toEqual([])
      expect(consensus([reading('name')],[bad]).lines).toEqual([])
    }
  })
  it('blocks empty or numeric output and flags incomplete results',()=>{
    const reliable=reading('Test line')
    expect(consensus([],[]).uncertain).toBe(true)
    expect(consensus([reading('123')],[reading('123')]).lines).toEqual([])
    expect(consensus([reliable,reading('unclear')],[reliable])).toEqual({lines:['Test line'],uncertain:true})
  })
  it('does not treat a brand, combination or partial match as known',()=>{
    for(const name of ['Paracetamol','పారాసిటమాల్','पैरासिटामोल'])expect(knownName(name)).toBe(true)
    for(const name of ['Unknown','Paraceta','Paracetamol +','Paracetamo1'])expect(knownName(name)).toBe(false)
  })
})

describe('photo checks',()=>{
  const pixels=(v:number)=>new Uint8ClampedArray(400*240*4).fill(v)
  it('rejects underexposed, overexposed, blank and very small shots',()=>{
    expect(qualityOf(pixels(7),400,240)).toBe('dark')
    expect(qualityOf(pixels(255),400,240)).toBe('glare')
    expect(qualityOf(pixels(170),400,240)).toBe('blank')
    expect(qualityOf(pixels(170),17,17)).toBe('tiny')
  })
  it('separates smooth gradients and crisp edges',()=>{
    const crisp=pixels(0),smooth=pixels(0)
    for(let y=0;y<240;y++)for(let x=0;x<400;x++){
      const index=(y*400+x)*4
      smooth.fill(x/2,index,index+3)
      crisp.fill(x%40<10?0:225,index,index+3)
    }
    expect(qualityOf(smooth,400,240)).toBe('blur')
    expect(qualityOf(crisp,400,240)).toBe('ready')
  })
  it('keeps the crop within the picture and prevents crossing handles',()=>{
    const r=moveEdge(full,'right',30)
    expect(moveEdge(r,'left',90).left).toBe(22)
    expect(moveEdge(r,'bottom',-10).bottom).toBe(8)
    expect(moveEdge(r,'right',900).right).toBe(100)
    expect(full.right).toBe(100)
  })
})
