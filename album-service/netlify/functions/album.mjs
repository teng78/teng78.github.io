import {getStore} from '@netlify/blobs'
import {Failure,clean,limitLogin,sessionFor,unlockKey} from '../../lib/access.mjs'
import {github} from '../../lib/git.mjs'

export const config={path:'/album/:action'}
const origin='https://teng78.github.io'
const service='https://teng78-album.netlify.app'
const headers={
  'Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type, Authorization, X-Album-Part',
  'Access-Control-Max-Age':'600',
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Vary':'Origin'
}
const piece=3*1024*1024
const maxParts=16
const bad=()=>new Failure(400,'请求格式不正确，请刷新管理页后重试。')
const parse=bytes=>{
  try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
  catch {throw bad()}
}
const output=(json,status=200)=>Response.json(json,{status,headers})

async function upload(session,part,bytes) {
  const match=/^([a-f0-9]{32})\/(\d{1,2})$/.exec(part)
  if(!match || +match[2]>=maxParts || !bytes.byteLength) throw bad()
  await session.put(part,bytes)
  return {ok:true}
}

async function assemble(session,{batch,parts}) {
  if(typeof batch!=='string'||!/^[a-f0-9]{32}$/.test(batch)||
      !Number.isInteger(parts)||parts<2||parts>maxParts) throw bad()
  const keys=Array.from({length:parts},(_,i)=>batch+'/'+i)
  try {
    const buffers=await Promise.all(keys.map(session.get))
    return parse(Buffer.concat(buffers))
  }finally{
    await Promise.allSettled(keys.map(session.remove))
  }
}

async function perform(req,action,{store,lock,ip,git}){
  if(!lock) throw new Failure(503,'相册登录尚未配置。')
  if(!ip) throw new Failure(503,'暂时无法识别连接，请稍后重试。')
  const type=req.headers.get('Content-Type')?.split(';')[0]
  if(type!==(action==='part'?'application/octet-stream':'application/json')) throw bad()
  const bytes=new Uint8Array(await req.arrayBuffer())
  const limit=action==='publish'||action==='part'?piece:1024
  if(bytes.byteLength>limit) throw new Failure(413,'上传内容过大，请分批发布。')
  if(action==='login'){
    const password=parse(bytes)?.password
    const reset=await limitLogin(store,lock,ip)
    const key=await unlockKey(password,lock)
    await reset().catch(()=>{})
    const snapshot=await git(key)
    const session=sessionFor(store,lock)
    await session.put('key',key)
    await clean(store).catch(()=>{})
    return {...snapshot,session:session.token}
  }
  const token=req.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1]
  if(!token) throw new Failure(401,'请先输入相册密码。')
  const session=sessionFor(store,lock,token)
  const key=await session.get('key')
  if(action==='exit'){
    await session.clear()
    return {ok:true}
  }
  if(action==='load') return git(key)
  if(action==='part') return upload(session,req.headers.get('X-Album-Part'),bytes)
  let input=parse(bytes)
  if(input?.batch!==undefined) input=await assemble(session,input)
  if(input?.change?.kind!=='gallery') throw new Failure(403,'仅允许修改相册。')
  if(typeof input.baseSha!=='string'||!/^[a-f0-9]{40}$/.test(input.baseSha)) throw bad()
  return git(key,{baseSha:input.baseSha,change:input.change})
}

export async function respond(req,dependencies) {
  const url=new URL(req.url)
  if(url.origin!==service||req.headers.get('Origin')!==origin) return new Response(null,{status:403})
  const action=/^\/album\/(login|load|part|publish|exit)$/.exec(url.pathname)?.[1]
  if(!action) return new Response(null,{status:404})
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers})
  if(req.method!=='POST') return new Response(null,{status:405,headers})
  try {
    return output(await perform(req,action,dependencies()))
  }catch(err){
    if(err instanceof Failure) return output({error:err.message},err.status)
    // Never log a request, body, credentials, or third-party error details.
    return output({error:'暂时无法连接相册服务，请稍后重新载入并核对结果。'},503)
  }
}

export default (req,context)=>respond(req,()=>({
  store:getStore({name:'album-v1',consistency:'strong'}),
  lock:process.env.ALBUM_LOCK,
  ip:context.ip,
  git:github
}))
