// Refresh static URLs before publishing. The site itself needs no build or runtime.
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import {postFeed} from '../docs/manage/store.js'

const docs = new URL('../docs/', import.meta.url)
const {posts} = JSON.parse(readFileSync(new URL('library.json', docs),'utf8'))
writeFileSync(new URL('feed.xml', docs),postFeed(posts))
const version = file => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0,10)
function refresh(name, pattern) {
  const file = new URL(name, docs)
  const before = readFileSync(file,'utf8')
  const after = before.replace(pattern, (_,prefix,path) => prefix+path+'?v='+version(new URL(path,file)))
  if (before !== after) writeFileSync(file,after)
}
// Update dependencies before fingerprinting their importers.
refresh('style.css', /(url\()(assets\/[\w-]+\.woff2)(?:\?v=[a-f\d]+)?(?=\))/g)
refresh('content.js', /("model":\s*")(assets\/[\w-]+\.webp)(?:\?v=[a-f\d]+)?(?=")/g)
refresh('sections.js', /(second:')(assets\/[\w-]+\.webp)(?:\?v=[a-f\d]+)?(?=')/g)
refresh('workstation.js', /(importScripts\(')(miniatures\.js)(?:\?v=[a-f\d]+)?(?=')/g)
refresh('sections.js', /(new Worker\(')(workstation\.js)(?:\?v=[a-f\d]+)?(?=')/g)
refresh('night-sky.js', /(const source = ')(\.\/night-layers\.js)(?:\?v=[a-f\d]+)?(?=')/g)
for (const name of ['manage/import.js','manage/admin.js']) {
  refresh(name, /(from ')(\.\/[\w-]+\.js)(?:\?v=[a-f\d]+)?(?=')/g)
}
for (const name of ['index.html','manage/index.html']) {
  refresh(name, /((?:src|href)=")([\w./-]+\.(?:js|css|woff2))(?:\?v=[a-f\d]+)?(?=")/g)
}
