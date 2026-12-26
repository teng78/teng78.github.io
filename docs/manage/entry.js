// A link may choose a view and prefill a city. It cannot supply files or run an edit.
export function selectionFrom(section, city) {
  if (section === 'personal' || section === 'gallery') section = 'album'
  const name = ['album','posts'].includes(section) ? section : ''
  city = city?.trim()
  const place = name === 'album' && city && /^[^\u0000-\u001f\u007f]{1,40}$/.test(city) ? city : ''
  return {section:name, city:place}
}

export function desktopLink({section,city}) {
  const link = new URL('teng78-blog://manage/' + section)
  if (city) link.searchParams.set('city', city)
  return link.href
}

export function parseLaunch(raw) {
  if (typeof raw !== 'string' || raw.length > 1024 || /["\\\s]/.test(raw)) throw Error('无效的管理入口。')
  const link = new URL(raw)
  const section = link.pathname.slice(1)
  const target = selectionFrom(section,link.searchParams.get('city'))
  if (link.protocol !== 'teng78-blog:' || link.host !== 'manage' || link.username || link.password ||
      link.hash || link.pathname !== '/' + section || (section && !target.section) ||
      [...link.searchParams].some(([key,value]) => key !== 'city' || !target.city || value !== target.city)) {
    throw Error('仅支持打开本站的内容管理页。')
  }
  return target
}
