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

  function credit(g) {
    const name = esc(g.credit || site.name)
    return (g.sample ? '示例 · ' : '') + (g.url ? external(g.url, name + icon('out'), 'author') : name)
  }
  const albumRoot = $('#gallery .photos')
  const medium = g => g.type === '摄影' ? 'gallery' : g.type === '个人精选' ? 'personal' : 'paintings'
  const albumName = g => g.album?.trim() || g.type || '未分类'
  const albums = new Map()
  albumRoot.className = 'albums'

  function gallery(type) {
    selected = type
    items = []
    albums.clear()
    for (const g of site.gallery) {
      if (medium(g) !== type) continue
      const name = albumName(g)
      if (!albums.has(name)) albums.set(name, [])
      albums.get(name).push(g)
    }

    if (!albums.size) {
      albumRoot.innerHTML = type === 'personal'
        ? `<div class="postcard"><img src="assets/postage.svg" alt="海岸小路与落日的旅行邮票插画">
            <div><h3>路上，和日常。</h3><p>旅途中的风景，日常里的小事。</p>
            <p class="album-empty">第一本相册还在路上。</p></div></div>`
        : '<p class="album-empty">还没有公开的影像。</p>'
      return
    }
    const covers = [...albums].map(([name, group]) => {
      const prints = (group[0]?.id === "green-01" && group.length >= 6 ? [group[0],group[4],group[5]] : group.slice(0, 3)).map(g =>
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
      gallery(medium(match))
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
    else location.replace('#' + selected + '/' + encodeURIComponent(albumName(items[currentImage])))
  }
  albumRoot.addEventListener('click', e => {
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
  const own = site.gallery.filter(g => !g.sample)
  const highlights = own.filter(g => medium(g) === 'personal').slice(0,3)
  const paintings = ['green-01','green-05','green-07'].map(id => own.find(g => g.id===id)).filter(Boolean)
  for (const g of [...own.filter(g => medium(g)==='gallery'), ...paintings]) {
    if (highlights.length < 3 && !highlights.includes(g)) highlights.push(g)
  }
  for (const item of own) if (highlights.length < 3 && !highlights.includes(item)) highlights.push(item)
  $('#highlights').hidden = !highlights.length
  $('.selection').innerHTML = highlights.map(g => `<a href="#photo/${encodeURIComponent(g.id)}"><img loading="lazy" src="${url(g.thumb||g.src)}" alt="${esc(g.alt)}"><strong>${esc(g.title)}</strong></a>`).join('')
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
    for (const target of [$('.reading')]) {
      target.innerHTML = '<p>内容加载失败。<button class="text-link">重新加载</button></p>'
      $('button', target).onclick = () => location.reload()
    }
  }
  const menu = $('.menu')
  function toggleMenu(open) {
    $('.mast').classList.toggle('expanded', open)
    menu.setAttribute('aria-expanded', String(open))
    $('span', menu).textContent = open ? '收起' : '目录'
  }
  menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true')
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && menu.getAttribute('aria-expanded')==='true') {
      toggleMenu(false)
      menu.focus()
    }
  })
  document.addEventListener('click',e=>{ if (!e.target.closest('.mast')) toggleMenu(false) })
  const screens = { home:'首页', works:'GitHub 项目', courses:'课程网站', gallery:'摄影', paintings:'油画', personal:'个人精选', posts:'随笔', about:'关于' }
  const tones = {home:'#bce6fe', works:'#081520', gallery:'#1b1917', paintings:'#fff04c', personal:'#e1efe7', courses:'#f4f1e6', posts:'#f7f5ee', about:'#bbdef5'}
  function route(initial = false) {
    let [name,id=''] = location.hash.slice(1).split('/')
    try { id = decodeURIComponent(id) } catch { id = '' }
    toggleMenu(false)
    const art = name === 'photo' && site.gallery.find(g => g.id === id)
    const article = name === 'post' && site.posts.find(p=>p.id === id)
    const section = art ? medium(art) : name === 'photo' ? 'gallery'
      : name === 'post' ? 'posts' : name === 'projects' ? 'works'
      : Object.hasOwn(screens,name) ? name : 'home'
    const wasOpen = viewer.open
    if (wasOpen && !art) viewer.close()
    viewVersion++
    document.title = article ? article.title + ' · L' : section === 'home' ? defaultTitle : screens[section] + ' · L'
    document.body.className = (section==='home' ? '' : 'subpage ') + 'theme-' + section
    $('meta[name=theme-color]').content = tones[section]
    for (const a of $$('nav a')) {
      if (a.hash === '#' + section) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    home.hidden = section !== 'home'
    const isAlbums = ['gallery','paintings','personal'].includes(section)
    $('#gallery').hidden = !isAlbums
    $('#posts').hidden = section !== 'posts' || !!article
    $('#about').hidden = section !== 'about'
    inner.hidden = !article && section !== 'works' && section !== 'courses'
    $('.back').hidden = !article
    page.replaceChildren()
    if (article) readPost(article,viewVersion)
    else if (section === 'works' || section === 'courses') {
      renderSection(page,section,site,{icon,esc,external,links})
    } else if (isAlbums) {
      $('#gallery h2').textContent = screens[section]
      $('#gallery .manage-link').href='manage/#'+section
      if (site.loadError) {
        albumRoot.innerHTML='<p>影像加载失败。<button class="text-link">重新加载</button></p>'
        $('button',albumRoot).onclick=()=>location.reload()
      } else if (art) {
        showImage(id)
        return
      } else if (!(wasOpen && selected===section && items.length && albumName(items[0])===id)) {
        gallery(section)
        if (albums.has(id)) openAlbum(id)
      }
    }
    if (name === 'featured-works') {
      $('#featured-works').scrollIntoView({behavior:initial || motion.matches?'instant':'smooth'})
    } else if (!wasOpen) {
      window.scrollTo({top:0,behavior:'instant'})
      if (!initial) { const main = $('#main'); main.tabIndex=-1; main.focus({preventScroll:true}) }
    }
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]')
    if (!a || e.defaultPrevented || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return
    e.preventDefault()
    if (a.hash !== location.hash) history.pushState(null, '', a.hash)
    route()
  })
  window.addEventListener('hashchange', () => route(true))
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
    $('.logo').addEventListener('click', () => requestAnimationFrame(paint))
  }
})()
