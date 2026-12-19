// The map, city covers and photo viewer use the same records as the albums.
function renderTravel(board, photos, {esc, url, icon, open, albums, view}) {
  const paths = {
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
    timeline:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
    cities:'M12 22S4.5 15 4.5 9.5a7.5 7.5 0 1 1 15 0C19.5 15 12 22 12 22zM15 9.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    star:'M12 2Q11 11 3 12q8 1 9 10 1-9 9-10-8-1-9-10ZM19 2v5m-2.5-2.5h5',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    plus:'M12 4v16M4 12h16',
    compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 6l-3 8-7 4 3-8Z'
  }
  const mark = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`
  const atlasViews = {map:'地图', timeline:'时间轴', cities:'城市'}
  const href = key => key === 'map' ? '#personal' : '#personal?view=' + key
  const add = `<a class="add-city" href="#personal?view=add">${mark('plus')}添加城市</a>`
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
    <a class="atlas-edit" href="manage/#personal" title="上传、删除和整理照片">${mark('camera')}管理照片</a>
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
      ${thumb(group[0])}<strong>${esc(name)}</strong><span>${group.length} 张照片</span></button>`).join('')}</div>`
  }
  function collection(mode) {
    const [caption,title,description] = mode === 'cities'
      ? ['Cities','走过的城市','按最近到访的日期排列。']
      : ['Journey timeline','旅行时间轴','沿着时间，重走来时的路。']
    const content = mode === 'cities' ? stops.length && covers(stops) : [...years].map(([year,entries])=>
      `<section class="atlas-year" data-year="${esc(year)}"><h2>${esc(year)}</h2>${covers([...entries.values()],year)}</section>`).join('')
    return `<section class="atlas-collection">
      <header><div>${tagline(caption)}<h1>${title}</h1><p>${description}</p></div>${add}</header>
      ${content || `<div class="atlas-blank">${mark('camera')}<p>上传旅行照，选好城市，就能在这里见到它。</p></div>`}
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
          `<button type="button" class="city-preview" data-city="${city(g)}">${thumb(g)}<span>${city(g)}</span></button>`).join('')}</div></div>`).join('')
          || '<div class="reel-start">第一站，你想从哪里开始？</div>'}</div>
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
        <div class="atlas-heading">${tagline('My private atlas')}<p>走过的地方，都在发光</p></div>
        <div class="pin-map">
          <img src="assets/travel-map.svg" width="1200" height="1000" alt="中国旅行地图">
          <svg class="map-threads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline vector-effect="non-scaling-stroke" points="${points}"/>
          </svg>${pins}
          <i class="trial-pin" hidden></i>
        </div>
        <div class="atlas-intro">${tagline(period ? 'Journey · ' + period : 'My journey')}
          <h1>探索世界，<br>收藏所有的美好</h1><p>${stops.length ? '点开城市，看沿途的照片。' : '选一座城市，留下第一张照片。'}</p>${add}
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
  board.innerHTML = sidebar + '<div class="atlas-views"></div>'
  const panel = board.querySelector('.atlas-views')
  const rail = board.querySelector('.atlas-links')
  const links = [...rail.children]
  const pages = new Map()
  let mapControls, focusFrame
  // Keep the rail, landscape and previously loaded thumbnails in place. Only
  // the current view belongs in the document and the keyboard tab order.
  function show(nextView, initial = false) {
    cancelAnimationFrame(focusFrame)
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
      if (mode === 'map') mapControls ??= bindTravelMap(panel.firstElementChild,{groups,stops,open,icon,esc})
    }
    if (!initial) {
      window.scrollTo({top:0,behavior:'instant'})
      if (nextView !== 'add') current.focus({preventScroll:true})
    }
    if (nextView === 'add') focusFrame = requestAnimationFrame(mapControls.start)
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
    cancelAnimationFrame(focusFrame)
    mapControls?.destroy()
    pages.clear()
  }}
}

function bindTravelMap(board, {groups,stops,open,icon,esc}) {
  const $ = selector => board.querySelector(selector)
  const catalog = new Map((window.travelCities || []).map(pin => [pin.city, pin]))
  const map = $('.pin-map'), trial = $('.trial-pin')
  const pins = [...board.querySelectorAll('.city-pin')]
  const byCity = new Map(pins.map(pin => [pin.dataset.city,[pin]]))
  for (const preview of board.querySelectorAll('.city-preview')) byCity.get(preview.dataset.city).push(preview)
  const search = $('.city-search'), input = $('input'), results = $('.city-results')
  const names = [...new Set([...groups.keys(), ...catalog.keys()])]
  function reset() {
    results.hidden = trial.hidden = true
    input.value = ''
  }
  function choose(name) {
    if (groups.has(name)) {
      reset()
      open(groups.get(name))
      return
    }
    const pin = catalog.get(name)
    input.value = name
    results.classList.add('showing-place')
    trial.hidden = !pin
    if (pin) {
      trial.style.left = pin.x + '%'
      trial.style.top = pin.y + '%'
    }
    results.innerHTML = `<div class="preview-place"><b>${esc(name)}</b>
      <button type="button" aria-label="取消预览">${icon('close')}</button></div>
      <p>${pin ? '位置预览，上传照片后点亮。' : '在上传页面手动标记位置。'}</p>
      <a href="manage/#personal?city=${encodeURIComponent(name)}">上传照片 ${icon('out')}</a>`
    results.hidden = false
  }
  function suggest() {
    results.classList.remove('showing-place')
    trial.hidden = true
    const key = input.value.trim().replace(/市$/, '')
    const matches = names.filter(name => name.includes(key))
    if (matches.includes(key)) matches.unshift(...matches.splice(matches.indexOf(key),1))
    const list = matches.length ? matches.slice(0,6) : [input.value.trim()]
    results.innerHTML = list.map(name=>`<button type="button" data-place="${esc(name)}">
      ${esc(name)}<small>${groups.has(name) ? groups.get(name).length + ' 张照片' : esc(catalog.get(name)?.province || '手动标记')}</small></button>`).join('')
    results.hidden = false
  }
  input.oninput = input.onfocus = suggest
  // A tap on the map offers the nearest known city for confirmation. Selection
  // stays local until the owner publishes a photograph through the manager.
  map.onclick = e => {
    if (e.target.closest('[data-city]')) return reset()
    if (!e.detail) return
    const rect = map.getBoundingClientRect()
    let nearest, distance = Math.max(14, rect.width * .06)
    for (const pin of catalog.values()) {
      const d = Math.hypot(e.clientX - rect.left - rect.width*pin.x/100, e.clientY - rect.top - rect.height*pin.y/100)
      if (d < distance) { nearest = pin.city; distance = d }
    }
    if (nearest) choose(nearest)
    else reset()
  }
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
    // Let the map handle taps before dismissing the current preview.
    if (!results.hidden && !search.contains(event.target) && !map.contains(event.target)) reset()
  }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  const start = () => { input.focus({preventScroll:true}); search.scrollIntoView({block:'nearest'}) }
  $('.add-city').onclick = event => { event.preventDefault(); start() }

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
  return {start,reset() {
    reset()
    highlight()
  },destroy() {
    observer.disconnect()
    document.removeEventListener('pointerdown', outside)
    document.removeEventListener('focusin', outside)
  }}
}
