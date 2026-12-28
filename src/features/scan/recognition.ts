import type { Line } from 'tesseract.js'
import sample from '../../data/sample.json'
export type Reading = {text:string; confidence:number; weakest:number}
export type Result = { lines:string[]; uncertain:boolean }
export function readLine(line:Line):Reading {
  const words=line.words.filter(w=>w.text.trim())
  return {text:line.text.trim().replace(/^[\u200c\u200d]+|[\u200c\u200d]+$/gu,'').replace(/\s+/gu,' '),confidence:line.confidence,
    weakest:words.length?Math.min(...words.map(w=>w.confidence)):0}
}
// Require agreement including digits, punctuation, case and units. Do not
// silently fix spelling, expand abbreviations or infer a different name.
export function consensus(first:Reading[], second:Reading[]):Result {
  const lines=new Set<string>()
  const credible=(r:Reading)=>r.confidence>=80 && r.weakest>=65 &&
    r.text.length<=90 && /\p{L}/u.test(r.text) && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(r.text)
  for(const a of first){
    if(credible(a)&&second.some(b=>credible(b)&&a.text.normalize()===b.text.normalize()))lines.add(a.text)
  }
  return {lines:[...lines].slice(0,40), uncertain:!lines.size || lines.size>40 ||
    [...first,...second].some(row=>!lines.has(row.text))}
}

export function knownName(text:string){
  return [sample.generic,sample.hi.ingredient,sample.te.ingredient].some(name=>
    name.normalize().toLowerCase()===text.normalize().trim().toLowerCase())
}
