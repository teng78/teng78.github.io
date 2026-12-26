import {createCipheriv,createDecipheriv,createHmac,randomBytes,scrypt} from 'node:crypto'
import {promisify} from 'node:util'

const derive=promisify(scrypt)
const passwordKey=(password,salt)=>derive(password,salt,32,{N:131072,r:8,p:1,maxmem:192*1024*1024})
const context='teng78-album/v1'
const minute=60000
const hmac=(key,text)=>createHmac('sha256',key).update(text).digest()

export class Failure extends Error {
  constructor(status,message){
    super(message)
    this.status=status
  }
}

function seal(key,label,bytes){
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(label))
  return Buffer.concat([iv,cipher.update(bytes),cipher.final(),cipher.getAuthTag()])
}
function unseal(key,label,bytes){
  const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
  cipher.setAAD(Buffer.from(label))
  cipher.setAuthTag(bytes.subarray(-16))
  return Buffer.concat([cipher.update(bytes.subarray(12,-16)),cipher.final()])
}

// This envelope is the only value configured in the function environment.
// Keep both the original password and the clear deploy key out of the site.
export async function lockKey(password,privateKey){
  const salt=randomBytes(16)
  const encrypted=seal(await passwordKey(password,salt),context,privateKey)
  return Buffer.concat([salt,encrypted]).toString('base64url')
}

export async function unlockKey(password,lock){
  const bytes=Buffer.from(lock,'base64url')
  if(bytes.length<64) throw Error('Missing configuration')
  if(typeof password!=='string'||!password||Buffer.byteLength(password)>256) throw denied()
  const key=await passwordKey(password,bytes.subarray(0,16))
  try{
    return unseal(key,context,bytes.subarray(16))
  }catch{
    throw denied()
  }
}

const denied=()=>new Failure(401,'相册密码不正确，请重新输入。')
const expired=()=>new Failure(401,'登录已失效，请重新输入相册密码。')
const limited=()=>new Failure(429,'尝试次数过多，请在 10 分钟后再试。')

// Reserve an attempt before performing scrypt. Conditional writes prevent
// parallel instances from accepting the same remaining attempt.
export async function limitLogin(store,lock,ip,now=Date.now()){
  const client=hmac(lock,'ip/'+ip).toString('hex')
  for(let i=0;i<4;i++){
    const current=await store.getWithMetadata('attempts',{type:'json'})
    const recent=(current?.data||[]).filter(entry=>entry.at>now-10*minute)
    if(recent.length>=30 || recent.filter(entry=>entry.client===client).length>=6) throw limited()
    const options=current?{onlyIfMatch:current.etag}:{onlyIfNew:true}
    const result=await store.setJSON('attempts',[...recent,{at:now,client}],options)
    if(result.modified) return async()=>{
      // A valid login clears previous attempts from this address. Retain
      // any more recent attempts and leave concurrent updates intact.
      const latest=await store.getWithMetadata('attempts',{type:'json'})
      if(latest) await store.setJSON('attempts',
        latest.data.filter(entry=>entry.client!==client||entry.at>now),{onlyIfMatch:latest.etag})
    }
  }
  throw limited()
}

// The browser receives a random, short-lived bearer value. Blobs alone
// cannot recover a session key or an upload. Replacing the lock revokes both.
export function sessionFor(store,lock,token,now=Date.now()){
  if(!token) token=(now+60*minute)+'.'+randomBytes(32).toString('base64url')
  if(!/^\d{13}\.[\w-]{43}$/.test(token) || Number(token.slice(0,13))<=now) throw expired()
  const prefix='live/'+token.slice(0,13)+'/'+hmac(lock,'id/'+token).toString('hex')+'/'
  const key=hmac(lock,'session/'+token)
  async function put(name,data){
    const encrypted=seal(key,prefix+name,data)
    await store.set(prefix+name,new Uint8Array(encrypted).buffer)
  }
  async function get(name){
    const bytes=await store.get(prefix+name,{type:'arrayBuffer'})
    if(!bytes) {
      if(name==='key') throw expired()
      throw new Failure(400,'部分照片未传完，请重新发布。')
    }
    return unseal(key,prefix+name,Buffer.from(bytes))
  }
  async function clear(){
    await store.delete(prefix+'key')
    await clean(store,prefix)
  }
  return {token,put,get,clear,remove:name=>store.delete(prefix+name)}
}

export async function clean(store,prefix='live/',now=Date.now()){
  const {blobs}=await store.list({prefix})
  const stale=blobs.filter(({key})=>prefix!=='live/' || Number(key.split('/')[1])<=now)
  for(let i=0;i<stale.length;i+=10){
    await Promise.allSettled(stale.slice(i,i+10).map(({key})=>store.delete(key)))
  }
}
