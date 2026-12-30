// With the local docs server running, render the WebGL poses used as posters.
// node tools/render-projects.cjs [output directory]
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const path=require('node:path')
const output=path.resolve(process.argv[2] || 'local/repo-qa/renders')
;(async()=>{
  fs.mkdirSync(output,{recursive:true})
  const browser=await chromium.launch({channel:'chrome'})
  try {
    const page=await browser.newPage()
    await page.route('**/favicon.ico',route=>route.fulfill({status:204}))
    page.on('console',msg=>{ if(msg.type()==='error') console.error(msg.text()) })
    await page.goto('http://127.0.0.1:55125/assets/cape-pixels.png')
    const poses=await page.evaluate(async()=>{
      const worker=new Worker('/workstation.js')
      const posters={}
      for(const [id,width,still,second] of [
        ['fpga',900,'nexys','nexys-off'], ['graph',600,'nodes','nodes-path'],
        ['submitready',600,'keycaps','shift-down'], ['ics',1200,'workstation','terminal'],
        ['repnote',900,'dumbbell','dumbbell-loaded']
      ]) {
        for(const active of [false,true]){
          const bitmap=await new Promise((resolve,reject)=>{
            worker.onmessage=({data})=>data.bitmap ? resolve(data.bitmap) : reject(new Error('Cannot render '+id))
            worker.onerror=event=>reject(new Error(event.message))
            worker.postMessage({id,angle:0,active,width})
          })
          const canvas=document.createElement('canvas')
          const cropped=id==='ics' && active
          canvas.width=cropped ? 408 : bitmap.width
          canvas.height=cropped ? 384 : bitmap.height
          canvas.getContext('2d').drawImage(bitmap,cropped?-368:0,cropped?-113:0)
          bitmap.close()
          posters[active ? second : still]=canvas.toDataURL('image/webp',cropped?.97:.95).split(',')[1]
        }
      }
      worker.terminate()
      return posters
    })
    for(const [name,raw] of Object.entries(poses)){
      const buffer=Buffer.from(raw,'base64')
      fs.writeFileSync(path.join(output,name+'.webp'),buffer)
      console.log(name,buffer.length)
    }
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
