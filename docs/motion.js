// Keep navigation live while the two page surfaces trade places.
function createSiteMotion(preference, site) {
  const nav = document.querySelector('#navigation')
  const links = [...nav.querySelectorAll('a')]
  const line = document.createElement('span')
  line.className = 'nav-line'
  line.ariaHidden = 'true'
  let slide, transition, fallback, destination
  const entrances = {
    home:'translateY(-10px)', works:'scaleY(.975)', courses:'perspective(160vw) rotateY(5deg)',
    gallery:'translateY(18px)', paintings:'scale(.98)', personal:'translateX(-17px)',
    posts:'scaleX(.975)', about:'translateY(-5px) scale(.99)'
  }

  function mark(section) {
    destination = section
    const next = links.find(link => link.hash === '#' + section)
    if (line.parentElement === next) return
    const from = line.getBoundingClientRect()
    slide?.cancel()
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current')
    next.setAttribute('aria-current','page')
    next.append(line)
    if (preference.matches) return
    const to = line.getBoundingClientRect()
    document.documentElement.style.setProperty('--origin',to.width ? to.left+to.width/2+'px' : '72%')
    if (!from.width || !to.width) return
    // Start at the current painted position, even on a second click mid-flight.
    slide = line.animate([
      {transform:`translateX(${from.left-to.left}px) scaleX(${from.width/to.width})`},
      {transform:'none'}
    ], {duration:300, easing:'cubic-bezier(.2,.82,.25,1)'})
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
    slide?.cancel()
    transition?.skipTransition()
    fallback?.cancel()
  })

  // A short hover or keyboard focus predicts the next destination. Warm only
  // its first visible art, never a whole album or an unrelated page.
  const images = {
    works:site.projects.map(project=>project.model),
    courses:['assets/lab-base.webp','assets/return-key.webp',site.courses[0]?.illustration,
      'assets/book-shade.png','assets/book-edge.png','assets/spine.png'],
    gallery:['assets/darkroom-workbench.webp'],
    paintings:['gilt-frame.webp','panelling.webp','golden-light.webp','gallery-lamp.webp',
      'wall-rails.png','wall-trim.png'].map(file=>'assets/'+file),
    personal:['assets/night-lake.webp','assets/travel-map.svg'],
    posts:['assets/lamplight.webp','assets/journal-hide.webp','assets/journal-spread.webp'],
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
        if (key === 'gallery') images[key].push(site.gallery.find(g=>g.type==='摄影')?.src)
        if (key !== 'works') document.fonts.load('470 1em Reading').catch(() => {})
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

// Leave the last decoded photograph on the desk until the next is ready.
// Each roll and the dialog can have one pending decode and one outgoing print.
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
  return async function replace(figure, photo, direction, caption) {
    const image = new Image()
    image.alt = photo.alt || photo.title
    image.src = photo.src
    pending.set(figure,image)
    figure.setAttribute('aria-busy','true')
    const previous = figure.querySelector('img')
    // Show the thumbnail straight away when opening from the wall.
    if (!direction) {
      previous.alt = image.alt
      previous.src = photo.thumb || photo.src
    }
    try {
      await image.decode()
    } catch {
      // A broken original should never leave the previous photograph labelled
      // as the next one. Show the thumbnail, or the image's own alt text.
      if (photo.thumb) image.src = photo.thumb
    }
    if (pending.get(figure) !== image || !figure.isConnected) return
    pending.delete(figure)
    figure.removeAttribute('aria-busy')
    const dialog = figure.closest('dialog')
    if (dialog && !dialog.open) return
    const animate = direction && !preference.matches && previous.naturalWidth && figure.offsetWidth
    const stage = dialog || figure.closest('#gallery')
    stage.querySelector('.departing')?.remove()
    if (animate) {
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
    if (caption) figure.querySelector('figcaption').innerHTML = caption
  }
}
