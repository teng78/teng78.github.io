// The same ordered set drives both the contact sheet and the full-size viewer.
function createAlbum(root, {openViewer, albumName, esc, url}) {
  const $ = selector => root.querySelector(selector)
  const grid = $('.frame-grid'), status = $('.frame-status'), note = $('.album-note')
  const retry = $('.frame-retry')
  const camera = $('#frame-camera'), years = $('.frame-years')
  const directory = $('.album-directory'), albums = new Map()
  const sort = $('.frame-sort')
  const layoutButtons = root.querySelectorAll('[data-layout]')
  let photos = [], collection = [], selected = '', notes, visible = [], year = '', oldest = false, masonry = false

  const getYear = g => g.taken?.slice(0,4) || '未注明'
  const device = g => g.camera?.trim() || '未注明'
  function setPhotos(list, writing) {
    photos = list
    notes = writing
    albums.clear()
    for (const photo of list) {
      const name = albumName(photo)
      if (!albums.has(name)) albums.set(name, [])
      albums.get(name).push(photo)
    }
  }

  function setFilters() {
    const unique = key => [...new Set(collection.map(key))]
    const dates = unique(getYear).sort((a,b) => (Number(b) || 0) - (Number(a) || 0))
    years.replaceChildren(...['', ...dates].map(value => {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.year = value
      button.textContent = value || '全部'
      return button
    }))
    const cameras = unique(device).sort((a,b) => Number(a === '未注明') - Number(b === '未注明'))
    camera.replaceChildren(new Option('全部相机',''), ...cameras.map(name => new Option(name,name)))
    camera.disabled = !cameras.length
    year = camera.value = ''
  }

  function count(total, isDirectory = false) {
    const digits = String(total).padStart(3,'0')
    $('.frame-count > span').textContent = isDirectory ? 'Albums' : 'Frames No.'
    $('.frame-count b').innerHTML = [...digits].map(n => '<span>'+n+'</span>').join('')
    $('.frame-count').setAttribute('aria-label', '共 ' + total + (isDirectory ? ' 本相册' : ' 张照片'))
  }

  function showStatus(empty, loading, error, isDirectory = false) {
    retry.hidden = true
    status.hidden = !empty
    if (!empty) return
    $('.frame-status p').textContent = loading ? '正在载入相册…' : error ? '相册载入失败'
      : isDirectory ? '暂无相册' : photos.length ? '没有符合条件的照片' : '暂无照片'
    const action = $('.frame-status button')
    action.hidden = !error && !photos.length
    action.textContent = error ? '重新加载' : '清除筛选'
    action.onclick = error ? () => location.reload() : () => {
      year = camera.value = ''
      refresh()
      years.firstElementChild.focus()
    }
  }

  function showAlbums(loading, error) {
    count(albums.size, true)
    showStatus(!albums.size, loading, error, true)
    note.hidden = true
    grid.replaceChildren()
    directory.innerHTML = [...albums].map(([name, list]) => {
      const shots = list.slice(0,3).map(g => {
        const ratio = g.width > 0 && g.height > 0 ? g.width / g.height : 1
        return `<img style="flex:${ratio}" src="${url(g.thumb || g.src)}" data-full="${url(g.src)}" alt="" loading="lazy" decoding="async">`
      }).join('')
      const date = list[0].taken
      const when = date && list.every(g => g.taken === date)
        ? `<time datetime="${esc(date)}">${esc(date.replaceAll('-','.'))}</time>` : ''
      return `<a href="#album/${encodeURIComponent(name)}">
        <div class="album-cover">${shots}</div>
        <div class="album-caption"><h2>${esc(name)}</h2><span>${list.length} 张</span>${when}
          <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>
        </div>
      </a>`
    }).join('')
  }

  function refresh(loading = false, error = false) {
    for (const button of years.children) button.setAttribute('aria-pressed', String(button.dataset.year === year))
    visible = collection.filter(g => (!year || getYear(g) === year) && (!camera.value || device(g) === camera.value))
    // Publication order breaks ties. Undated photos always follow dated ones.
    if (oldest) visible.reverse()
    visible.sort((a,b) => {
      if (!a.taken || !b.taken) return Number(!!b.taken) - Number(!!a.taken)
      return (oldest ? 1 : -1) * a.taken.localeCompare(b.taken)
    })
    count(visible.length)
    const group = selected || (albums.size === 1 ? albumName(photos[0]) : '')
    note.textContent = group && (notes?.['相册/'+group] || notes?.['照片/'+group] || '')
    note.hidden = !note.textContent
    showStatus(!visible.length, loading, error)
    grid.innerHTML = visible.map((g,i) => {
      const size = g.width > 0 && g.height > 0 ? `width="${Number(g.width)}" height="${Number(g.height)}"` : ''
      return `<a href="#photo/${encodeURIComponent(g.id)}" aria-label="查看大图，${esc(g.title)}">
        <img src="${url(g.thumb || g.src)}" data-full="${url(g.src)}" alt="${esc(g.alt || g.title)}" ${size} loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async">
      </a>`
    }).join('')
    arrange()
    return visible
  }

  function show(name, loading, error, isDirectory = false) {
    selected = albums.has(name) ? name : ''
    const title = isDirectory ? '相册' : selected || '摄影'
    document.title = title + ' · L'
    $('#album-title').textContent = title
    $('#album-title').classList.toggle('album-name', !!selected)
    $('.album-intro p').textContent = isDirectory ? 'PHOTO ALBUMS' : 'LIGHT & FRAMES'
    $('.album-link[href="#albums"]').hidden = isDirectory
    $('.album-link[href="#album"]').hidden = !isDirectory
    $('.album-tools').hidden = grid.hidden = isDirectory
    directory.hidden = !isDirectory
    if (isDirectory) {
      showAlbums(loading, error)
      return []
    }
    directory.replaceChildren()
    $('.album-tools').inert = !!(loading || error)
    collection = albums.get(selected) || photos
    setFilters()
    return refresh(loading, error)
  }
  years.onclick = e => {
    const button = e.target.closest('button')
    if (!button) return
    year = button.dataset.year
    refresh()
  }
  camera.onchange = () => refresh()
  sort.onclick = () => {
    oldest = !oldest
    sort.firstElementChild.textContent = oldest ? '最早优先' : '最新优先'
    sort.lastElementChild.classList.toggle('prev', oldest)
    refresh()
  }
  for (const button of layoutButtons) button.onclick = () => {
    for (const option of layoutButtons) option.setAttribute('aria-pressed', String(option === button))
    masonry = button.dataset.layout === 'masonry'
    arrange()
  }
  grid.onclick = e => {
    const link = e.target.closest('a')
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    openViewer(visible, decodeURIComponent(link.hash.slice(7)))
  }

  // Use dimensions recorded on import so lazy loading never changes the rows.
  // Older entries fall back to their decoded thumbnail's natural dimensions.
  let lastWidth, pending
  function arrange() {
    const width = lastWidth = grid.clientWidth
    if (!width) return
    const style = getComputedStyle(grid)
    const gap = parseFloat(style.columnGap), columns = Number(style.getPropertyValue('--columns'))
    const cell = (width - gap * (columns - 1)) / columns
    const tiles = grid.children
    const ratios = visible.map((g,i) => {
      const img = tiles[i].firstElementChild
      return g.width > 0 && g.height > 0 ? g.width / g.height : img.naturalWidth / img.naturalHeight || 1
    })
    const place = (index,x,y,w,h) => {
      const tile = tiles[index].style
      tile.left = x+'px'
      tile.top = y+'px'
      tile.width = w+'px'
      tile.height = h+'px'
    }
    let height = 0
    if (masonry) {
      const bottoms = Array(columns).fill(0)
      ratios.forEach((ratio,i) => {
        const col = bottoms.indexOf(Math.min(...bottoms))
        place(i, col*(cell+gap), bottoms[col], cell, cell/ratio)
        bottoms[col] += cell/ratio + gap
      })
      height = Math.max(...bottoms)
    } else {
      // Pick the break closest to the target row height. Leave a short last row
      // aligned to the left rather than enlarging a single portrait to page width.
      for (let start = 0; start < ratios.length;) {
        let end = start + 1, sum = ratios[start], h = width / sum
        while (end < ratios.length && h > cell) {
          const next = (width - gap*(end-start)) / (sum + ratios[end])
          if (next <= 0 || cell - next > h - cell) break
          sum += ratios[end++]
          h = next
        }
        if (end === ratios.length && h > cell * 1.32) h = cell
        let x = 0
        for (let i = start; i < end; i++) {
          const w = ratios[i]*h
          place(i, x, height, w, h)
          x += w + gap
        }
        height += h + gap
        start = end
      }
    }
    grid.style.height = Math.max(0,height - gap)+'px'
  }
  new ResizeObserver(() => {
    if (lastWidth !== grid.clientWidth) arrange()
  }).observe(grid)
  grid.addEventListener('load', e => {
    if (e.target.tagName !== 'IMG' || pending || e.target.hasAttribute('width')) return
    pending = requestAnimationFrame(() => { pending = 0; arrange() })
  }, true)
  // A connection failure can affect an entire row. Retry the small files first,
  // and only fall back to a full-size photo for an isolated missing thumbnail.
  const failures = new WeakMap()
  const delays = [650, 2200]
  function reloadPreview(img, state) {
    clearTimeout(state.timer)
    if (root.hidden || !root.contains(img) || !failures.has(img)) return
    img.dataset.preview = 'loading'
    const isolated = state.attempt === 1 && root.querySelectorAll('img[data-preview]').length === 1
    const src = new URL(isolated ? img.dataset.full : state.src, document.baseURI)
    if (src.href === state.src) src.searchParams.set('retry', Date.now())
    state.attempt++
    img.src = src.href
  }
  root.addEventListener('error', ({target:img}) => {
    if (!img.matches('img[data-full]')) return
    const state = failures.get(img) || {src:img.src, attempt:0}
    failures.set(img,state)
    if (!navigator.onLine || state.attempt >= delays.length) {
      img.dataset.preview = 'failed'
      retry.hidden = false
    } else {
      img.dataset.preview = 'waiting'
      state.timer = setTimeout(() => reloadPreview(img,state), delays[state.attempt])
    }
  }, true)
  root.addEventListener('load', ({target:img}) => {
    if (!failures.delete(img)) return
    delete img.dataset.preview
  }, true)
  function retryMissing() {
    if (root.hidden) return
    retry.hidden = true
    for (const img of root.querySelectorAll('img[data-preview="failed"],img[data-preview="waiting"]')) {
      const state = failures.get(img)
      state.attempt = 0
      reloadPreview(img,state)
    }
  }
  retry.onclick = retryMissing
  window.addEventListener('online',retryMissing)
  setPhotos([])
  return {setPhotos, show}
}

// The fitted photo swipes between frames. Once enlarged, the same gesture pans
// a single photo. Zoom around the finger, cursor or midpoint of a pinch.
function createPhotoZoom(viewer, step) {
  const figure = viewer.querySelector('figure')
  const button = viewer.querySelector('.photo-zoom')
  const points = new Map()
  let image, left, top, fit, scale = 0, start, moved, swipe
  const active = () => scale > 0
  function restore() {
    if (!active()) return
    image.style.removeProperty('transform')
    viewer.classList.remove('zoomed')
    button.title = '放大照片'
    button.setAttribute('aria-label',button.title)
    scale = 0
  }
  function reset() {
    restore()
    points.clear()
  }
  function limit(value, space) {
    return space >= 0 ? space / 2 : Math.max(space, Math.min(value, 0))
  }
  function zoom(factor, to, from = to) {
    if (button.disabled || !viewer.open) return
    if (!active()) {
      if (factor <= 1) return
      image = figure.querySelector('img')
      const rect = image.getBoundingClientRect()
      if (!image.naturalWidth || !rect.width) return
      fit = scale = rect.width / image.naturalWidth
      left = rect.left
      top = rect.top
      for (const animation of figure.getAnimations()) animation.cancel()
      viewer.classList.add('zoomed')
      button.title = '还原照片'
      button.setAttribute('aria-label',button.title)
    }
    const next = Math.min(Math.max(1,fit * 3), scale * factor)
    if (next <= fit * 1.01) return restore()
    left = limit(to.x - (from.x-left)*next/scale, viewer.clientWidth - image.naturalWidth*next)
    top = limit(to.y - (from.y-top)*next/scale, viewer.clientHeight - image.naturalHeight*next)
    scale = next
    image.style.transform = `translate3d(${left}px,${top}px,0) scale(${scale})`
  }
  const center = () => ({x:viewer.clientWidth/2, y:viewer.clientHeight/2})
  button.onclick = () => active() ? restore() : zoom(2.5,center())
  viewer.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === '0') restore()
    else if (['+','=','-'].includes(e.key)) zoom(e.key === '-' ? .8 : 1.25,center())
  })
  viewer.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || (!active() && e.target.tagName !== 'IMG')) return
    e.preventDefault()
    zoom(Math.exp(-Math.max(-200, Math.min(200,e.deltaY)) * .002),e)
  },{passive:false})

  const middle = (a,b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2})
  const distance = (a,b) => Math.max(1, Math.hypot(a.x-b.x, a.y-b.y))
  viewer.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button,figcaption') || points.size >= 2) return
    if (!points.size) {
      start = e
      moved = false
      swipe = !active()
    } else {
      moved = true
      swipe = false
    }
    points.set(e.pointerId,e)
    e.target.setPointerCapture(e.pointerId)
  })
  viewer.addEventListener('pointermove', e => {
    const prev = points.get(e.pointerId)
    if (!prev) return
    points.set(e.pointerId,e)
    if (distance(start,e) > 7) moved = true
    if (points.size === 2) {
      const other = [...points.values()].find(p => p.pointerId !== e.pointerId)
      zoom(distance(e,other)/distance(prev,other),middle(e,other),middle(prev,other))
    } else if (active() && moved) zoom(1,e,prev)
  })
  viewer.addEventListener('pointerup', e => {
    if (!points.delete(e.pointerId) || points.size || !swipe || active()) return
    const dx = e.x - start.x, dy = e.y - start.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)*1.7) {
      moved = true
      step(dx < 0 ? 1 : -1)
    }
  })
  viewer.addEventListener('pointercancel', () => points.clear())
  viewer.addEventListener('click', e => {
    if (e.target.closest('button,a,figcaption')) return
    if (moved && e.detail) e.preventDefault()
    else if (active()) restore()
    else if (e.target.tagName === 'IMG') zoom(2.5,e)
  })
  window.addEventListener('resize', reset)
  return {active,reset}
}
