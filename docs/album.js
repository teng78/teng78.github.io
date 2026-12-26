// The same ordered set drives both the contact sheet and the full-size viewer.
function createAlbum(root, {openViewer, albumName, esc, url}) {
  const $ = selector => root.querySelector(selector)
  const grid = $('.frame-grid'), status = $('.frame-status'), note = $('.album-note')
  const camera = $('#frame-camera'), folder = $('#frame-album'), years = $('.frame-years')
  const sort = $('.frame-sort')
  const layoutButtons = root.querySelectorAll('[data-layout]')
  let photos = [], notes, visible = [], year = '', oldest = false, masonry = false

  const getYear = g => g.taken?.slice(0,4) || '未注明'
  const device = g => g.camera?.trim() || '未注明'
  function setPhotos(list, writing) {
    photos = list
    notes = writing
    const unique = key => [...new Set(photos.map(key))]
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
    const names = unique(albumName)
    folder.replaceChildren(new Option('全部相册',''), ...names.map(name => new Option(name,name)))
    folder.parentElement.hidden = names.length < 2
  }

  function refresh(loading = false, error = false) {
    for (const button of years.children) button.setAttribute('aria-pressed', String(button.dataset.year === year))
    visible = photos.filter(g => (!year || getYear(g) === year) &&
      (!camera.value || device(g) === camera.value) && (!folder.value || albumName(g) === folder.value))
    // Publication order breaks ties. Undated photos always follow dated ones.
    if (oldest) visible.reverse()
    visible.sort((a,b) => {
      if (!a.taken || !b.taken) return Number(!!b.taken) - Number(!!a.taken)
      return (oldest ? 1 : -1) * a.taken.localeCompare(b.taken)
    })
    const digits = String(visible.length).padStart(3,'0')
    $('.frame-count b').innerHTML = [...digits].map(n => '<span>'+n+'</span>').join('')
    $('.frame-count').setAttribute('aria-label', '共 ' + visible.length + ' 张照片')
    const group = folder.value || (folder.options.length === 2 ? folder.options[1].value : '')
    note.textContent = group && (notes?.['相册/'+group] || notes?.['照片/'+group] || '')
    note.hidden = !note.textContent
    status.hidden = !!visible.length
    if (!visible.length) {
      $('.frame-status p').textContent = loading ? '正在载入相册…' : error ? '相册载入失败'
        : photos.length ? '没有符合条件的照片' : '暂无照片'
      const action = $('.frame-status button')
      action.hidden = !error && !photos.length
      action.textContent = error ? '重新加载' : '清除筛选'
      action.onclick = error ? () => location.reload() : () => {
        history.replaceState(null, '', '#album')
        show('')
        years.firstElementChild.focus()
      }
    }
    grid.innerHTML = visible.map((g,i) => {
      const size = g.width > 0 && g.height > 0 ? `width="${Number(g.width)}" height="${Number(g.height)}"` : ''
      return `<a href="#photo/${encodeURIComponent(g.id)}" aria-label="查看大图，${esc(g.title)}">
        <img src="${url(g.thumb || g.src)}" alt="${esc(g.alt || g.title)}" ${size} loading="${i < 6 ? 'eager' : 'lazy'}" decoding="async">
      </a>`
    }).join('')
    arrange()
    return visible
  }

  function show(name, loading, error) {
    $('.album-tools').inert = !!(loading || error)
    folder.value = [...folder.options].some(o => o.value === name) ? name : ''
    year = camera.value = ''
    return refresh(loading, error)
  }
  years.onclick = e => {
    const button = e.target.closest('button')
    if (!button) return
    year = button.dataset.year
    refresh()
  }
  camera.onchange = () => refresh()
  folder.onchange = () => {
    history.replaceState(null, '', '#album' + (folder.value ? '/' + encodeURIComponent(folder.value) : ''))
    refresh()
  }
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
  grid.addEventListener('error', e => {
    const img = e.target, g = visible[[...grid.children].indexOf(img.parentElement)]
    if (g?.thumb && img.getAttribute('src') !== g.src) img.src = g.src
  }, true)
  setPhotos([])
  return {setPhotos, show}
}
