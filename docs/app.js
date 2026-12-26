(async () => {
  'use strict'
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const home = $('#homepage'), inner = $('.inner'), page = $('#page'), viewer = $('#viewer')
  const screens = { home:'首页', works:'GitHub 项目', courses:'课程网站', gallery:'摄影', paintings:'油画', personal:'个人精选', posts:'随笔', about:'关于' }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const hero = $('.coast')
  let openingTimer
  function paint() {
    if (motion.matches || home.hidden) return
    const light = $('.light')
    if (!light.childElementCount) {
      for (let i=0; i<27; i++) {
        const glint = document.createElement('i')
        glint.style.cssText = `left:${(i*37)%97}%;top:${(i*67)%91}%;animation-delay:${.35+(i%11)*.16}s`
        light.appendChild(glint)
      }
    }
    clearTimeout(openingTimer)
    if (hero.classList.contains('opening')) {
      for (const animation of hero.getAnimations({subtree:true})) {
        if (animation instanceof CSSAnimation) animation.currentTime = 0
      }
    } else hero.classList.add('opening')
    openingTimer = setTimeout(() => hero.classList.remove('opening'), 3800)
  }
  function setTheme(section) {
    document.body.className = (section==='home' ? '' : 'subpage ') + 'theme-' + section
    home.hidden = section !== 'home'
    if (home.hidden) hero.classList.remove('opening')
    else prepareHome()
    $('footer .manage-link').href = 'manage/' + (['personal','gallery','paintings','posts'].includes(section) ? '#' + section : '')
  }
  // The header, work and course pages are usable even on a slow connection.
  const library = fetch('library.json', {cache:'no-cache'})
  site.gallery = []
  site.posts = []
  let loading = true
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const url = raw => {
    try { if (/^https?:$/.test(new URL(raw, location.href).protocol)) return esc(raw) } catch {}
    return '#home'
  }
  const external = (href, html, style = 'text-link') => `<a class="${style}" href="${url(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`
  const navigation = createSiteMotion(motion,site)
  const replacePhoto = createPhotoMotion(motion)
  const updateSky = createNightSky($('#about'),motion)
  const defaultTitle = document.title
  let viewVersion = 0, selected, items = [], currentImage = 0
  $('#year').textContent = new Date().getFullYear()
  for (const button of $$('.qq')) {
    const label = button.textContent
    let timer
    button.onclick = async () => {
      clearTimeout(timer)
      try {
        await navigator.clipboard.writeText(label.slice(3))
        button.textContent = 'QQ 号已复制'
      } catch {
        const range = document.createRange()
        range.selectNodeContents(button)
        range.setStart(button.firstChild, 3)
        getSelection().removeAllRanges()
        getSelection().addRange(range)
        button.title = '已选中号码，请手动复制'
      }
      timer = setTimeout(() => { button.textContent = label }, 2000)
    }
  }
  const links = p => {
    const demo = p.id === 'graph'
    const primary = demo ? '<a class="button" href="#courses/graph-lab">试走最短路 '+icon('arrow')+'</a>'
      : p.review ? external(p.review,'读项目复盘 '+icon('out'),'button')
      : p.url ? external(p.url,esc(p.action || '打开网站')+' '+icon('out'),'button') : ''
    const code = p.source ? external(p.source,icon('github')+' <span>GitHub</span>',primary ? 'button secondary' : 'button') : ''
    return primary + code + (demo && p.url ? external(p.url,esc(p.action),'text-link algorithm-index') : '')
  }

  function project(p, featured = false) {
    const title = esc(p.title)
    const cover = p.cover || p.model
    const image = cover ? `<img src="${url(cover)}" class="${p.cover ? 'illustration' : 'miniature'}" alt="${p.id === 'graph' ? '七个节点连成的图，绿色路径经过 1、3、5、7' : ''}" ${featured ? '' : 'loading="lazy"'}>` : ''
    return `<article class="project ${featured ? 'lead' : 'small'} ${image ? '' : 'plain'}">
      <div class="copy">
        <h3>${p.id === 'graph' ? '<span class="graph-icon">' + icon('graph') + '</span>' : ''}<a href="#work/${encodeURIComponent(p.id)}">${title}${icon('arrow')}</a></h3>
        <p>${esc(p.teaser || p.description)}</p>
        ${p.tags?.length && p.id !== 'graph' ? '<ul class="tags">' + p.tags.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>' : ''}
        <div class="actions">${links(p)}</div>
      </div>${p.id === 'graph' && featured ? '<div class="path-demo">'+image+'</div>' : image}
    </article>`
  }
  function prepareHome() {
    const art = $('#coast-art')
    if (!art) return
    art.replaceWith(art.content)
    const [first, ...rest] = site.projects
    $('#featured').innerHTML = first ? project(first, true) + `<div class="pair">${rest.slice(0,2).map(p => project(p)).join('')}</div>` : '<p>还没有公开的作品。</p>'
    if ($('.path-demo')) connectPathDemo($('.path-demo'))
    if (!loading) showHighlights()
  }

  function credit(g) {
    const name = esc(g.credit || site.name)
    return (g.sample ? '示例 · ' : '') + (g.url ? external(g.url, name + icon('out'), 'author') : name)
  }
  const albumRoot = $('#gallery .photos')
  const medium = g => g.type === '摄影' ? 'gallery' : g.type === '个人精选' ? 'personal' : 'paintings'
  const albumName = g => g.album?.trim() || g.type || '未分类'
  const albums = new Map()
  albumRoot.className = 'albums'

  const frameNumber = n => String(n).padStart(2, '0')
  const label = g => `<strong>${esc(g.title)}</strong><span>${[g.pin?.city || g.place,g.taken].filter(Boolean).map(s=>esc(s)+' · ').join('')}${credit(g)}</span>`
  function albumInfo(group) {
    const dates=group.map(g=>g.taken).filter(Boolean).sort()
    const cities=[...new Set(group.map(g=>g.pin?.city || g.place).filter(Boolean))]
    const period=dates.length ? [...new Set([dates[0],dates.at(-1)])].join(' — ') : ''
    const types=[...new Set(group.map(g=>g.type).filter(t=>t.includes('油画')))]
    const count=group.length + (types.length ? ' 幅' : ' 张')
    return [...types, cities.length>2 ? cities.length+' 个地点' : cities.join('、'),period,count].filter(Boolean).map(esc).join(' · ')
  }
  function albumNote(group) {
    const g=group[0]
    const note=site.writing?.[(medium(g)==='paintings' ? '油画' : g.type)+'/'+albumName(g)]
    return note ? '<p class="album-note">'+esc(note)+'</p>' : ''
  }
  function photoPrint(g, fullSize = false) {
    return `<a class="print" href="#photo/${encodeURIComponent(g.id)}" aria-label="查看大图，${esc(g.title)}">
      <img loading="lazy" src="${url(fullSize ? g.src : g.thumb || g.src)}" alt="${esc(g.alt || g.title)}">
    </a><figcaption>${label(g)}</figcaption>`
  }
  function filmRoll([name, group]) {
    const frames = group.map((g, i) => `<button type="button" data-frame="${i}"
      aria-label="预览第 ${i + 1} 张，${esc(g.title)}" aria-pressed="${i === 0}" tabindex="${i ? -1 : 0}">
      <img src="${url(g.thumb || g.src)}" loading="lazy" alt="">
    </button>`).join('')
    return `<article class="film-roll">
      <div class="film-controls">
        <h3><button class="album-folder" type="button" data-album="${esc(name)}">
          <strong>${esc(name)}</strong><span>查看相册 ${icon('arrow')}</span>
        </button></h3>
        <p class="roll-meta">${albumInfo(group)}</p>${albumNote(group)}
        ${group.length > 1 ? `<div class="negatives" role="group" aria-label="${esc(name)}底片预览">${frames}</div>
          <div class="wind">
            <button type="button" data-step="-1" aria-label="预览上一张">${icon('arrow')}</button>
            <span><b>${frameNumber(1)}</b> / ${frameNumber(group.length)}</span>
            <button type="button" data-step="1" aria-label="预览下一张">${icon('arrow')}</button>
          </div>` : ''}
      </div>
      <figure class="viewfinder" aria-live="polite" aria-atomic="true">${photoPrint(group[0], true)}</figure>
    </article>`
  }
  const rollPhotos = roll => albums.get($('.album-folder', roll).dataset.album)
  function selectFrame(roll, {index, step, focus}) {
    const last = $('[aria-pressed="true"]', roll)
    if (!last) return
    const group = rollPhotos(roll)
    const next = index ?? (Number(last.dataset.frame) + step + group.length) % group.length
    const frame = last.parentElement.children[next]
    if (frame === last) return
    last.tabIndex = -1
    last.setAttribute('aria-pressed', 'false')
    frame.tabIndex = 0
    frame.setAttribute('aria-pressed', 'true')
    if (focus) frame.focus({preventScroll:true})
    const strip = frame.parentElement
    if (strip.scrollWidth > strip.clientWidth) {
      const frameBox = frame.getBoundingClientRect(), stripBox = strip.getBoundingClientRect()
      if (frameBox.left < stripBox.left+3 || frameBox.right > stripBox.right-3) {
        strip.scrollBy({left:frameBox.left-stripBox.left+(frameBox.width-stripBox.width)/2,
          behavior:motion.matches?'instant':'smooth'})
      }
    }
    $('.wind b', roll).textContent = frameNumber(next + 1)
    const figure = $('.viewfinder', roll), g = group[next]
    const print = $('.print',figure)
    print.href = '#photo/' + encodeURIComponent(g.id)
    print.setAttribute('aria-label','查看大图，'+g.title)
    replacePhoto(figure,g,step || Math.sign(next-Number(last.dataset.frame)),label(g))
  }
  albumRoot.addEventListener('keydown', e => {
    const frame = e.target.closest('[data-frame]')
    if (!frame || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    selectFrame(frame.closest('.film-roll'), {step:e.key === 'ArrowRight' ? 1 : -1, focus:true})
  })

  let travel
  function gallery(type, album, travelView) {
    items = []
    if (type === 'personal' && travel && !albums.has(album)) return travel.show(travelView)
    travel?.destroy()
    travel = null
    selected = type
    albums.clear()
    const hasOriginals = type==='gallery' && site.gallery.some(g=>medium(g)===type && !g.sample)
    for (const g of site.gallery) {
      if (medium(g) !== type) continue
      if (hasOriginals && g.sample && album!==albumName(g)) continue
      const name = albumName(g)
      if (!albums.has(name)) albums.set(name, [])
      albums.get(name).push(g)
    }

    if (albums.has(album)) return openAlbum(album)
    if (type === 'personal') {
      albumRoot.innerHTML = '<div class="travel-board"></div>'
      travel = renderTravel($('.travel-board', albumRoot), site.gallery.filter(g=>medium(g) === type),
        {esc, url, icon, albums, view:travelView, albumInfo, suggestion:relatedSeries(), open: group => openViewer(group, group[0].id)})
      return
    }
    if (!albums.size) {
      albumRoot.innerHTML = '<p class="album-empty">还没有公开的影像。</p>'
      return
    }
    if (type === 'gallery') {
      albumRoot.innerHTML = [...albums].map(filmRoll).join('')
      return
    }
    albumRoot.innerHTML = [...albums].map(([name, group]) =>
      `<section class="salon">
        <h3><button class="album-folder" type="button" data-album="${esc(name)}">
          <strong>${esc(name)}</strong><span>${albumInfo(group)} ${icon('arrow')}</span>
        </button></h3>
        ${albumNote(group)}
        ${pictureWall(group)}
      </section>`).join('')
  }
  function pictureWall(group) {
    return '<div class="album-grid">' + group.map(g => `<figure>${photoPrint(g)}</figure>`).join('') + '</div>'
  }
  function openAlbum(name) {
    items = albums.get(name)
    albumRoot.innerHTML = `<div class="album-bar">
      <button type="button" class="text-link album-back">${icon('arrow')} 所有相册</button>
      <h3>${esc(name)}</h3><span>${albumInfo(items)}</span>
      </div>${albumNote(items)}${pictureWall(items)}`
  }
  let returnPoint
  function openViewer(group, id) {
    items = group
    returnPoint = {hash:location.hash,top:scrollY}
    history.pushState({fromGallery: true}, '', '#photo/' + encodeURIComponent(id))
    showImage(id)
  }
  function showImage(id, direction = 0) {
    if (!items.some(g => g.id === id)) {
      const match = site.gallery.find(g => g.id === id)
      if (!match) { location.replace('#gallery'); return }
      gallery(medium(match), albumName(match))
    }
    currentImage = items.findIndex(g => g.id === id)
    const g = items[currentImage]
    viewer.dataset.medium = medium(g)
    document.title = g.title + ' · L 的影像'
    $('figcaption',viewer).innerHTML = `<strong>${esc(g.title)}</strong><span>${esc(g.pin?.city || g.place || g.type)} · ${g.taken ? esc(g.taken) + ' · ' : ''}${credit(g)}</span><small>${currentImage + 1} / ${items.length}</small>`
    for (const b of $$('.previous, .next', viewer)) b.hidden = items.length < 2
    replacePhoto($('figure',viewer),g,direction)
    if (!viewer.open) {
      // Reserving a gutter on overlay-scrollbar devices would move the page
      // behind the dialog and shift the thumbnail on return.
      const root = document.documentElement
      root.style.scrollbarGutter = innerWidth > root.clientWidth ? 'stable' : ''
      viewer.showModal()
    }
  }
  function step(delta) {
    if (items.length < 2) return
    const g = items[(currentImage + items.length + delta) % items.length]
    history.replaceState(history.state, '', '#photo/' + encodeURIComponent(g.id))
    showImage(g.id,delta)
  }
  function closeImage() {
    if (history.state?.fromGallery) history.back()
    else location.replace('#' + selected + '/' + encodeURIComponent(albumName(items[currentImage])))
  }
  albumRoot.addEventListener('click', e => {
    const control = e.target.closest('[data-frame], [data-step]')
    if (control) {
      const {frame, step} = control.dataset
      selectFrame(control.closest('.film-roll'), step ? {step:Number(step)} : {index:Number(frame)})
      return
    }
    const folder = e.target.closest('.album-folder')
    if (folder) {
      location.hash = selected + "/" + encodeURIComponent(folder.dataset.album)
      return
    }
    if (e.target.closest('.album-back')) {
      location.hash = selected
      return
    }
    const a = e.target.closest('.print')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const roll = a.closest('.film-roll, .salon')
    openViewer(roll ? rollPhotos(roll) : items, decodeURIComponent(a.hash.slice(7)))
  })
  $('.close', viewer).onclick = closeImage
  $('.previous', viewer).onclick = () => step(-1)
  $('.next', viewer).onclick = () => step(1)
  viewer.addEventListener('cancel', e => { e.preventDefault(); closeImage() })
  viewer.onclick = e => { if (e.target === viewer) closeImage() }
  viewer.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    step(e.key === 'ArrowLeft' ? -1 : 1)
  }
  function onSwipe(root, move) {
    let start
    root.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null }, {passive:true})
    root.addEventListener('touchcancel', () => { start = null }, {passive:true})
    root.addEventListener('touchend', e => {
      if (!start || e.touches.length) return
      const dx = e.changedTouches[0].clientX - start.clientX
      const dy = e.changedTouches[0].clientY - start.clientY
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.7) move(dx < 0 ? 1 : -1, e.target)
      start = null
    }, {passive:true})
  }
  onSwipe(viewer, step)
  onSwipe(albumRoot, (delta, target) => {
    if (target.closest('.viewfinder .print')) selectFrame(target.closest('.film-roll'), {step:delta})
  })
  const featuredPaintings = group => ['green-01','green-05','green-07'].map(id=>group.find(g=>g.id===id)).filter(Boolean)
  function relatedSeries() {
    const works=site.gallery.filter(g=>medium(g)==='paintings' && !g.sample)
    if (!works.length) return ''
    const name=albumName(works[0])
    const group=works.filter(g=>albumName(g)===name)
    const covers=[...new Set([...featuredPaintings(group),...group])].slice(0,3)
    return `<a class="atlas-series" href="#paintings/${encodeURIComponent(name)}">
      <div><strong>${esc(name)}</strong><span>${albumInfo(group)} ${icon('arrow')}</span></div>
      <div>${covers.map(g=>`<img src="${url(g.thumb||g.src)}" alt="${esc(g.title)}">`).join('')}</div></a>`
  }
  function showHighlights() {
    const own = site.gallery.filter(g => !g.sample)
    const highlights = own.filter(g => medium(g) === 'personal').slice(0,3)
    const paintings = featuredPaintings(own)
    for (const g of [...own.filter(g => medium(g)==='gallery'), ...paintings]) {
      if (highlights.length < 3 && !highlights.includes(g)) highlights.push(g)
    }
    for (const item of own) if (highlights.length < 3 && !highlights.includes(item)) highlights.push(item)
    $('#highlights').hidden = !highlights.length
    const first=highlights[0]
    const same=first && highlights.every(g=>medium(g)===medium(first) && albumName(g)===albumName(first))
    const series=own.filter(g=>same && medium(g)===medium(first) && albumName(g)===albumName(first))
    $('.series-info').innerHTML = same ? `<a href="#${medium(first)}/${encodeURIComponent(albumName(first))}">${esc(albumName(first))}<span>${albumInfo(series)} ${icon('arrow')}</span></a>` : ''
    $('.selection').innerHTML = highlights.map(g => `<a href="#photo/${encodeURIComponent(g.id)}"><img loading="lazy" src="${url(g.thumb||g.src)}" alt="${esc(g.alt)}"><strong>${esc(g.title)}</strong>${same ? '' : '<small>'+esc(g.type)+'</small>'}</a>`).join('')
    $('.selection').onclick = e => {
      const a = e.target.closest('a')
      if (!a || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      e.preventDefault()
      const id = decodeURIComponent(a.hash.slice(7))
      const pick = highlights.find(g => g.id === id)
      openViewer(site.gallery.filter(g => medium(g) === medium(pick) && albumName(g) === albumName(pick)),id)
    }
  }
  const reader = $('.notebook-reader')
  onSwipe(reader, delta => $(delta > 0 ? '.page-next' : '.page-prev',reader)?.click())
  let currentPost = -1
  // 文章只解析标题、自然段、加粗、短代码与链接。不把正文当作 HTML 运行。
  function markdown(source) {
    const inline = s => esc(s)
      .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s()]+)\)/g, '<a target="_blank" rel="noopener noreferrer" href="$2">$1</a>')
    return source.trim().split(/\r?\n\s*\r?\n/).map(block => {
      if (/^#{1,3}\s/.test(block)) return '<h2>' + inline(block.replace(/^#{1,3}\s+/,'')) + '</h2>'
      return '<p>' + inline(block).replaceAll('\n','<br>') + '</p>'
    }).join('')
  }
  async function readPost(post, version) {
    if (!reader.querySelector('.book-spread')) reader.innerHTML = '<p class="book-status">正在翻开随笔…</p>'
    reader.setAttribute('aria-busy','true')
    let text
    try {
      const r = await fetch(post.file)
      if (!r.ok) throw Error()
      text = await r.text()
    } catch {
      if (version !== viewVersion) return
      closeNotebook(reader)
      reader.innerHTML = '<p class="book-status">文章加载失败。<button class="text-link">重新加载</button> · <a class="text-link" href="#posts">查看目录</a></p>'
      $('button',reader).onclick = () => readPost(post, version)
      return
    } finally {
      if (version === viewVersion) reader.removeAttribute('aria-busy')
    }
    if (version !== viewVersion) return
    const html = markdown(text) + (post.url ? external(post.url,'阅读完整原文 ' + icon('out')) : '')
    currentPost = site.posts.indexOf(post)
    renderNotebook(reader,{post:{...post,html}})
  }
  const menu = $('.menu')
  function toggleMenu(open) {
    if (menu.getAttribute('aria-expanded') === String(open)) return
    $('.mast').classList.toggle('expanded', open)
    menu.setAttribute('aria-expanded', String(open))
    $('span', menu).textContent = open ? '收起' : '目录'
  }
  menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true')
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && menu.getAttribute('aria-expanded')==='true') {
      e.preventDefault()
      toggleMenu(false)
      menu.focus()
    }
  })
  document.addEventListener('click',e=>{ if (!e.target.closest('.mast')) toggleMenu(false) })
  document.addEventListener('focusin',e=>{ if (!e.target.closest('.mast')) toggleMenu(false) })
  let activeSection, closeCourses, closeProjects
  function route(initial = false, replay = false) {
    const [path,query] = location.hash.slice(1).split('?')
    let [name,id=''] = path.split('/')
    try { id = decodeURIComponent(id) } catch { id = '' }
    toggleMenu(false)
    const art = name === 'photo' && site.gallery.find(g => g.id === id)
    if (art && !initial && history.state?.fromGallery && items.some(g => g.id === id)) {
      showImage(id)
      return
    }
    const article = name === 'post' && site.posts.find(p=>p.id === id)
    const section = art ? medium(art) : name === 'photo' ? 'gallery'
      : name === 'post' ? 'posts' : name === 'projects' || name === 'work' ? 'works'
      : Object.hasOwn(screens,name) ? name : 'home'
    navigation.mark(section)
    const changing = !initial && section !== activeSection && !art && !viewer.open
    navigation.swap(changing, () => {
      activeSection = section
      render({name,id,query,section,art,article,initial})
      if (replay) paint()
    })
  }
  function render({name,id,query,section,art,article,initial}) {
    const wasOpen = viewer.open
    if (wasOpen && !art) viewer.close()
    if (section !== 'posts' && !$('#posts').hidden) {
      closeNotebook(reader)
      currentPost = -1
      reader.removeAttribute('aria-busy')
    }
    if (section !== 'personal' && travel) {
      travel.destroy()
      travel = null
    }
    viewVersion++
    document.title = article ? article.title + ' · L' : section === 'home' ? defaultTitle : screens[section] + ' · L'
    setTheme(section)
    const switchTab = section === 'personal' && travel && !albums.has(id)
    const isAlbums = ['gallery','paintings','personal'].includes(section)
    $('#gallery').hidden = !isAlbums
    $('#posts').hidden = section !== 'posts'
    const about = $('#about')
    const showSky = section === 'about'
    if (about.hidden === showSky) {
      about.hidden = !showSky
      updateSky()
    }
    inner.hidden = section !== 'works' && section !== 'courses'
    closeProjects?.()
    closeProjects=null
    closeCourses?.()
    closeCourses=null
    page.replaceChildren()
    if (section === 'posts') {
      reader.removeAttribute('aria-busy')
      if (loading) reader.innerHTML = '<p class="book-status" role="status">正在翻开随笔…</p>'
      else if (article) readPost(article,viewVersion)
      else if (site.loadError) {
        reader.innerHTML='<p class="book-status">随笔加载失败。<button class="text-link">重新加载</button></p>'
        $('button',reader).onclick=()=>location.reload()
      } else renderNotebook(reader,{posts:site.posts,selected:currentPost})
    }
    else if (section === 'courses') {
      const course=site.courses.find(c=>c.id===id)
      if (course) document.title=course.title+' · L'
      closeCourses=renderCourses(page,site.courses,{icon,esc,external,id,onSelect(course){
        document.title=course.title+' · L'
        history.replaceState(null,'','#courses/'+encodeURIComponent(course.id))
      }})
    } else if (section === 'works') {
      const work=name==='work' && site.projects.find(p=>p.id===id)
      if (work) {
        document.title=work.title+' · L'
        closeProjects=renderProjectDetail(page,site,work,{icon,esc,external,links})
      } else closeProjects=renderProjects(page,site,{icon,esc,external,links})
    } else if (isAlbums) {
      $('#gallery h2').textContent = screens[section]
      if (loading) {
        albumRoot.innerHTML = '<p class="album-empty" role="status">正在载入影像…</p>'
      } else if (site.loadError) {
        albumRoot.innerHTML='<p>影像加载失败。<button class="text-link">重新加载</button></p>'
        $('button',albumRoot).onclick=()=>location.reload()
      } else if (art) {
        showImage(id)
        return
      } else if (!(wasOpen && selected === section && items.length &&
        (albumName(items[0]) === id || (!id && $('.film-roll,.salon,.travel-board',albumRoot))))) {
        gallery(section,id,new URLSearchParams(query).get('view'))
      }
    }
    if (wasOpen && returnPoint?.hash === location.hash) {
      window.scrollTo({top:returnPoint.top,behavior:'instant'})
    } else if (name === 'featured-works' && !wasOpen) {
      $('#featured-works').scrollIntoView({behavior:initial || motion.matches?'instant':'smooth'})
    } else if (!wasOpen && !switchTab) {
      window.scrollTo({top:0,behavior:'instant'})
      if (!initial) { const main = $('#main'); main.tabIndex=-1; main.focus({preventScroll:true}) }
    }
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]')
    if (!a || e.defaultPrevented || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return
    e.preventDefault()
    if (a.matches('.skip')) {
      $('#main').focus({preventScroll:true})
      window.scrollTo({top:0,behavior:'instant'})
      return
    }
    if (a.hash === location.hash && a.closest('.mast') && !a.matches('.logo')) {
      toggleMenu(false)
      if (menu.offsetWidth) menu.focus({preventScroll:true})
      window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'})
      return
    }
    if (a.hash !== location.hash) history.pushState(null, '', a.hash)
    route(false,a.matches('.logo'))
  })
  window.addEventListener('hashchange', () => route())
  route(true)
  if (!location.hash || location.hash === '#home') paint()
  try {
    const r = await library
    if (!r.ok) throw Error('内容载入失败')
    const data = await r.json()
    if (!Array.isArray(data.gallery) || !Array.isArray(data.posts)) throw Error('清单格式错误')
    site.gallery = data.gallery
    site.posts = data.posts
    const notes=site.writing=data.writing || {}
    for (const p of site.projects) if (notes[p.id]) p.note=notes[p.id]
    const recent=[['learning','在研究'],['finished','刚完成'],['reading','在读']]
    const lines=recent.filter(([key])=>notes[key]).map(([key,label])=>`<div><dt>${label}</dt><dd>${esc(notes[key])}</dd></div>`)
    const updates=$('#updates')
    updates.innerHTML=(notes.bio ? '<p>'+esc(notes.bio)+'</p>' : '')+(lines.length ? '<dl>'+lines.join('')+'</dl>' : '')
    updates.hidden=!updates.childElementCount
  } catch {
    site.loadError = true
  }
  loading = false
  if (!$('#coast-art')) showHighlights()
  if (/^#(gallery|paintings|personal|photo|posts?)([/?]|$)/.test(location.hash)) route(true)
  if (/^#work\//.test(location.hash) && site.projects.some(p=>p.note && location.hash==='#work/'+p.id)) route(true)
})()
