import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { clearPlan, loadPlan, localDay, part, summarize, updatePlan, validate, type Entry } from '../src/lib/plan'

const a:Entry={ id:'abc', name:'Test entry', date:'2026-12-28', time:'07:45', state:'planned' }

describe('schedule boundaries',()=>{
  it('uses local calendar dates and separates overnight hours',()=>{
    expect(localDay(new Date(2026,11,28,0,1))).toBe('2026-12-28')
    expect(['00:00','04:59','05:00','11:59','12:00','16:59','17:00','20:59','21:00','23:59'].map(part))
      .toEqual(['night','night','morning','morning','afternoon','afternoon','evening','evening','night','night'])
  })
  it('keeps today in time order and counts only recorded doses',()=>{
    const list: Entry[]=[{...a,id:'5',time:'23:59'},{...a,id:'b',date:'2026-12-29'},
      {...a,id:'3',state:'skipped',time:'06:00'},a,{...a,id:'4',time:'05:00',state:'taken'}]
    const {today,planned,taken,past,upcoming}=summarize(list,new Date(2026,11,28,7,46))
    expect(today.map(row=>row.id)).toEqual(['4','3','abc','5'])
    expect(taken).toBe(1)
    expect(planned).toHaveLength(2)
    expect(past).toEqual([a])
    expect(upcoming?.id).toBe('5')
    expect(summarize([a],new Date(2026,11,28,7,45)).past).toHaveLength(0)
    expect(summarize([a],new Date(2026,11,29,0,0)).today).toEqual([])
  })
})

describe('manual entry and duplicate alert',()=>{
  it('flags duplicate names at the same date and time without diagnosing ingredients',()=>{
    expect(validate({...a,name:' TEST  entry '},[a])).toBe('duplicate')
    expect(validate(a,[a],a.id)).toBeNull()
    expect(validate({...a,time:'08:00'},[a])).toBeNull()
    expect(validate({...a,date:'2026-12-29'},[a])).toBeNull()
  })
  it('rejects impossible dates, missing times and invisible names',()=>{
    for(const date of ['2026-02-29','2027-11-31','2027-01-32','invalid']) expect(validate({...a,date},[])).toBe('invalidDate')
    for(const time of ['24:00','09:60','03:7','']) expect(validate({...a,time},[])).toBe('invalidDate')
    for(const name of ['  ','\u200b','bad\u202Ename','a'.repeat(95)]) expect(validate({...a,name},[])).toBe('invalidName')
    for(const name of ['మందు','दवा'])expect(validate({...a,name},[])).toBeNull()
  })
  it('retains confirmed records, rejects a second tab overwriting them and clears only the expected list',async()=>{
    expect(await loadPlan()).toEqual([])
    await updatePlan({after:a})
    expect(await loadPlan()).toEqual([a])
    await expect(updatePlan({after:{...a,id:'b'}})).rejects.toThrow('duplicate')
    const recorded={...a,state:'taken'} as const
    expect(await updatePlan({before:a,after:recorded})).toEqual([recorded])
    await expect(updatePlan({before:a})).rejects.toThrow('stale')
    await expect(clearPlan([a])).rejects.toThrow('stale')
    await clearPlan([recorded])
    expect(await loadPlan()).toEqual([])
  })
})
