import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {Duplex} from 'node:stream'
import {join} from 'node:path'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {repository} from '../lib/git.mjs'

const image='UklGRhwAAABXRUJQVlA4TA8AAAAvAUAAAAdQwMz+ByKi/wEA'
const thumb='UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQ//73v/+BiOh/AAA='
const photo={type:'照片',album:'海边',title:'浪',image,thumb}

test('real Git upload and receive in an isolated temporary repository',async t=>{
  const cwd=await mkdtemp(join(tmpdir(),'album-test-'))
  const children=[]
  t.after(async()=>{
    await Promise.all(children)
    await rm(cwd,{recursive:true,force:true,maxRetries:3})
  })
  const git=(...args)=>execFileSync('git',args,{cwd,stdio:['ignore','pipe','pipe']})
  git('init','-b','main')
  git('config','uploadpack.allowFilter','true')
  git('config','receive.denyCurrentBranch','ignore')
  git('config','core.autocrlf','false')
  await mkdir(join(cwd,'docs'))
  const library={gallery:[],posts:[{id:'test',title:'测试',file:'posts/test.md'}],writing:{bio:'不变'}}
  await writeFile(join(cwd,'docs','library.json'),JSON.stringify(library))
  await writeFile(join(cwd,'docs','index.html'),'unchanged')
  await writeFile(join(cwd,'README.md'),'unchanged')
  git('add','.')
  git('-c','user.name=Test','-c','user.email=test@example.org','-c','commit.gpgSign=false','commit','-m','fixture')
  const open=service=>{
    const child=spawn('git',[service+'-pack','.'],{cwd,stdio:['pipe','pipe','ignore'],windowsHide:true})
    children.push(new Promise(resolve=>child.once('close',resolve)))
    return Duplex.from({readable:child.stdout,writable:child.stdin})
  }
  const run=(baseSha,change)=>repository(open,change && {baseSha,change},sha=>git('show',sha+':docs/library.json'))
  const head=()=>git('rev-parse','main').toString().trim()
  const first=head()
  assert.deepEqual(await run(),{sha:first,library})
  await assert.rejects(run(first,{kind:'posts',remove:['test']}),{status:403})
  await assert.rejects(run(first,{kind:'gallery',add:[{...photo,path:'../README.md'}]}),{status:400})
  assert.equal(head(),first)
  const added=await run(first,{kind:'gallery',add:[photo]})
  assert.equal(head(),added.sha)
  const [{id,src,thumb:small}]=added.library.gallery
  assert.equal(git('show','main:docs/'+src).toString('base64'),image)
  assert.equal(git('show','main:docs/'+small).toString('base64'),thumb)
  await assert.rejects(run(first,{kind:'gallery',remove:[id]}),{status:409})
  await assert.rejects(run(head(),{kind:'gallery',add:[photo]}),{status:400})
  const moved=await run(head(),{kind:'gallery',move:{ids:[id],album:'冬天'}})
  const edited=await run(moved.sha,{kind:'gallery',edit:{ids:[id],place:'三亚'}})
  assert.equal(edited.library.gallery[0].album,'冬天')
  assert.equal(edited.library.gallery[0].place,'三亚')
  const removed=await run(edited.sha,{kind:'gallery',remove:[id]})
  assert.deepEqual(removed.library,library)
  assert.deepEqual(JSON.parse(git('show','main:docs/library.json')),library)
  assert.equal(git('diff','--name-only',first,'main').toString().trim(),'docs/library.json')
  git('fsck','--strict')
})
