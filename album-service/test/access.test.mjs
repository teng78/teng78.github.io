import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {clean,limitLogin,lockKey,sessionFor} from '../lib/access.mjs'
import {respond} from '../netlify/functions/album.mjs'
import {albumClient} from '../../docs/manage/album-api.js'

class MemoryStore {
  items=new Map()
  revision=0
  async get(name){return this.items.get(name)?.data??null}
  async getWithMetadata(name){return this.items.get(name)??null}
  async set(name,data,{onlyIfNew,onlyIfMatch}={}){
    if((onlyIfNew&&this.items.has(name))||(onlyIfMatch&&onlyIfMatch!==this.items.get(name)?.etag)){
      return {modified:false}
    }
    const etag=String(++this.revision)
    this.items.set(name,{data,etag})
    return {modified:true,etag}
  }
  setJSON(...args){return this.set(...args)}
  async delete(name){this.items.delete(name)}
  async list({prefix}){
    return {blobs:[...this.items.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}
  }
}
const origin='https://teng78.github.io'
const service='https://teng78-album.netlify.app/album/'
const sha='a'.repeat(40)
const snapshot={sha,library:{gallery:[],posts:[]}}
const password=randomBytes(16).toString('hex')
const key=randomBytes(48)
const lock=await lockKey(password,key)
function setup(){
  const writes=[]
  const store=new MemoryStore()
  const git=async(actual,input)=>{
    assert.deepEqual(actual,key)
    if(input) writes.push(input)
    return snapshot
  }
  const call=async(action,data={},session,part,headers={})=>{
    const req=new Request(service+action,{
      method:'POST',headers:{Origin:origin,
        'Content-Type':part?'application/octet-stream':'application/json',
        ...(session?{Authorization:'Bearer '+session}:{}),
        ...(part?{'X-Album-Part':part}:{}),...headers},
      body:part?data:JSON.stringify(data)
    })
    return respond(req,()=>({store,lock,git,ip:'192.0.2.1'}))
  }
  return {call,store,writes,dependencies:()=>({store,lock,git,ip:'192.0.2.1'})}
}

test('the browser client splits a large batch and sends one final update',async t=>{
  const {dependencies,store,writes}=setup()
  const actions=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert(url.startsWith(service))
    assert.equal(options.credentials,'omit')
    assert.equal(options.redirect,'error')
    const action=url.slice(service.length)
    actions.push(action)
    if(action==='part') assert(options.body.byteLength<=3*1024*1024)
    return respond(new Request(url,{...options,headers:{...options.headers,Origin:origin}}),dependencies)
  })
  const client=albumClient()
  assert.deepEqual(await client.login(password),snapshot)
  const change={kind:'gallery',add:[{title:'夏夜',image:randomBytes(3*1024*1024).toString('base64')}]}
  await client.publish(sha,change,()=>{})
  assert.deepEqual(actions,['login','part','part','publish'])
  assert.equal(writes.length,1)
  assert.equal(writes[0].change.add[0].image===change.add[0].image,true)
  assert.equal(writes[0].change.add[0].title,'夏夜')
  await assert.rejects(client.publish(sha,{kind:'posts'},()=>{}),/相册/)
  await client.exit()
  assert.equal((await store.list({prefix:'live/'})).blobs.length,0)
  await assert.rejects(client.load(),{status:401})
})

test('origin, password, scoped sessions, and server-side sign-out',async()=>{
  const {call,store,writes}=setup()
  assert.equal((await call('login',{password},null,null,{Origin:'https://example.org'})).status,403)
  assert.equal((await call('login',{password:'incorrect'})).status,401)
  assert.equal((await call('load')).status,401)
  assert.equal((await call('publish',{},'invalid')).status,401)
  const response=await call('login',{password})
  assert.equal(response.status,200)
  assert.equal(response.headers.get('Cache-Control'),'no-store')
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin)
  const {session,...loaded}=await response.json()
  assert.deepEqual(loaded,snapshot)
  const view=await call('load',{},session)
  assert.deepEqual(await view.json(),snapshot)
  for(const [name,{data}] of store.items){
    assert(!name.includes(session))
    if(data instanceof ArrayBuffer) assert(!Buffer.from(data).includes(key))
  }
  for(const kind of ['posts','writing','other']){
    assert.equal((await call('publish',{baseSha:sha,change:{kind}},session)).status,403)
  }
  assert.equal(writes.length,0)
  const change={kind:'gallery',move:{ids:['one'],album:'海边'}}
  assert.equal((await call('publish',{baseSha:sha,change},session)).status,200)
  assert.deepEqual(writes,[{baseSha:sha,change}])
  assert.equal((await call('exit',{},session)).status,200)
  assert.equal((await call('load',{},session)).status,401)
  assert.equal((await call('publish',{baseSha:sha,change},session)).status,401)
  assert.equal(writes.length,1)
})

test('upload parts are session-bound, encrypted and consumed once',async()=>{
  const {call,store,writes}=setup()
  const {session}=await (await call('login',{password})).json()
  const batch='a'.repeat(32)
  const input={baseSha:sha,change:{kind:'gallery',move:{ids:['one'],album:'海边'}}}
  const bytes=Buffer.from(JSON.stringify(input))
  const pos=bytes.indexOf('海')+1
  const send=(n,bytes)=>call('part',bytes,session,batch+'/'+n)
  const publish=()=>call('publish',{batch,parts:2},session)
  assert.equal((await send(16,bytes)).status,400)
  assert.equal((await send(1,bytes.subarray(pos))).status,200)
  assert.equal((await publish()).status,400)
  assert.equal(writes.length,0)
  assert.equal((await send(0,bytes.subarray(0,pos))).status,200)
  assert.equal((await send(1,bytes.subarray(pos))).status,200)
  const stored=[...store.items.entries()].find(([k])=>k.endsWith(batch+'/0'))
  assert(!Buffer.from(stored[1].data).includes('baseSha'))
  assert.equal((await publish()).status,200)
  assert.deepEqual(writes,[input])
  assert.equal((await publish()).status,400)
  assert(![...store.items.keys()].some(name=>name.includes(batch)))
})

test('expiration, rotation and rate limiting across service instances',async()=>{
  const store=new MemoryStore(), now=Date.now()
  const active=sessionFor(store,lock,undefined,now)
  await active.put('key',key)
  assert.throws(()=>sessionFor(store,lock,active.token,now+3600000),{status:401})
  await assert.rejects(sessionFor(store,lock+'other',active.token).get('key'),{status:401})
  await clean(store,'live/',now+3600000)
  assert.equal(store.items.size,0)
  const ip='192.0.2.1'
  for(let i=0;i<5;i++) await limitLogin(store,lock,ip,now)
  const tries=await Promise.allSettled([limitLogin(store,lock,ip,now),limitLogin(store,lock,ip,now)])
  assert.equal(tries.filter(r=>r.status==='fulfilled').length,1)
  await assert.rejects(limitLogin(store,lock,ip,now),{status:429})
  await limitLogin(store,lock,ip,now+600000)
})
