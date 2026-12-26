// Only this Node process calls the signed-in GitHub CLI. The browser receives a
// fresh, loopback-only session key, never a GitHub credential.
import { execFile, spawn } from 'node:child_process'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { lstat, realpath, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadLibrary, publish } from './docs/manage/store.js'
import { parseLaunch } from './docs/manage/entry.js'

const launched = process.argv[2] === '--from-blog'
const destination = launched ? parseLaunch(process.argv[3]) :
  {section:['--album','--personal'].includes(process.argv[2]) ? 'album' : ''}

const root = await realpath(fileURLToPath(new URL('./docs/', import.meta.url)))
const owner = 'teng78'
const repo = 'repos/teng78/teng78.github.io'
const session = randomBytes(32).toString('base64url')
const maxBody = 100 * 1024 * 1024
const error = (status, message) => Object.assign(new Error(message), {status})
const loginHelp = '请在终端使用 gh auth login 登录 github.com 的 teng78 账号。'
const apiErrors = {
  401: loginHelp, 403: 'GitHub 拒绝访问，请检查仓库权限和 API 限额。',
  404: '未找到网站内容，请检查 GitHub 账号及仓库。',
  409: '线上版本已更改，请重新载入后再试。',
  422: 'GitHub 未接受本次修改，请重新载入并核对内容。'
}

function callApi(method, endpoint, data) {
  return new Promise((resolve, reject) => {
    const args = ['api', '--hostname', 'github.com', '--method', method, endpoint]
    if (data !== undefined) args.push('--input', '-')
    const child = execFile(process.platform === 'win32' ? 'gh.exe' : 'gh', args, {
      windowsHide: true, timeout: 120000, maxBuffer: 12 * 1024 * 1024,
      env: {...process.env, GH_PROMPT_DISABLED: '1', GH_DEBUG: '', GH_PAGER: 'cat'}
    }, (failure, output, stderr) => {
      if (failure) {
        if (failure.code === 'ENOENT') return reject(error(503, '请安装 GitHub CLI 后重新启动。'))
        const status = Number(stderr.match(/HTTP (\d{3})/)?.[1]) || 502
        return reject(error(status, apiErrors[status] || '无法连接 GitHub，请检查登录状态和网络后重试。'))
      }
      try { resolve(JSON.parse(output)) }
      catch { reject(error(502, '无法读取 GitHub 的响应，请重试。')) }
    })
    // Large payloads travel on stdin. The process callback handles early exits.
    child.stdin?.on('error', () => {})
    child.stdin?.end(data === undefined ? undefined : JSON.stringify(data))
  })
}

// Retry a dropped connection while reading the library. Never replay a write.
async function api(method, endpoint, data) {
  try { return await callApi(method, endpoint, data) }
  catch (err) {
    if (method !== 'GET' || err.status !== 502) throw err
    return callApi(method, endpoint, data)
  }
}

const allowed = {
  GET: /^\/(?:git\/ref\/heads\/main|git\/commits\/[0-9a-f]{40}|contents\/docs\/library\.json\?ref=[0-9a-f]{40})$/,
  POST: /^\/git\/(blobs|trees|commits)$/,
  PATCH: /^\/git\/refs\/heads\/main$/
}
function request(method, route, data) {
  if (!allowed[method]?.test(route) || (method === 'PATCH' && data?.force)) {
    throw error(403, '仅允许同步本站影像和随笔。')
  }
  return api(method, repo + route, data)
}

function json(res, status, body) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'})
  res.end(JSON.stringify(body))
}

async function parse(req, limit) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw error(415, '请求格式应为 JSON。')
  }
  const tooBig = () => error(413, '本次请求太大，请分批操作。')
  if (Number(req.headers['content-length']) > limit) throw tooBig()
  const parts = []
  let size = 0
  for await (const buf of req.iterator({destroyOnReturn: false})) {
    size += buf.length
    if (size > limit) throw tooBig()
    parts.push(buf)
  }
  let body
  try { body = JSON.parse(Buffer.concat(parts).toString()) } catch {}
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw error(400, '请求内容无效。')
  return body
}

let busy = false
let lastUse = Date.now()
async function ownerAction(req, res) {
  const save = req.url === '/__owner/publish'
  const exit = req.url === '/__owner/exit'
  if (!save && !exit && req.url !== '/__owner/load') throw error(404, '没有此操作。')
  const supplied = Buffer.from(req.headers['x-owner-key'] || '')
  if (req.headers.origin !== origin || supplied.length !== session.length ||
      !timingSafeEqual(supplied, Buffer.from(session))) {
    throw error(403, '请从本机管理入口重新打开。')
  }
  if (busy) throw error(409, '另一个操作正在进行，请稍后重试。')
  lastUse = Date.now()
  if (exit) {
    json(res, 200, {})
    server.close()
    return
  }
  busy = true
  try {
    const {baseSha, change} = await parse(req, save ? maxBody : 2048)
    if (save && (typeof baseSha !== 'string' || !/^[0-9a-f]{40}$/.test(baseSha) ||
        !['gallery', 'posts', 'writing'].includes(change?.kind))) throw error(400, '请核对提交的版本和分类。')
    if ((await api('GET', 'user')).login !== owner) throw error(403, loginHelp)
    const result = save ? await publish(request, baseSha, change) : await loadLibrary(request)
    json(res, 200, result)
  } finally { busy = false }
}

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon'
}
async function serveFile(req, res) {
  const missing = () => error(404, '没有找到页面。')
  let route
  try { route = decodeURIComponent(req.url.split('?')[0]) } catch { throw missing() }
  if (!route.startsWith('/') || /[\\:\x00-\x1f]/.test(route)) throw missing()
  if (route.endsWith('/')) route += 'index.html'
  const mime = types[path.extname(route).toLowerCase()]
  if (!mime) throw missing()
  try {
    let current = root
    for (const name of route.slice(1).split('/')) {
      if (!name || name.startsWith('.') || /[. ]$/.test(name)) throw missing()
      current = path.join(current, name)
      if ((await lstat(current)).isSymbolicLink()) throw missing()
    }
    const file = await realpath(current)
    if (!file.startsWith(root + path.sep) || !(await lstat(file)).isFile()) throw missing()
    const bytes = req.method === 'HEAD' ? undefined : await readFile(file)
    res.writeHead(200, {'Content-Type': mime})
    res.end(bytes)
  } catch { throw missing() }
}

let origin
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'; object-src 'none'")
  try {
    if ('http://' + req.headers.host !== origin) throw error(403, '请使用本机管理入口。')
    if (req.method === 'POST') return await ownerAction(req, res)
    if (!['GET', 'HEAD'].includes(req.method)) throw error(405, '请求方式无效。')
    await serveFile(req, res)
  } catch (err) {
    req.resume()
    const status = err.status >= 400 && err.status <= 599 ? err.status : 400
    json(res, status, {error: err.message || '操作未完成，请稍后重试。'})
  }
})

server.listen(0, '127.0.0.1', () => {
  origin = 'http://127.0.0.1:' + server.address().port
  const params = new URLSearchParams({local:session})
  if (destination.section) params.set('section',destination.section)
  if (destination.city) params.set('city',destination.city)
  const link = origin + '/manage/#' + params
  if (launched) {
    setInterval(() => {
      if (!busy && Date.now() - lastUse > 45 * 60 * 1000) server.close()
    },60000).unref()
  }
  if (!launched && process.argv.includes('--no-open')) console.log(link)
  else {
    const [program, ...args] = process.platform === 'win32'
      ? ['rundll32.exe', 'url.dll,FileProtocolHandler', link]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', link]
    const browser = spawn(program, args, {windowsHide: true, detached: true, stdio: 'ignore'})
    function failed() {
      console.error('浏览器打开失败，请检查默认浏览器后重新启动。')
      server.close()
      process.exitCode = 1
    }
    browser.once('error', failed)
    browser.once('exit', code => { if (code) failed() })
    browser.unref()
  }
  console.log('本机管理已启动。请勿分享本机地址。按 Ctrl+C 或关闭本窗口即可停止。')
})
