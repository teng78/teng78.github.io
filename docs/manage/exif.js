// Read only the camera make/model and the local calendar date. The image
// itself is re-encoded from pixels, so no original metadata is uploaded.
export async function photoInfo(file) {
  try {
    const data = new DataView(await file.slice(0, 1024 * 1024).arrayBuffer())
    const is = (i, text) => [...text].every((ch,j) => data.getUint8(i+j) === ch.charCodeAt(0))
    const exif = 'Exif\0\0'
    if (data.getUint16(0) === 0xffd8) {
      for (let i = 2; i + 10 < data.byteLength && data.getUint8(i) === 255;) {
        const marker = data.getUint8(i+1), length = data.getUint16(i+2)
        if (marker === 0xda || marker === 0xd9 || length < 2) break
        if (marker === 0xe1 && is(i+4,exif)) return tiff(data,i+10)
        i += length + 2
      }
    } else if (is(1,'PNG') || is(8,'WEBP')) {
      const webp = is(8,'WEBP')
      for (let i = webp ? 12 : 8; i + 8 < data.byteLength;) {
        if (is(webp ? i : i+4, webp ? 'EXIF' : 'eXIf')) {
          return tiff(data,i+8+(is(i+8,exif) ? 6 : 0))
        }
        const length = data.getUint32(webp ? i+4 : i,webp)
        i += length + (webp ? 8 + length%2 : 12)
      }
    }
  } catch { /* Truncated or malformed EXIF never prevents an upload. */ }
  return {}
}

function tiff(data, start) {
  const order = data.getUint16(start)
  if (![0x4949,0x4d4d].includes(order)) return {}
  const le = order === 0x4949
  const short = i => data.getUint16(start+i,le)
  const long = i => data.getUint32(start+i,le)
  if (short(2) !== 42) return {}
  function directory(offset, tags) {
    const result = {}
    if (!offset) return result
    const count = Math.min(short(offset),512)
    for (let i=0; i<count; i++) {
      const field = offset + 2 + i*12
      const tag = short(field), type = short(field+2), size = long(field+4)
      if (!tags.includes(tag)) continue
      if (tag === 0x8769 && type === 4 && size === 1) result[tag] = long(field+8)
      if (type !== 2 || !size || size > 256) continue
      const pos = start + (size <= 4 ? field+8 : long(field+8))
      const bytes = new Uint8Array(data.buffer,pos,size)
      result[tag] = new TextDecoder().decode(bytes).split('\0')[0].replace(/[\x00-\x1f\x7f]/g,'').trim()
    }
    return result
  }
  const main = directory(long(4), [0x10f,0x110,0x8769])
  const details = directory(main[0x8769], [0x9003,0x9004])
  const make = main[0x10f], model = main[0x110]
  const camera = model && make && !model.toLowerCase().startsWith(make.toLowerCase()) ? make+' '+model : model || make
  const date = (details[0x9003] || details[0x9004] || '').slice(0,10).replaceAll(':','-')
  const info = {}
  if (camera) info.camera = camera.slice(0,80)
  if (/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0,10) === date) info.taken = date
  return info
}
