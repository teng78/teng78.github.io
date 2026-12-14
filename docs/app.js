(async () => {
  'use strict'
  try {
    const r = await fetch('library.json')
    if (!r.ok) throw Error('内容载入失败')
    const data = await r.json()
    if (!Array.isArray(data.gallery) || !Array.isArray(data.posts)) throw Error('清单格式错误')
    site.gallery = data.gallery
    site.posts = data.posts
  } catch {
    site.gallery = []
    site.posts = []
    site.loadError = true
  }
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const url = raw => {
    try { if (/^https?:$/.test(new URL(raw, location.href).protocol)) return esc(raw) } catch {}
    return '#home'
  }
  const external = (href, html, style = 'text-link') => `<a class="${style}" href="${url(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`
  const home = $('#homepage'), inner = $('.inner'), page = $('#page'), viewer = $('#viewer')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const defaultTitle = document.title
  let viewVersion = 0, selected = '全部', items = site.gallery, currentImage = 0
  $('#year').textContent = new Date().getFullYear()
  const links = p => [
    p.source ? external(p.source, icon('github') + ' 查看 GitHub', 'button') : '',
    p.url ? external(p.url, esc(p.action || '打开网站') + icon('out'), p.source ? 'button secondary' : 'button') : ''
  ].join('')

  function project(p, featured = false) {
    const title = esc(p.title)
    const image = p.cover ? `<img src="${url(p.cover)}" alt="${p.id === 'graph' ? '七个节点连成的图，绿色路径经过 1、3、5、7' : ''}" ${featured ? '' : 'loading="lazy"'}>` : ''
    return `<article class="project ${featured ? 'lead' : 'small'} ${image ? '' : 'plain'}">
      <div class="copy">
        <h3>${p.id === 'graph' ? '<span class="graph-icon">' + icon('graph') + '</span>' : ''}${title}</h3>
        <p>${esc(p.description)}</p>
        ${p.tags?.length ? '<ul class="tags">' + p.tags.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>' : ''}
        <div class="actions">${links(p)}</div>
      </div>${image}
    </article>`
  }
  const [first, ...rest] = site.projects
  $('#featured').innerHTML = first ? project(first, true) + `<div class="pair">${rest.slice(0,2).map(p => project(p)).join('')}</div>` : '<p>还没有公开的作品。</p>'

  function filters(root, all, active, apply) {
    const options = ['全部', ...new Set(all.map(x => x.type))]
    root.innerHTML = options.map(o => `<button type="button" aria-pressed="${o === active}">${esc(o)}</button>`).join('')
    root.onclick = e => {
      const chosen = e.target.closest('button')
      if (!chosen) return
      for (const b of $$('button', root)) b.setAttribute('aria-pressed', b === chosen)
      apply(chosen.textContent)
    }
  }
  function projects() {
    page.innerHTML = '<div class="heading"><h1>全部作品</h1><div class="filters" role="group" aria-label="按作品类型筛选"></div></div><div class="list"></div>'
    const show = type => {
      $('.list', page).innerHTML = site.projects.filter(p => type === '全部' || p.type === type)
        .map(p => `<article class="list-item"><div><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p></div><div class="actions">${links(p)}</div></article>`).join('')
    }
    filters($('.filters', page), site.projects, '全部', show)
    show('全部')
  }

  function credit(g) {
    const name = esc(g.credit || site.name)
    return (g.sample ? '示例 · ' : '') + (g.url ? external(g.url, name + icon('out'), 'author') : name)
  }
  const albumRoot = $('#gallery .photos')
  const albumFilters = $('#gallery .filters')
  const albumName = g => g.album?.trim() || g.type || '未分类'
  const albums = new Map()
  albumRoot.className = 'albums'

  function gallery(type) {
    selected = type
    items = []
    albums.clear()
    for (const g of site.gallery) {
      if (type !== '全部' && g.type !== type) continue
      const name = albumName(g)
      if (!albums.has(name)) albums.set(name, [])
      albums.get(name).push(g)
    }
    albumFilters.hidden = !site.gallery.length
    if (!albums.size) {
      albumRoot.innerHTML = '<p class="album-empty">还没有公开的影像。</p>'
      return
    }
    const covers = [...albums].map(([name, group]) => {
      const prints = group.slice(0, 3).map(g =>
        `<img loading="lazy" src="${url(g.thumb || g.src)}" alt="">`).join('')
      return `<button class="album-folder" type="button" data-album="${esc(name)}">
        <span class="album-cover" aria-hidden="true">${prints}</span>
        <span class="album-label"><strong>${esc(name)}</strong>
          <span>${group.length} 张 ${icon('arrow')}</span></span>
      </button>`
    })
    albumRoot.innerHTML = '<div class="album-index">' + covers.join('') + '</div>'
  }
  function openAlbum(name) {
    items = albums.get(name)
    const prints = items.map(g => `<figure>
      <a class="print" href="#photo/${encodeURIComponent(g.id)}" aria-label="查看大图，${esc(g.title)}">
        <img loading="lazy" src="${url(g.thumb || g.src)}" alt="${esc(g.alt || g.title)}">
      </a><figcaption><strong>${esc(g.title)}</strong><span>${credit(g)}</span></figcaption></figure>`)
    albumRoot.innerHTML = `<div class="album-bar">
      <button type="button" class="text-link album-back">${icon('arrow')} 所有相册</button>
      <h3>${esc(name)}</h3><span>${items.length} 张</span>
      </div><div class="album-grid">${prints.join('')}</div>`
  }
  function showImage(id) {
    if (!items.some(g => g.id === id)) {
      const match = site.gallery.find(g => g.id === id)
      if (!match) { location.replace('#gallery'); return }
      gallery('全部')
      filters(albumFilters, site.gallery, selected, gallery)
      openAlbum(albumName(match))
    }
    currentImage = items.findIndex(g => g.id === id)
    const g = items[currentImage], img = $('img',viewer)
    document.title = g.title + ' · L 的影像'
    img.alt = g.alt || g.title
    img.src = g.src
    $('figcaption',viewer).innerHTML = `<strong>${esc(g.title)}</strong><span>${esc(g.type)} · ${credit(g)}</span><small>${currentImage + 1} / ${items.length}</small>`
    for (const b of $$('.previous, .next', viewer)) b.hidden = items.length < 2
    if (!viewer.open) viewer.showModal()
  }
  function step(delta) {
    const g = items[(currentImage + items.length + delta) % items.length]
    history.replaceState(history.state, '', '#photo/' + encodeURIComponent(g.id))
    showImage(g.id)
  }
  function closeImage() {
    if (history.state?.fromGallery) history.back()
    else location.replace('#gallery')
  }
  albumRoot.addEventListener('click', e => {
    const folder = e.target.closest('.album-folder')
    if (folder) {
      openAlbum(folder.dataset.album)
      $('.album-back', albumRoot).focus({preventScroll:true})
      $('#gallery').scrollIntoView({behavior:motion.matches ? 'instant' : 'smooth'})
      return
    }
    if (e.target.closest('.album-back')) {
      const name = albumName(items[0])
      gallery(selected)
      const opener = $$('.album-folder', albumRoot).find(b => b.dataset.album === name)
      opener.focus({preventScroll:true})
      opener.scrollIntoView({block:'nearest',behavior:'instant'})
      return
    }
    const a = e.target.closest('.print')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    history.pushState({fromGallery: true}, '', a.hash)
    showImage(decodeURIComponent(a.hash.slice(7)))
  })
  $('.close', viewer).onclick = closeImage
  $('.previous', viewer).onclick = () => step(-1)
  $('.next', viewer).onclick = () => step(1)
  viewer.addEventListener('cancel', e => { e.preventDefault(); closeImage() })
  viewer.onclick = e => { if (e.target === viewer) closeImage() }
  viewer.onkeydown = e => {
    if (e.key === 'ArrowLeft') step(-1)
    if (e.key === 'ArrowRight') step(1)
  }
  let start
  viewer.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null }, {passive:true})
  viewer.addEventListener('touchend', e => {
    if (!start || e.touches.length) return
    const dx = e.changedTouches[0].clientX - start.clientX
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - start.clientY) * 1.7) step(dx < 0 ? 1 : -1)
    start = null
  }, {passive:true})
  filters(albumFilters, site.gallery, selected, gallery)
  gallery(selected)


  $('.reading').innerHTML = site.posts.map(p => `<a href="#post/${encodeURIComponent(p.id)}" class="entry">
    <time datetime="${esc(p.date)}">${esc(p.date).replaceAll('-', '.')}</time>
    <div><h3>${esc(p.title)}</h3><p>${esc(p.intro)}</p></div>${icon('arrow')}</a>`).join('') || '<p>还没有公开的随笔。</p>'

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
  async function readPost(p, version) {
    page.innerHTML = `<article class="essay"><h1>${esc(p.title)}</h1><div class="meta">${esc(p.date)}　${esc(p.note)}</div>
      <div class="prose" aria-busy="true">正在打开文章…</div>${p.url ? external(p.url,'阅读完整原文 ' + icon('out')) : ''}</article>`
    const prose = $('.prose', page)
    try {
      const r = await fetch(p.file)
      if (!r.ok) throw Error('无法读取文章')
      const text = await r.text()
      if (version === viewVersion) prose.innerHTML = markdown(text)
    } catch {
      prose.innerHTML = '文章没有加载成功。<button class="text-link">重新加载</button>'
      $('button',prose).onclick = () => readPost(p, version)
    } finally { prose.removeAttribute('aria-busy') }
  }
  if (site.loadError) {
    for (const target of [$('.reading'), $('#gallery .filters')]) {
      target.innerHTML = '<p>内容加载失败。<button class="text-link">重新加载</button></p>'
      $('button', target).onclick = () => location.reload()
    }
  }
  function active(section) {
    for (const a of $$('nav a')) {
      if (a.hash === '#' + section) a.setAttribute('aria-current','location')
      else a.removeAttribute('aria-current')
    }
  }
  const sections = ['home','works','gallery','posts','about']
  function sync() {
    if (home.hidden || viewer.open) return
    const last = sections.filter(name => document.getElementById(name).getBoundingClientRect().top < innerHeight * .33).pop()
    active(scrollY + innerHeight >= document.documentElement.scrollHeight - 2 ? 'about' : last || 'home')
  }
  function route(initial = false) {
    let [name, id] = location.hash.slice(1).split('/')
    try { id = decodeURIComponent(id || '') } catch { id = '' }
    const wasPhoto = viewer.open
    if (wasPhoto && name !== 'photo') viewer.close()
    viewVersion++
    const post = name === 'post' && site.posts.find(p => p.id === id)
    if (name === 'post' && !post) name = 'posts'
    const detail = Boolean(post || name === 'projects')
    const fromInner = home.hidden
    inner.hidden = !detail
    home.hidden = detail
    document.body.classList.toggle('subpage', detail)
    document.title = defaultTitle
    page.replaceChildren()
    if (detail) {
      active(post ? 'posts' : 'works')
      $('.back').href = post ? '#posts' : '#works'
      $('.back span').textContent = post ? '返回随笔' : '返回作品'
      document.title = (post ? post.title : '全部作品') + ' · L'
      if (post) readPost(post, viewVersion)
      else projects()
      window.scrollTo({top:0, behavior:'instant'})
      if (!initial) { const h = $('h1',page); h.tabIndex = -1; h.focus({preventScroll:true}) }
    } else if (name === 'photo') {
      if (!viewer.open) $('#gallery').scrollIntoView({behavior:'instant'})
      showImage(id)
    } else {
      name = sections.includes(name) ? name : 'home'
      if (!wasPhoto) {
        document.getElementById(name).scrollIntoView({behavior: initial || motion.matches || fromInner ? 'instant' : 'smooth'})
      }
      if (wasPhoto) sync()
      else active(name)
    }
  }
  // 同一个锚点也能再次滚动到目标，返回键仍按访问顺序工作。
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]')
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (a.hash !== location.hash) history.pushState(null, '', a.hash)
    route()
  })
  window.addEventListener('hashchange', () => route(true))
  window.addEventListener('scroll', sync, {passive:true})
  route(true)
  if (!(location.hash && location.hash !== '#home') && !motion.matches) {
    const hero = $('.coast')
    for (let i=0; i<27; i++) {
      const glint = document.createElement('i')
      glint.style.cssText = `left:${(i*37)%97}%;top:${(i*67)%91}%;animation-delay:${.35+(i%11)*.16}s`
      $('.light').appendChild(glint)
    }
    const paint = () => {
      if (motion.matches || home.hidden) return
      hero.classList.remove('opening')
      void hero.offsetWidth
      hero.classList.add('opening')
      setTimeout(() => hero.classList.remove('opening'), 4100)
    }
    paint()
    $('.logo').addEventListener('click', paint)
  }
})()
