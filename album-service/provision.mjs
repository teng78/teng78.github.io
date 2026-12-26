// Run locally, in a private terminal, with the Netlify CLI's bin/run.js path.
// No keys, password, or GitHub token are written to the project.
import {stdin,stderr} from 'node:process'
import {emitKeypressEvents} from 'node:readline'
import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {delimiter,resolve} from 'node:path'
import ssh2 from 'ssh2'
import {lockKey,unlockKey} from './lib/access.mjs'

async function prompt(){
  if(!stdin.isTTY) throw Error('请在本机终端内运行。')
  emitKeypressEvents(stdin)
  stdin.setRawMode(true)
  stdin.resume()
  stderr.write('请输入新的相册密码（隐藏输入）\n')
  try{
    return await new Promise((resolve,reject)=>{
      let value=''
      function onKey(text,event){
        if(event.ctrl&&event.name==='c'){
          stdin.off('keypress',onKey)
          reject(Error('已取消。'))
        }else if(event.name==='return'||event.name==='enter'){
          stdin.off('keypress',onKey)
          resolve(value)
        }else if(event.name==='backspace'){
          value=Array.from(value).slice(0,-1).join('')
        }else if(text&&!event.ctrl&&!event.meta&&!/[\x00-\x1f\x7f]/.test(text)){
          value+=text
        }
      }
      stdin.on('keypress',onKey)
    })
  }finally{
    stdin.setRawMode(false)
    stdin.pause()
  }
}

async function main(){
  const cli=process.argv[2] || process.env.PATH.split(delimiter)
    .map(dir=>resolve(dir,'../netlify-cli/bin/run.js')).find(file=>existsSync(file))
  if(!cli||!existsSync(cli)) throw Error('请传入 Netlify CLI 的 bin/run.js 路径。')
  const password=await prompt()
  if(password.length<10 || Buffer.byteLength(password)>256) throw Error('密码长度应至少为 10 个字符，最多 256 字节。')
  const pair=ssh2.utils.generateKeyPairSync('ed25519')
  const lock=await lockKey(password,pair.private)
  if((await unlockKey(password,lock)).toString()!==pair.private) throw Error('无法校验密钥。')
  // The free plan supports a production-only variable across scopes. This
  // dedicated site has no linked Git builds, and only ciphertext goes here.
  const run=(...args)=>spawnSync(process.execPath,[cli,...args,'--site','teng78-album','--context','production'],
    {encoding:'utf8',windowsHide:true,timeout:90000})
  const result=run('env:set','ALBUM_LOCK',lock,'--force','--json')
  const check=run('env:get','ALBUM_LOCK','--scope','functions')
  if(result.status!==0||check.status!==0||check.stdout.trim()!==lock){
    throw Error('未能确认 Netlify 生产环境配置，未注册写入密钥。')
  }
  const title='L album publisher '+new Date().toISOString().slice(0,16)+' UTC'
  const registration=spawnSync('gh',['api','repos/teng78/teng78.github.io/keys','--method','POST',
    '--input','-','--jq','.id'],{
    input:JSON.stringify({title,key:pair.public,read_only:false}),encoding:'utf8',windowsHide:true,timeout:45000
  })
  if(registration.status!==0) throw Error('未能添加 GitHub 部署密钥，请检查仓库管理权限。')
  stderr.write('已加密配置，仅注册了新公钥。部署密钥编号 '+registration.stdout.trim()+'。请部署服务并验证登录。\n')
}
main().catch(error=>{stderr.write(error.message+'\n');process.exitCode=1})
