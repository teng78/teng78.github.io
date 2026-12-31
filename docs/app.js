(async () => {
  'use strict'
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const home = $('#homepage'), inner = $('.inner'), page = $('#page'), viewer = $('#viewer')
  const screens = { home:'首页', works:'GitHub项目', courses:'课程网站', album:'摄影', posts:'手记', about:'关于' }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function setTheme(section, name) {
    document.body.className = (section==='home' ? '' : 'subpage ') + 'theme-' + section
    home.hidden = section !== 'home'
    const showcase = name === 'featured-works'
    $('#home').hidden = showcase
    $('#showcase').hidden = !showcase
    if (showcase) {
      document.title = '精选作品 · L'
      prepareShowcase()
    }
    const manage = $('footer .manage-link')
    manage.href = 'manage/' + (['album','posts'].includes(section) ? '#' + section : '')
    manage.textContent = section === 'album' ? '相册管理' : '内容管理'
  }
  const theme = $('.theme-toggle')
  function setDark(value) {
    theme.setAttribute('aria-pressed', String(value))
    document.documentElement.toggleAttribute('data-dark', value)
    $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()
  }
  setDark(prefersDark())
  theme.onclick = () => {
    darkPreference = String(!prefersDark())
    setDark(prefersDark())
    try { localStorage.setItem('dark', darkPreference) } catch {}
  }
  darkSystem.addEventListener('change', () => {
    if (darkPreference === 'auto') setDark(darkSystem.matches)
  })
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
  setupHomeLinks(site)
  const replacePhoto = createPhotoMotion(motion)
  const updateSky = createNightSky($('#about'),motion)
  const defaultTitle = document.title
  let items = [], currentImage = 0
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
    const action = esc(p.action || '打开网站')
    const primary = demo ? '<a class="button" href="#courses/graph-lab">试走最短路 '+icon('arrow')+'</a>'
      : p.review ? external(p.review,'项目复盘 '+icon('out'),'button review')
      : p.url ? external(p.url,action+' '+icon('out'),'button') : ''
    const code = p.source ? external(p.source,icon('github')+' <span>GitHub</span>',primary ? 'button secondary' : 'button') : ''
    const resource = (demo || p.review) && p.url ? external(p.url,action,demo ? 'text-link algorithm-index' : 'text-link') : ''
    return primary + code + resource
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
  function prepareShowcase() {
    if ($('#featured').childElementCount) return
    const [first, ...rest] = site.projects
    $('#featured').innerHTML = first ? project(first, true) + `<div class="pair">${rest.slice(0,2).map(p => project(p)).join('')}</div>` : '<p>还没有公开的作品。</p>'
    if ($('.path-demo')) connectPathDemo($('.path-demo'))
    if (!loading) showHighlights()
  }

  const credit = g => g.url ? external(g.url, esc(g.credit || site.name) + icon('out'), 'author') : esc(g.credit || site.name)
  const albumName = g => g.album?.trim() || '日常'
  const album = createAlbum($('#album'), {openViewer, albumName, esc, url})
  const photoZoom = createPhotoZoom(viewer, step)
  let returnPoint
  function openViewer(group, id) {
    items = group
    returnPoint = {hash:location.hash,top:scrollY}
    history.pushState({fromGallery: true}, '', '#photo/' + encodeURIComponent(id))
    showImage(id)
  }
  function showImage(id, direction = 0) {
    photoZoom.reset()
    currentImage = items.findIndex(g => g.id === id)
    const g = items[currentImage]
    document.title = g.title + ' · L 的影像'
    const place = g.place || g.pin?.city
    const details = [albumName(g), place === albumName(g) ? '' : place, g.taken, g.camera]
    $('figcaption',viewer).innerHTML = `<strong>${esc(g.title)}</strong><span>${[...details.filter(Boolean).map(esc), credit(g)].join(' · ')}</span><small>${currentImage + 1} / ${items.length}</small>`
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
    else location.replace('#album')
  }
  $('.close', viewer).onclick = closeImage
  $('.previous', viewer).onclick = () => step(-1)
  $('.next', viewer).onclick = () => step(1)
  $('.photo-status button', viewer).onclick = () => showImage(items[currentImage].id)
  viewer.addEventListener('cancel', e => {
    e.preventDefault()
    if (photoZoom.active()) photoZoom.reset()
    else closeImage()
  })
  viewer.onclick = e => { if (e.target === viewer && !e.defaultPrevented) closeImage() }
  viewer.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    step(e.key === 'ArrowLeft' ? -1 : 1)
  }
  function showHighlights() {
    const highlights = site.gallery.slice(0,3)
    $('#highlights').hidden = !highlights.length
    if (!highlights.length) return
    const name = albumName(highlights[0])
    const same = highlights.every(g => albumName(g) === name)
    const count = site.gallery.filter(g => albumName(g) === name).length
    $('.series-info').innerHTML = same ? `<a href="#album/${encodeURIComponent(name)}">${esc(name)}<span>${count} 张 ${icon('arrow')}</span></a>` : ''
    $('.selection').innerHTML = highlights.map(g => `<a href="#photo/${encodeURIComponent(g.id)}"><img loading="lazy" src="${url(g.thumb||g.src)}" alt="${esc(g.alt || g.title)}"><strong>${esc(g.title)}</strong>${same ? '' : '<small>'+esc(albumName(g))+'</small>'}</a>`).join('')
    $('.selection').onclick = e => {
      const a = e.target.closest('a')
      if (!a || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      e.preventDefault()
      const id = decodeURIComponent(a.hash.slice(7))
      const pick = highlights.find(g => g.id === id)
      openViewer(site.gallery.filter(g => albumName(g) === albumName(pick)),id)
    }
  }
  const journal = createNotes($('#posts'), {esc, icon, external})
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
  let activeSection, closeCourses, closeProjects, projectReturn
  function route(initial = false, replay = false) {
    const [path] = location.hash.slice(1).split('?')
    let [name,id=''] = path.split('/')
    try { id = decodeURIComponent(id) } catch { id = '' }
    if (name === 'paintings') {
      name = 'home'
      history.replaceState(null, '', '#home')
    } else if (name === 'gallery' || name === 'personal') {
      name = 'album'
      history.replaceState(null, '', '#album' + (id ? '/' + encodeURIComponent(id) : ''))
    }
    toggleMenu(false)
    const art = name === 'photo' && site.gallery.find(g => g.id === id)
    if (art && !initial && history.state?.fromGallery && items.some(g => g.id === id)) {
      showImage(id)
      return
    }
    const article = name === 'post' && site.posts.find(p=>p.id === id)
    const section = name === 'photo' || name === 'albums' ? 'album'
      : name === 'post' ? 'posts' : name === 'projects' || name === 'work' ? 'works'
      : Object.hasOwn(screens,name) ? name : 'home'
    navigation.mark(section)
    const changing = !initial && section !== activeSection && !art && !viewer.open
    navigation.swap(changing, () => {
      activeSection = section
      render({name,id,section,art,article,initial})
      if (replay && !motion.matches) {
        for (const animation of $('.agent').getAnimations({subtree:true})) animation.currentTime = 0
      }
    })
  }
  function render({name,id,section,art,article,initial}) {
    const wasOpen = viewer.open
    // Remember the list before replacing it with a project's detail view.
    if (section !== 'works') projectReturn = null
    else if (name === 'work' && $('.repo-grid',page)) projectReturn = {id, top:scrollY}
    if (wasOpen && !art) {
      photoZoom.reset()
      viewer.close()
    }
    if (!$('#posts').hidden) journal.close(section !== 'posts')
    document.title = article ? article.title + ' · L' : section === 'home' ? defaultTitle : screens[section] + ' · L'
    setTheme(section,name)
    $('#album').hidden = section !== 'album'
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
    let top = 0, focus
    if (section === 'posts') {
      top = journal.show(site.posts, article, loading, site.loadError)
    } else if (section === 'courses') {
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
      } else {
        closeProjects=renderProjects(page,site,{icon,esc,external,links})
        if (projectReturn) {
          top=projectReturn.top
          focus=$('.repo-grid h2 a[href="#work/'+encodeURIComponent(projectReturn.id)+'"]',page)
          projectReturn=null
        }
      }
    } else if (section === 'album') {
      if (!wasOpen || returnPoint?.hash !== location.hash) {
        items = album.show(name === 'album' ? id : '', loading, site.loadError, name === 'albums')
      } else document.title = $('#album-title').textContent + ' · L'
      if (art) {
        returnPoint = null
        showImage(id)
        return
      }
      if (name === 'photo' && !loading && !site.loadError) history.replaceState(null, '', '#album')
    }
    if (wasOpen && returnPoint?.hash === location.hash) {
      window.scrollTo({top:returnPoint.top,behavior:'instant'})
    } else if (!wasOpen) {
      window.scrollTo({top,behavior:'instant'})
      if (!initial) {
        const main = $('#main')
        main.tabIndex=-1
        const target = focus || main
        target.focus({preventScroll:true})
      }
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
  try {
    const r = await library
    if (!r.ok) throw Error('内容载入失败')
    const data = await r.json()
    if (!Array.isArray(data.gallery) || !Array.isArray(data.posts)) throw Error('清单格式错误')
    site.gallery = data.gallery.filter(g => g && !g.sample && !['油画','AI 油画'].includes(g.type))
    album.setPhotos(site.gallery, data.writing)
    site.posts = data.posts.sort((a,b) => b.date.localeCompare(a.date))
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
  if (!site.loadError) updateHomeStats(site)
  if ($('#featured').childElementCount) showHighlights()
  if (/^#(albums?|photo|posts?)([/?]|$)/.test(location.hash)) route(true)
  if (/^#work\//.test(location.hash) && site.projects.some(p=>p.note && location.hash==='#work/'+p.id)) route(true)
})()
