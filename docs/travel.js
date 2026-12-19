// The map, city covers and photo viewer use the same records as the albums.
function renderTravel(board, photos, {esc, url, icon, open, albums, view, albumInfo, suggestion}) {
  const paths = {
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
    timeline:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
    cities:'M12 22S4.5 15 4.5 9.5a7.5 7.5 0 1 1 15 0C19.5 15 12 22 12 22zM15 9.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    star:'M12 2Q11 11 3 12q8 1 9 10 1-9 9-10-8-1-9-10ZM19 2v5m-2.5-2.5h5',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 6l-3 8-7 4 3-8Z'
  }
  const mark = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`
  const atlasViews = {map:'地图', timeline:'时间轴', cities:'城市'}
  const href = key => key === 'map' ? '#personal' : '#personal?view=' + key
  const groups = new Map()
  // Undated images keep the gallery order. Never infer a visit from an upload date.
  const ordered = photos.slice().sort((a,b) => (b.taken || '').localeCompare(a.taken || ''))
  const located = ordered.filter(({pin}) => pin?.city && [pin.x,pin.y].every(n=>Number.isFinite(n) && n>=0 && n<=100))
  for (const photo of located) {
    const {city} = photo.pin
    if (!groups.has(city)) groups.set(city, [])
    groups.get(city).push(photo)
  }
  const stops = [...groups.values()].map(group => group[0])
  const years = new Map()
  for (const g of located) {
    const year = g.taken?.slice(0,4) || '未标日期'
    if (!years.has(year)) years.set(year, new Map())
    if (!years.get(year).has(g.pin.city)) years.get(year).set(g.pin.city, g)
  }
  const dates = [...years.keys()].filter(year => year !== '未标日期')
  const period = [...new Set([dates.at(-1),dates[0]])].filter(Boolean).join(' — ')
  const thumb = g => `<img loading="lazy" src="${url(g.thumb || g.src)}" alt="">`
  const number = n => String(n).padStart(2,'0')
  const city = g => esc(g.pin.city)
  const tagline = text => `<span class="atlas-caption">${esc(text)}</span>`
  const sidebar = `<aside class="atlas-rail" aria-label="个人精选">
    <div class="atlas-name">${mark('compass')}<span>Map of My Journey<small>我的旅行足迹</small></span></div>
    <div class="atlas-links" role="group" aria-label="旅行视图">${Object.entries(atlasViews).map(([key,label])=>
      `<a href="${href(key)}" data-view="${key}">${mark(key)}${label}</a>`).join('')}</div>
    <div class="atlas-signature">${mark('star')}山川湖海，<br>都是写给时间的信。</div>
  </aside>`

  function covers(entries,year) {
    return `<div class="atlas-grid">${entries.map((g,i) => `<button type="button" class="city-card" data-city="${city(g)}">
      ${thumb(g)}<small>${number(i+1)}</small><strong>${city(g)}</strong>
      <span>${g.taken ? esc(g.taken) + ' · ' : ''}${cityPhotos(g.pin.city,year).length} 张照片</span>
    </button>`).join('')}</div>`
  }
  function cityPhotos(name, year) {
    const group = groups.get(name)
    return year ? group.filter(g => (g.taken?.slice(0,4) || '未标日期') === year) : group
  }
  function folders() {
    return `<div class="atlas-grid">${[...albums].map(([name,group]) => `<button type="button" class="album-folder" data-album="${esc(name)}">
      ${thumb(group[0])}<strong>${esc(name)}</strong><span>${albumInfo(group)}</span></button>`).join('')}</div>`
  }
  function collection(mode) {
    const [caption,title,description] = mode === 'cities'
      ? ['Cities','走过的城市','按最近到访的日期排列。']
      : ['Journey timeline','旅行时间轴','沿着时间，重走来时的路。']
    const content = mode === 'cities' ? stops.length && covers(stops) : [...years].map(([year,entries])=>
      `<section class="atlas-year" data-year="${esc(year)}"><h2>${esc(year)}</h2>${covers([...entries.values()],year)}</section>`).join('')
    return `<section class="atlas-collection">
      <header><div>${tagline(caption)}<h1>${title}</h1><p>${description}</p></div></header>
      ${content}
    </section>`
  }
  function strip() {
    // Keep one representative per city on the compact strip, and all years in the timeline.
    const rows = new Map()
    for (const g of stops) {
      const year = g.taken?.slice(0,4) || '未标日期'
      if (!rows.has(year)) rows.set(year, [])
      rows.get(year).push(g)
    }
    return `<section class="atlas-strip">
      <div>${tagline('My footprints')}<h2>我的足迹</h2></div>
      <div class="atlas-reel">${[...rows].map(([year,entries])=>
        `<div class="reel-year"><b>${esc(year)}</b><div>${entries.map(g=>
          `<button type="button" class="city-preview" data-city="${city(g)}">${thumb(g)}<span>${city(g)}</span></button>`).join('')}</div></div>`).join('')}</div>
      <a href="${href('timeline')}">时间轴 ${icon('arrow')}</a>
    </section>`
  }
  function mapScene() {
    const points = stops.map(({pin}) => pin.x + ',' + pin.y).join(' ')
    const pins = stops.map(({pin})=>`<button type="button" class="city-pin" data-city="${esc(pin.city)}"
      style="left:${pin.x}%;top:${pin.y}%" aria-label="查看${esc(pin.city)}的 ${groups.get(pin.city).length} 张照片">
      <span>${esc(pin.city)}</span></button>`).join('')
    return `<div class="atlas-stage">
      <div class="atlas-map">
        <div class="atlas-heading">${tagline('My travel atlas')}<p>走过的地方，都在发光</p></div>
        <div class="pin-map">
          <img src="assets/travel-map.svg" width="1200" height="1000" alt="中国旅行地图">
          <svg class="map-threads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline vector-effect="non-scaling-stroke" points="${points}"/>
          </svg>${pins}
        </div>
        <div class="atlas-intro">${tagline(period ? 'Journey · ' + period : 'My journey')}
          <h1>探索世界，<br>收藏所有的美好</h1><p>点开城市，看沿途的照片。</p>
        </div>
      </div>
      <form class="city-search" role="search">
        <label>${mark('search')}<input type="search" aria-label="搜索城市" placeholder="搜索城市" maxlength="40" autocomplete="off"></label>
        <button aria-label="查找城市">${icon('arrow')}</button>
        <div class="city-results" hidden></div>
      </form>
      ${strip()}
    </div>
    ${albums.size ? `<section class="atlas-shelf"><h2>个人相册</h2>${folders()}</section>` : ''}`
  }
  if (!stops.length) {
    board.classList.add('unmapped')
    const intro = albums.size ? '这里收藏着日常照片。' : '还没有公开的旅行照片。'
    const link = suggestion || `<a class="text-link" href="#posts">读一篇随笔 ${icon('arrow')}</a>`
    board.innerHTML = `<div class="atlas-views" data-view="map"><div class="atlas-main first-view">
      <div class="pin-map"><img src="assets/travel-map.svg" width="1200" height="1000" alt="旅行地图"></div>
      <div class="first-copy"><h1>旅行与日常</h1><p>${intro}${!albums.size && suggestion ? '<br>先去看看画里的风景吧。' : ''}</p>
        ${albums.size ? folders() : link}
      </div>
    </div></div>`
    return {show(){window.scrollTo(0,0)},destroy(){}}
  }
  board.innerHTML = sidebar + '<div class="atlas-views"></div>'
  const panel = board.querySelector('.atlas-views')
  const rail = board.querySelector('.atlas-links')
  const links = [...rail.children]
  const pages = new Map()
  let mapControls
  // Keep the rail, landscape and previously loaded thumbnails in place. Only
  // the current view belongs in the document and the keyboard tab order.
  function show(nextView, initial = false) {
    const mode = Object.hasOwn(atlasViews,nextView) ? nextView : 'map'
    const current = links.find(a => a.dataset.view === mode)
    if (panel.dataset.view !== mode) {
      mapControls?.reset()
      for (const link of links) link.removeAttribute('aria-current')
      current.setAttribute('aria-current','page')
      rail.parentElement.style.setProperty('--stop', links.indexOf(current))
      if (!initial) panel.dataset.change = ''
      panel.dataset.view = mode
      if (!pages.has(mode)) {
        const page = document.createElement('div')
        page.className = 'atlas-main'
        page.innerHTML = mode === 'map' ? mapScene() : collection(mode)
        pages.set(mode,page)
      }
      panel.replaceChildren(pages.get(mode))
      if (mode === 'map') mapControls ??= bindTravelMap(panel.firstElementChild,{groups,stops,open,esc})
    }
    if (!initial) {
      window.scrollTo({top:0,behavior:'instant'})
      current.focus({preventScroll:true})
    }
  }
  rail.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const index = links.indexOf(event.target)
    const next = {ArrowLeft:index-1,ArrowUp:index-1,ArrowRight:index+1,ArrowDown:index+1,Home:0,End:links.length-1}[event.key]
    if (next === undefined) return
    event.preventDefault()
    links[(next + links.length) % links.length].focus()
  }
  board.onclick = event => {
    const button = event.target.closest('[data-city]')
    if (button) open(cityPhotos(button.dataset.city, button.closest('[data-year]')?.dataset.year))
  }
  show(view,true)
  return {show,destroy() {
    mapControls?.destroy()
    pages.clear()
  }}
}

function bindTravelMap(board, {groups,stops,open,esc}) {
  const $ = selector => board.querySelector(selector)
  const map = $('.pin-map')
  const pins = [...board.querySelectorAll('.city-pin')]
  const byCity = new Map(pins.map(pin => [pin.dataset.city,[pin]]))
  for (const preview of board.querySelectorAll('.city-preview')) byCity.get(preview.dataset.city).push(preview)
  const search = $('.city-search'), input = $('input'), results = $('.city-results')
  const names = [...groups.keys()]
  function reset() {
    results.hidden = true
    input.value = ''
  }
  function choose(name) {
    if (groups.has(name)) {
      reset()
      open(groups.get(name))
      return
    }
    results.textContent = '这座城市还没有公开的照片。'
    results.hidden = false
  }
  function suggest() {
    const key = input.value.trim().replace(/市$/, '')
    const matches = names.filter(name => name.includes(key))
    if (matches.includes(key)) matches.unshift(...matches.splice(matches.indexOf(key),1))
    results.innerHTML = matches.slice(0,6).map(name=>`<button type="button" data-place="${esc(name)}">
      ${esc(name)}<small>${groups.get(name).length} 张照片</small></button>`).join('') || '没有找到相关城市。'
    results.hidden = false
  }
  input.oninput = input.onfocus = suggest
  map.onclick = reset
  search.onsubmit = e => {
    e.preventDefault()
    if (!input.value.trim()) return input.focus()
    choose(results.querySelector('[data-place]')?.dataset.place || input.value.trim())
  }
  results.onclick = e => {
    const button = e.target.closest('button')
    if (button?.dataset.place) choose(button.dataset.place)
    else if (button) reset()
  }
  search.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); reset(); input.blur() }
    if (!['ArrowUp','ArrowDown'].includes(e.key)) return
    const choices = [input, ...results.querySelectorAll('button,a')]
    e.preventDefault()
    choices[(choices.indexOf(e.target) + (e.key==='ArrowDown' ? 1 : -1) + choices.length)%choices.length].focus()
  }
  const outside = event => {
    if (!results.hidden && !search.contains(event.target)) reset()
  }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)

  // Try positions for nearby labels while keeping each point on its actual city.
  function labelPins() {
    const w = map.clientWidth, h = map.clientHeight
    if (!w) return
    const coords = stops.map(({pin})=>[w*pin.x/100,h*pin.y/100])
    const boxes = coords.map(([x,y])=>[x-6,y-6,x+6,y+6])
    const labels = pins.map(button => {
      const name = button.firstElementChild
      return {name,width:name.offsetWidth,height:name.offsetHeight}
    })
    labels.forEach(({name,width,height},i) => {
      const [x,y] = coords[i]
      const offsets = [[9,-height/2],[-width-9,-height/2],[-width/2,-height-8],[-width/2,8]]
      const placed = offsets.find(([dx,dy])=>{
        const l=x+dx, t=y+dy, r=l+width, b=t+height
        if (l<0 || r>w || boxes.some(([a,b0,c,d])=>l<c && r>a && t<d && b>b0)) return false
        boxes.push([l-2,t-1,r+2,b+1])
        return true
      })
      const [dx,dy] = placed || offsets[0]
      name.style.transform = `translate(${dx}px,${dy}px)`
      name.classList.toggle('crowded', !placed)
    })
  }
  const observer = new ResizeObserver(labelPins)
  observer.observe(map)
  document.fonts.ready.then(labelPins)
  let lit
  function highlight(event) {
    const stop = event?.target.closest('[data-city],[data-place]')?.dataset
    const pair = byCity.get(stop?.city || stop?.place)
    if (pair === lit) return
    lit?.forEach(el=>el.classList.remove('lit'))
    pair?.forEach(el=>el.classList.add('lit'))
    lit = pair
  }
  board.addEventListener('pointerover', highlight)
  board.addEventListener('pointerleave', () => highlight())
  board.addEventListener('focusin', highlight)
  board.addEventListener('focusout', () => highlight())
  return {reset() {
    reset()
    highlight()
  },destroy() {
    observer.disconnect()
    document.removeEventListener('pointerdown', outside)
    document.removeEventListener('focusin', outside)
  }}
}
