// The album service accepts only photo changes. Keep the session in this
// tab, out of URLs, cookies and browser storage.
const endpoint='https://teng78-album.netlify.app/album/'
const partSize=3*1024*1024
export function albumClient(){
  let session=''
  async function send(action,data={},part=''){
    const headers={'Content-Type':part?'application/octet-stream':'application/json'}
    if(session) headers.Authorization='Bearer '+session
    if(part) headers['X-Album-Part']=part
    let response
    try{
      response=await fetch(endpoint+action,{
        method:'POST',headers,body:part ? data : JSON.stringify(data),
        credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
        signal:AbortSignal.timeout(action==='exit'?6000:90000)
      })
    }catch{
      throw new Error(action==='publish'?'未收到发布结果，请重新载入核对后再试。':'无法连接相册服务，请检查网络后重试。')
    }
    const result=await response.json().catch(()=>null)
    if(!response.ok||!result){
      const message=response.status===429?'尝试次数过多，请稍后再试。':'相册服务暂时不可用，请稍后重试。'
      throw Object.assign(Error(result?.error||message),{status:response.status})
    }
    return result
  }
  return {
    async login(password){
      const {session:token,sha,library}=await send('login',{password})
      if(!token || !sha || !Array.isArray(library?.gallery)) throw Error('未能读取相册，请稍后重试。')
      session=token
      return {sha,library}
    },
    load:()=>send('load'),
    async publish(baseSha,change,progress){
      if(change.kind!=='gallery') throw Error('此密码仅能管理相册。')
      const data={baseSha,change}
      const bytes=new TextEncoder().encode(JSON.stringify(data))
      if(bytes.length<=partSize) return send('publish',data)
      const parts=Math.ceil(bytes.length/partSize)
      if(parts>16) throw Error('处理后的文件过大，请分批发布。')
      const batch=crypto.randomUUID().replaceAll('-','')
      for(let i=0;i<parts;i++){
        progress('正在上传照片数据 '+(i+1)+' / '+parts+'…')
        await send('part',bytes.subarray(i*partSize,(i+1)*partSize),batch+'/'+i)
      }
      progress('正在核对照片并发布…')
      return send('publish',{batch,parts})
    },
    async exit(){
      try{if(session) await send('exit')}
      finally{session=''}
    }
  }
}
