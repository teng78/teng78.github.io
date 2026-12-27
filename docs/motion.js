// Keep navigation live while the two page surfaces trade places.
function createSiteMotion(preference, site) {
  const nav = document.querySelector('#navigation')
  const links = [...nav.querySelectorAll('a')]
  const dot = document.createElement('span')
  dot.className = 'nav-dot'
  dot.ariaHidden = 'true'
  const sparks = Array.from({length:5}, () => dot.appendChild(document.createElement('i')))
  let activeLink, transition, fallback, destination
  const entrances = {
    home:'translateY(-10px)', works:'scaleY(.975)', courses:'perspective(160vw) rotateY(5deg)',
    album:'translateY(18px)',
    posts:'translateY(8px)', about:'translateY(-5px) scale(.99)'
  }

  function stopJump() {
    for (const animation of dot.getAnimations({subtree:true})) animation.cancel()
  }

  // Anchor the resting dot to the link. Measure the moving spark before
  // cancelling so a change of direction starts where the visitor saw it.
  function jump(next) {
    if (dot.parentElement === next) return
    const from = sparks[0].getBoundingClientRect()
    stopJump()
    next.append(dot)
    if (!from.width || preference.matches) return
    const to = dot.getBoundingClientRect()
    if (!to.width) return
    const dx = from.left + from.width/2 - (to.left + to.width/2)
    const dy = from.top - to.top
    // Keep even the longest jump clear of the text above it.
    const height = 5 + 1.25*Math.min(1,Math.abs(dx)/120)
    const pulse = t => Math.sin(Math.PI*Math.min(1,Math.max(0,t)))
    // Four smaller sparks follow the same arc with a short delay. All
    // movement and fading run on transform and opacity, with no idle loop.
    sparks.forEach((spark,i) => {
      const size = i ? (5.4-.8*i)/6 : 1
      const frames = Array.from({length:21}, (_,step) => {
        const t = step/20
        const phase = Math.max(0,t-i*.038)
        const u = Math.min(1,phase/.82)
        const remaining = 1-u*u*(3-2*u)
        const lift = pulse(phase/.72)
        const bounce = 2.3*pulse((phase-.72)/.11) - 1.6*pulse((phase-.83)/.17)
        const y = dy*remaining*(1-lift) - height*lift + bounce
        const stretch = i ? size : 1+.4*pulse(t/.8)
        return {
          transform:`translate(${dx*remaining}px,${y}px) scale(${stretch},${size})`,
          opacity:i ? pulse(t)*(.92-.14*i) : 1
        }
      })
      spark.animate(frames,{duration:475})
    })
  }

  // View transitions can fire pointerover again under a stationary cursor.
  // Only real movement should preview a different link after a route change.
  nav.addEventListener('pointermove', e => {
    const link = e.target.closest('a')
    if (link && e.pointerType !== 'touch') jump(link)
  })
  nav.addEventListener('pointerleave', () => jump(nav.querySelector('a:focus-visible') || activeLink))
  nav.addEventListener('focusin', e => {
    if (e.target.matches('a:focus-visible')) jump(e.target)
  })
  nav.addEventListener('focusout', e => {
    if (!nav.contains(e.relatedTarget)) jump(activeLink)
  })

  function mark(section) {
    destination = section
    const next = links.find(link => link.hash === '#' + section)
    if (activeLink === next) return
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current')
    next.setAttribute('aria-current','page')
    activeLink = next
    jump(next)
    const to = next.getBoundingClientRect()
    document.documentElement.style.setProperty('--origin',to.width ? to.left+to.width/2+'px' : '72%')
  }

  function swap(animate, render) {
    const root = document.documentElement
    const interrupted = transition
    transition = null
    interrupted?.skipTransition()
    delete root.dataset.destination
    root.classList.remove('capturing')
    fallback?.cancel()
    if (!animate || preference.matches || document.hidden) return render()
    if (!document.startViewTransition) {
      render()
      const origin = destination === 'courses' ? '0 38vh' : '50% 38vh'
      fallback = document.querySelector('#main').animate({
        transform:[entrances[destination],'none'],transformOrigin:[origin,origin],opacity:[.65,1]
      }, {duration:180,easing:'ease-out'})
      return
    }
    // A skipped transition still invokes its callback. Only render the latest
    // destination. Do not queue a second capture during rapid navigation.
    if (interrupted) return render()
    root.dataset.destination = destination
    root.classList.add('capturing')
    const current = document.startViewTransition(() => {
      if (current !== transition) return
      root.classList.remove('capturing')
      render()
    })
    transition = current
    current.ready.catch(() => {}) // skipTransition rejects ready.
    current.finished.then(() => {
      if (transition !== current) return
      transition = null
      delete root.dataset.destination
    })
  }
  preference.addEventListener('change', () => {
    if (!preference.matches) return
    stopJump()
    transition?.skipTransition()
    fallback?.cancel()
  })

  // A short hover or keyboard focus predicts the next destination. Warm only
  // its first visible art, never a whole album or an unrelated page.
  const images = {
    works:site.projects.map(project=>project.model),
    courses:['assets/lab-base.webp','assets/return-key.webp',site.courses[0]?.illustration,
      'assets/book-shade.png','assets/book-edge.png','assets/spine.png'],
    album:[],
    posts:[],
    about:[]
  }
  if (!navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType)) {
    let timer
    const cancel = () => clearTimeout(timer)
    function warm(event) {
      const link = event.target.closest('a')
      if (!link || link.hasAttribute('aria-current')) return
      cancel()
      const key = link.hash.slice(1)
      timer = setTimeout(() => {
        if (!images[key]) return
        if (key !== 'works') document.fonts.load('470 1em Reading').catch(() => {})
        const latest = site.posts[0]
        if (key === 'posts' && latest?.share === 'card') images.posts.push('posts/'+encodeURIComponent(latest.id)+'/cover.jpg')
        for (const src of images[key]) {
          if (!src) continue
          const img = new Image()
          img.fetchPriority = 'low'
          img.src = src
          img.decode().catch(() => {})
        }
        delete images[key]
      }, event.type === 'pointerover' ? 75 : 0)
    }
    nav.addEventListener('pointerover',warm)
    nav.addEventListener('pointerleave',cancel)
    nav.addEventListener('focusin',warm)
    nav.addEventListener('pointerdown',warm)
  }
  return {mark,swap}
}

// A cached preview can arrive well before the high-resolution photo.
function createPhotoMotion(preference) {
  const pending = new WeakMap()
  const playing = new Set()
  preference.addEventListener('change', () => {
    if (preference.matches) for (const animation of playing) animation.cancel()
  })
  function play(element, frames, duration, done) {
    const animation = element.animate(frames,{duration,easing:'cubic-bezier(.2,.75,.22,1)'})
    playing.add(animation)
    animation.onfinish = animation.oncancel = () => {
      playing.delete(animation)
      done?.()
    }
  }
  function display(figure, image, direction) {
    const previous = figure.querySelector('img')
    const stage = figure.closest('dialog')
    const animate = direction && !preference.matches && previous.naturalWidth && figure.offsetWidth
    if (animate) {
      stage.querySelector('.departing')?.remove()
      const ghost = document.createElement('div')
      ghost.className = 'departing'
      ghost.inert = true
      ghost.setAttribute('aria-hidden','true')
      // Only the photograph moves. The transient layer has no controls.
      const rect = previous.getBoundingClientRect()
      const box = stage.getBoundingClientRect()
      ghost.style.left = rect.left-box.left+'px'
      ghost.style.top = rect.top-box.top+'px'
      ghost.style.width = rect.width+'px'
      ghost.style.height = rect.height+'px'
      ghost.style.backgroundImage = 'url('+JSON.stringify(previous.currentSrc)+')'
      stage.append(ghost)
      play(ghost,[{opacity:1},{opacity:0,transform:`translateX(${-direction*14}px)`}],165,()=>ghost.remove())
      play(figure,[{opacity:.22,transform:`translateX(${direction*16}px)`},{opacity:1,transform:'none'}],235)
    }
    previous.replaceWith(image)
  }
  return async function replace(figure, photo, direction) {
    const stage = figure.closest('dialog')
    const status = stage.querySelector('.photo-status')
    const zoom = stage.querySelector('.photo-zoom')
    // Disabling or hiding the focused control would send arrow keys to the page.
    if (stage.open && (document.activeElement === zoom || status.contains(document.activeElement))) {
      stage.querySelector('.close').focus({preventScroll:true})
    }
    zoom.disabled = true
    status.hidden = false
    status.querySelector('button').hidden = true
    status.querySelector('span').hidden = false
    figure.setAttribute('aria-busy','true')
    const make = src => {
      const img = new Image()
      img.alt = photo.alt || photo.title
      img.draggable = false
      img.fetchPriority = 'high'
      img.src = src
      return img
    }
    const image = make(photo.src)
    const preview = photo.thumb && photo.thumb !== photo.src ? make(photo.thumb) : null
    pending.set(figure,image)
    const current = () => pending.get(figure) === image && stage.open
    if (!direction) display(figure, preview || image, 0)
    else if (preview) {
      preview.decode().then(() => {
        if (!current()) return
        display(figure, preview, direction)
        direction = 0
      }).catch(() => {})
    }
    let ready = true
    try { await image.decode() } catch { ready = false }
    if (!current()) return
    pending.delete(figure)
    if (ready) {
      if (image !== figure.querySelector('img')) display(figure, image, direction)
    } else if (direction) display(figure, preview || image, 0)
    figure.removeAttribute('aria-busy')
    status.hidden = ready
    status.querySelector('span').hidden = true
    status.querySelector('button').hidden = ready
    zoom.disabled = !ready
  }
}
