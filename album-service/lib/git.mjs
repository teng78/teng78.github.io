// One private deployment key, one repository. GitHub's Git service exposes
// refs over SSH. Fetch only the tree, never the existing photo collection.
import fs from 'node:fs'
import {mkdtemp, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import ssh2 from 'ssh2'
import git from 'isomorphic-git'
import {Failure} from './access.mjs'
import {parseLibrary,prepareUpdate} from '../../docs/manage/store.js'

const repo='teng78/teng78.github.io'
const ref='refs/heads/main'
// GitHub publishes the Ed25519 fingerprint as unpadded base64.
const githubKey=Buffer.from('+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU','base64')
const packet=line=>Buffer.byteLength(line+'0000').toString(16).padStart(4,'0')+line
const MB=1024*1024
const conflict=()=>new Failure(409,'网站已有新版本，请重新载入并核对后再提交。')

async function connect(privateKey,action) {
  const clients=[]
  const timer=setTimeout(()=>clients.forEach(c=>c.destroy()),44000)
  // GitHub permits one command per SSH session.
  async function open(service){
    const client=new ssh2.Client()
    clients.push(client)
    const ready=once(client,'ready')
    client.on('error',()=>client.destroy())
    client.connect({
      host:'ssh.github.com',port:443,username:'git',privateKey,readyTimeout:9000,
      algorithms:{serverHostKey:['ssh-ed25519']},
      hostVerifier:raw=>createHash('sha256').update(raw).digest().equals(githubKey)
    })
    await ready
    return new Promise((resolve,reject)=>{
      client.exec(`git-${service}-pack '${repo}.git'`,(err,channel)=>{
        if(err) return reject(err)
        channel.stderr.resume()
        channel.once('close',()=>client.end())
        resolve(channel)
      })
    })
  }
  try {
    return await action(open)
  } finally {
    clearTimeout(timer)
    for(const client of clients) client.end()
  }
}

// pkt-line framing for git-upload-pack and git-receive-pack. Repository
// objects, tree ordering, pack compression and checksums use isomorphic-git.
async function openPack(open,service) {
  const stream=await open(service)
  const reader=stream[Symbol.asyncIterator]()
  let pending=Buffer.alloc(0)
  async function take(n){
    while(pending.length<n){
      const {value,done}=await reader.next()
      if(done) throw Error('Unexpected end of Git stream')
      pending=Buffer.concat([pending,value])
    }
    const bytes=pending.subarray(0,n)
    pending=pending.subarray(n)
    return bytes
  }
  async function line(){
    const header=(await take(4)).toString()
    if(!/^[a-f\d]{4}$/i.test(header)) throw Error('Invalid Git packet')
    const length=parseInt(header,16)
    return length ? (await take(length-4)).toString().trimEnd() : null
  }
  async function lines(){
    const rows=[]
    for(let data;(data=await line())!==null;) rows.push(data)
    return rows
  }
  const refs=await lines()
  const head=refs.map(r=>r.split('\0')[0]).find(r=>r.endsWith(' '+ref))?.split(' ')[0]
  if(!/^[a-f0-9]{40}$/.test(head)) throw Error('Missing main')
  async function readPack(){
    const chunks=[pending]
    let size=pending.length
    for await(const chunk of reader){
      size+=chunk.length
      if(size>12*MB) throw Error('Unexpectedly large Git tree')
      chunks.push(chunk)
    }
    const data=Buffer.concat(chunks)
    if(data.subarray(0,4).toString()!=='PACK') throw Error('Missing packfile')
    return data
  }
  return {head,stream,line,lines,readPack,capabilities:refs[0].split('\0')[1]?.split(' ') || []}
}

async function readTree(open,db,sha) {
  const remote=await openPack(open,'upload')
  if(remote.head!==sha) throw conflict()
  if(!remote.capabilities.includes('filter')) throw Error('Git filtering unavailable')
  remote.stream.write(packet('want '+sha+' no-progress filter\n')+packet('deepen 1\n')+packet('filter blob:none\n')+'0000')
  await remote.lines()
  remote.stream.end(packet('done\n'))
  if(await remote.line()!=='NAK') throw Error('Invalid Git handshake')
  const pack=await remote.readPack()
  const filepath='.git/objects/pack/pack-'+pack.subarray(-20).toString('hex')+'.pack'
  await writeFile(join(db.dir,filepath),pack)
  await git.indexPack({...db,filepath})
  const root=(await git.readTree({...db,oid:sha})).tree
  const child=async (tree,name)=>{
    const entry=tree.find(e=>e.path===name)
    if(!entry) return []
    if(entry.type!=='tree') throw Error('Expected directory')
    return (await git.readTree({...db,oid:entry.oid})).tree
  }
  const docs=await child(root,'docs')
  const media=await child(docs,'media')
  return {root,docs,media}
}

async function commitAlbum(db,trees,sha,update){
  const {root,docs,media}=trees
  const objects=new Set()
  async function put(tree,path,type,value){
    const oid=type==='tree' ? await git.writeTree({...db,tree:value}) : await git.writeBlob({...db,blob:value})
    objects.add(oid)
    const entry={path,type,oid,mode:type==='tree'?'040000':'100644'}
    const i=tree.findIndex(row=>row.path===path)
    if(i<0) tree.push(entry)
    else tree[i]=entry
  }
  for(const file of update.files){
    if(!/^media\/[a-zA-Z0-9_-]+\.webp$/.test(file.path)) throw Error('Unexpected path')
    const name=file.path.slice(6)
    const index=media.findIndex(e=>e.path===name)
    if(file.sha===null){
      if(index<0 || media[index].type!=='blob') throw conflict()
      media.splice(index,1)
    }else{
      if(index>=0) throw conflict()
      await put(media,name,'blob',Buffer.from(file.data,'base64'))
    }
  }
  if(update.files.length){
    if(media.length) await put(docs,'media','tree',media)
    else docs.splice(docs.findIndex(e=>e.path==='media'),1)
  }
  await put(docs,'library.json','blob',Buffer.from(update.content))
  await put(root,'docs','tree',docs)
  const tree=await git.writeTree({...db,tree:root})
  const author={name:'teng78',email:'243075136+teng78@users.noreply.github.com',
    timestamp:Math.floor(Date.now()/1000),timezoneOffset:0}
  const oid=await git.writeCommit({...db,commit:{tree,parent:[sha],message:update.message,author,committer:author}})
  objects.add(tree)
  objects.add(oid)
  const {packfile}=await git.packObjects({...db,oids:[...objects]})
  return {oid,packfile}
}

async function catalog(sha){
  const response=await fetch(`https://raw.githubusercontent.com/${repo}/${sha}/docs/library.json`,{
    signal:AbortSignal.timeout(9000),redirect:'error'
  })
  if(!response.ok) throw Error('Unable to read library')
  return new Uint8Array(await response.arrayBuffer())
}

// Advertising refs is also a write-permission preflight. A read-only request
// sends a flush and never transmits an update command or creates a commit.
export async function repository(open,input,readCatalog=catalog){
  if(input && input.change?.kind!=='gallery') throw new Failure(403,'仅允许修改相册。')
  const remote=await openPack(open,'receive')
  const sha=remote.head
  if(!input) remote.stream.end('0000')
  const dir=await mkdtemp(join(tmpdir(),'album-'))
  try{
    if(input && input.baseSha!==sha) throw conflict()
    const db={dir,fs,cache:{}}
    await git.init(db)
    const [trees,bytes]=await Promise.all([readTree(open,db,sha),readCatalog(sha)])
    if(bytes.length>MB) throw Error('Library too large')
    const old=trees.docs.find(e=>e.path==='library.json')
    if(old?.mode!=='100644' || old.oid!==(await git.hashBlob({object:bytes})).oid) throw conflict()
    const library=parseLibrary(bytes)
    if(!input) return {sha,library}
    const update=await prepareUpdate(library,input.change).catch(err=>{
      if(err.constructor===Error) throw new Failure(400,err.message)
      throw err
    })
    const {oid,packfile}=await commitAlbum(db,trees,sha,update)
    // Git compares the expected parent with the live ref under lock.
    remote.stream.write(packet(sha+' '+oid+' '+ref+'\0report-status\n')+'0000')
    remote.stream.end(Buffer.from(packfile))
    const report=await remote.lines()
    if(report[0]!=='unpack ok' || report[1]!=='ok '+ref) throw conflict()
    return {sha:oid,library:update.next}
  }finally{
    if(!remote.stream.writableEnded) remote.stream.end('0000')
    await rm(dir,{recursive:true,force:true})
  }
}

export const github=(privateKey,input)=>connect(privateKey,open=>repository(open,input))
