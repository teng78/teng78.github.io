// A long exposure above L's coast. Only the celestial sphere rotates.
// The sky, headlands, light and sea are drawn from scratch in canvas coordinates.
function createNightSky(section, motion) {
  const canvas = section.querySelector('canvas')
  const button = section.querySelector('.sky-toggle')
  const screen = canvas.getContext('2d')
  if (!screen) {
    button.hidden = true
    return () => {}
  }
  const source = './night-layers.js?v=3e4eda27d7'
  let scene, frame, last, elapsed = 0, paused = motion.matches, inView = true
  let worker, pending, resizeTimer, releaseTimer, entrance, revealStart = -1
  let useWorker = typeof Worker === 'function' && 'OffscreenCanvas' in window
  canvas.width = 0

  function draw(layers = scene) {
    const {w,h,sea,x,y,r,unit,lampX,lampY,sky,stars,land,lamp,ripples} = layers
    const c = screen
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const light = Math.min(1,(elapsed-revealStart)/.25)
    if (!sky || light<1) c.clearRect(0,0,w,h)
    if (sky) {
      c.save()
      c.globalAlpha = light
      c.drawImage(sky,0,0,w,sea)
      c.translate(x,y)
      c.rotate(-elapsed*.028)
      c.drawImage(stars,-r,-r)
      c.restore()
    }
    c.drawImage(land,0,0)
    const pulse = .5+.5*Math.cos(elapsed*1.1)
    const reach = Math.cos(elapsed*.72+.5)
    c.save()
    c.translate(lampX,lampY)
    c.scale(unit,unit)
    c.globalCompositeOperation = 'lighter'
    const beam = c.createLinearGradient(0,0,-290*reach,0)
    beam.addColorStop(0,'rgba(255,212,131,'+(.22*Math.abs(reach))+')')
    beam.addColorStop(1,'rgba(255,163,111,0)')
    c.fillStyle = beam
    c.beginPath()
    c.moveTo(0,-3)
    c.lineTo(-reach*293,-33)
    c.lineTo(-reach*293,20)
    c.lineTo(0,4)
    c.fill()
    const size = lamp.height/2, radius = size/unit
    c.globalAlpha = .45+pulse*.25
    c.drawImage(lamp,0,0,2*size,2*size,-radius,-radius,2*radius,2*radius)
    c.globalAlpha = 1
    c.drawImage(lamp,2*size,0,2*size,2*size,-radius,-radius,2*radius,2*radius)
    c.fillStyle = '#ffc270'
    for (let i=0; i<ripples.length; i+=3) {
      const t = ripples[i], dx = ripples[i+1]
      const dy = (sea-lampY)/unit+t*160+Math.sin(elapsed*2+dx)*.8
      c.globalAlpha = (.22+.68*pulse)*Math.abs(Math.cos(3*t+elapsed+dx))*(1-t)**2
      c.fillRect(dx,dy,ripples[i+2],.7)
    }
    c.restore()
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (now-last<1000/30-1) return
    elapsed += Math.min(.1,(now-last)/1000)
    last = now
    draw()
  }
  function dispose(layers) {
    if (!layers) return
    for (const layer of [layers.sky,layers.stars,layers.land,layers.lamp]) layer?.close?.()
  }
  function cancelRender() {
    clearTimeout(resizeTimer)
    worker?.terminate()
    dispose(pending?.coast)
    worker = pending = null
  }
  function render(size) {
    const present = layers => {
      if (pending !== size) return dispose(layers)
      if (layers.land) {
        size.coast = layers
        // Skip the intermediate frame when paused or rotating the device.
        if (!scene && !paused) {
          draw(layers)
          entrance = canvas.animate({opacity:[0,1]}, {duration:190,easing:'ease-out'})
        }
        return
      }
      const next = {...size.coast,...layers}
      size.coast = null
      cancelRender()
      if (!scene) revealStart = paused ? -1 : elapsed
      dispose(scene)
      scene = next
      button.hidden = false
      draw()
      update()
    }
    const fallback = async () => {
      useWorker = false
      worker?.terminate()
      worker = null
      dispose(size.coast)
      size.coast = null
      try {
        const {nightLayers} = await import(source)
        const chunks = nightLayers(size)
        while (pending === size) {
          const {value,done} = chunks.next()
          if (done) break
          if (value) present(value)
          await new Promise(resolve=>setTimeout(resolve))
        }
      } catch {
        if (pending !== size) return
        cancelRender()
        button.hidden = !scene
      }
    }
    if (!useWorker) return fallback()
    try {
      worker = new Worker(source,{type:'module'})
      worker.onmessage = ({data}) => present(data)
      worker.onerror = event => {
        event.preventDefault()
        if (pending === size) fallback()
      }
      worker.postMessage(size)
    } catch { fallback() }
  }

  // Keep the previous frame while the viewport changes. Only the final size
  // gets new bitmaps and an older worker can never overwrite the new one.
  const resize = new ResizeObserver(([{contentRect}]) => {
    if (section.hidden || document.hidden) return
    const width = Math.round(contentRect.width), height = Math.round(contentRect.height)
    if (!width || !height) return
    const matches = s => s?.width===width && s.height===height
    if (matches(pending)) return
    const resizing = !!(pending || scene)
    cancelRender()
    if (matches(scene)) return
    pending = {width,height,dpr:devicePixelRatio}
    if (resizing) resizeTimer = setTimeout(()=>render(pending),120)
    else render(pending)
  })
  // On short phones the entire canvas can scroll above the contact links.
  const visibility = new IntersectionObserver(([entry]) => {
    if (section.hidden || document.hidden || inView === entry.isIntersecting) return
    inView = entry.isIntersecting
    update()
  })
  function update() {
    cancelAnimationFrame(frame)
    const active = !section.hidden && !document.hidden
    if (!active || paused) entrance?.cancel()
    if (active) {
      if (scene && paused && elapsed-revealStart<.25) {
        revealStart = -1
        draw()
      }
      clearTimeout(releaseTimer)
      resize.observe(canvas)
      visibility.observe(canvas)
    } else {
      resize.disconnect()
      visibility.disconnect()
      inView = true
      cancelRender()
      if (!scene && canvas.width) canvas.width = 0
      // Retain just one scene for quick back-and-forth navigation.
      if (section.hidden && scene) {
        clearTimeout(releaseTimer)
        releaseTimer = setTimeout(()=>{
          dispose(scene)
          scene = null
          canvas.width = 0
        },12000)
      }
    }
    const playing = active && !paused
    button.classList.toggle('playing',playing)
    button.title = playing ? '暂停星轨动画' : '播放星轨动画'
    button.setAttribute('aria-label',button.title)
    if (playing && scene && inView) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  button.onclick = () => { paused = !paused; update() }
  motion.addEventListener('change',() => { paused = motion.matches; update() })
  document.addEventListener('visibilitychange',update)
  return update
}
