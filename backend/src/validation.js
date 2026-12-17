import {createHash} from 'node:crypto'

export class Fault extends Error {
  constructor(status,message){ super(message); this.status=status }
}

export function check(ok,message,status=400){
  if(!ok)throw new Fault(status,message)
}
export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const bytes=value=>Buffer.byteLength(JSON.stringify(value))
export const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max

export function fields(body,allowed){
  check(body&&typeof body==='object'&&!Array.isArray(body)&&
    Object.keys(body).every(k=>allowed.includes(k)),'Unexpected request fields')
}

export function parse(event){
  const headers=Object.fromEntries(Object.entries(event.headers||{}).map(([k,v])=>[k.toLowerCase(),v]))
  const raw=event.body||''
  check(typeof raw==='string'&&raw.length<=22000,'Body too large',413)
  const buffer=Buffer.from(raw,event.isBase64Encoded?'base64':'utf8')
  check(buffer.length<=16384,'Body too large',413)
  check(!buffer.length||headers['content-type']?.split(';')[0].trim()==='application/json','Expected application/json',415)
  let body
  try{body=JSON.parse(buffer.toString()||'{}')}catch{throw new Fault(400,'Malformed JSON')}
  check(body&&typeof body==='object'&&!Array.isArray(body),'Expected an object')
  return {body,key:headers['idempotency-key']}
}
