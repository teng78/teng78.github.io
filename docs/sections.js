// Public pages share content, but each has its own materials and typography.
function renderSection(root, route, site, {icon, esc, external, links}) {
  const pa = site.projects.find(p => p.id === 'ics')
  const others = site.projects.filter(p => p.id !== 'ics')
  if (route === 'courses') {
    const figure = c => {
      if (!c.illustration) return ''
      return `<figure>
        ${c.notation ? `<span class="course-notation" aria-hidden="true">${esc(c.notation)}</span>` : ''}
        <div class="course-figure">
          <img class="course-art" src="${esc(c.illustration)}" width="1350" height="500" alt="${esc(c.alt)}">
          ${c.id === 'ics-lab' ? '<span class="terminal-output" aria-hidden="true">hello</span>' : ''}
          ${c.id === 'graph-lab' ? `<svg viewBox="0 0 1350 500" aria-hidden="true">
            <path pathLength="1" d="M147 273 383 120 765 119 1178 251"/>
          </svg>` : ''}
        </div>
        ${c.question ? `<figcaption>${esc(c.question)}</figcaption>` : ''}
      </figure>`
    }
    root.innerHTML = `<div class="course-page">
      <div class="course-heading">
        <h1>课程网站</h1>
        <img src="assets/paper-flight.svg" width="440" height="86" alt="">
      </div>
      ${site.courses.map(c => `<article class="course-book" data-course="${esc(c.id)}">
        ${figure(c)}
        <div class="course-copy">
          <header><h2>${esc(c.title)}</h2>${c.name ? `<span lang="en">${esc(c.name)}</span>` : ''}</header>
          <p>${esc(c.description)}</p>
          <ul class="syllabus">${c.topics.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
          <div class="course-links">${c.links.map(l=>external(l.url,esc(l.title)+icon('out'))).join('')}</div>
        </div>
      </article>`).join('')}
    </div>`
    return
  }
  root.innerHTML = `<div class="repository">
    <div class="repo-title">
      <h1>GitHub 项目</h1>
      ${external(site.github,icon('github') + ' teng78 ' + icon('out'))}
    </div>
    ${pa ? `<article class="workbench">
      <div class="work-copy">
        <h2>${esc(pa.title)}</h2>
        <p>${esc(pa.description)}</p>
        <ul class="systems"><li>C</li><li>RISC-V 32</li><li>NEMU</li></ul>
        <div class="actions">${links(pa)}${pa.review ? external(pa.review,'项目复盘 '+icon('out'),'button secondary') : ''}</div>
      </div>
      <button class="machine" type="button" aria-label="切换到终端画面" aria-describedby="machine-help">
        <span class="monitor">
          <img src="${esc(pa.model)}" alt="米色复古电脑，屏幕上是首页海岸与灯塔的像素画" width="1200" height="800">
          <img class="terminal-glass" src="assets/terminal.webp" alt="" width="408" height="384">
        </span>
        <span id="machine-help">
          <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 6C1 7.4-1 11 4 13.5c8 4.3 23-1 17-5-1-.9-2.5-1.6-4-2"/><path d="m9 11 4 4-4 4"/></svg>
          <span>拖动旋转</span><span class="machine-action">点击切换屏幕</span>
        </span>
      </button>
    </article>` : ''}
    <div class="repo-grid">${others.map(p=>`<article>
      <h2>${esc(p.title)}</h2>
      <p>${esc(p.description)}</p>
      <div class="actions">${links(p)}</div>
      ${p.model ? `<img src="${esc(p.model)}" alt="" width="600" height="540">` : ''}
    </article>`).join('')}</div>
  </div>`
  const machine=root.querySelector('.machine')
  if (machine) connectMachine(machine)
}

// Pressing the screen also works with the two static pictures on browsers
// without WebGL. Hover, drag and keyboard rotation wake the 3D renderer.
let studio, disposeTimer, detachMachine
function connectMachine(button) {
  const monitor=button.querySelector('.monitor')
  const action=button.querySelector('.machine-action')
  const description=button.querySelector('#machine-help span')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const home=.51
  const canvas=document.createElement('canvas')
  const view=canvas.getContext('bitmaprenderer')
  const events=new AbortController()
  const on=(type,fn)=>button.addEventListener(type,fn,{signal:events.signal})
  let yaw=home, target=home, drag, moved=false, terminal=false, frame=0
  let available=!!(view && window.Worker && window.OffscreenCanvas)
  function fallback() {
    available=false
    canvas.remove()
    studio?.worker.terminate()
    studio=null
    description.hidden=true
    button.classList.add('flat')
  }
  function request() {
    if (!available || frame || studio?.pending) return
    frame=requestAnimationFrame(()=>{
      frame=0
      if (!button.isConnected || !available) return
      const delta=target-yaw
      const angle=reduced.matches || Math.abs(delta)<.002 ? target : yaw+delta*(drag ? .68 : .36)
      studio.pending=true
      studio.worker.postMessage({angle,terminal,width:studio.width})
    })
  }
  function show({data}) {
    if (!studio || !button.isConnected) return data?.bitmap.close()
    studio.pending=false
    if(!data) return fallback()
    if(data.terminal!==terminal) {
      data.bitmap.close()
      return request()
    }
    yaw=data.angle
    view.transferFromImageBitmap(data.bitmap)
    if(!canvas.isConnected) monitor.append(canvas)
    if(yaw!==target) request()
  }
  function start() {
    if(!available) return
    clearTimeout(disposeTimer)
    try {
      if(!studio) {
        const width=Math.min(1200,Math.round(monitor.clientWidth*Math.max(2,devicePixelRatio)))
        studio={worker:new Worker('workstation.js?v=7741ff0ee9'),pending:false,width}
      }
      studio.worker.onmessage=show
      studio.worker.onerror=fallback
      request()
    } catch { fallback() }
  }
  if(!available) fallback()
  canvas.setAttribute('aria-hidden','true')
  // Give the GPU a head start when a mouse user pauses over the model.
  let hover
  on('pointerenter',event=>{
    if (event.pointerType==='mouse') hover=setTimeout(start,160)
  })
  on('pointerleave',()=>clearTimeout(hover))
  on('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return
    moved=false
    if(!available) return
    drag={id:event.pointerId,x:event.clientX,origin:target,width:button.offsetWidth}
    button.setPointerCapture(event.pointerId)
  })
  function rotate(angle) {
    target=Math.max(-1.08,Math.min(1.08,angle))
    start()
  }
  on('pointermove',event=>{
    if (drag?.id!==event.pointerId) return
    const dx=event.clientX-drag.x
    if (!moved && Math.abs(dx)<4) return
    moved=true
    rotate(drag.origin-dx*3.7/drag.width)
  })
  on('lostpointercapture',event=>{
    if (drag?.id===event.pointerId) drag=null
  })
  on('keydown',event=>{
    if(!available) return
    if (event.key==='ArrowLeft') rotate(target+.21)
    else if (event.key==='ArrowRight') rotate(target-.21)
    else if (event.key==='Home') rotate(home)
    else return
    event.preventDefault()
  })
  on('click',event=>{
    if (moved && event.detail) return
    terminal=!terminal
    monitor.classList.toggle('terminal',terminal)
    button.setAttribute('aria-label',terminal?'切换到海岸画面':'切换到终端画面')
    action.textContent=terminal?'点击返回海岸':'点击切换屏幕'
    if (canvas.isConnected || studio?.pending) rotate(home)
  })
  on('focus',()=>{if(button.matches(':focus-visible')) description.textContent='左右键旋转，Home 复位'})
  on('blur',()=>{description.textContent='拖动旋转'})
  detachMachine=()=>{
    events.abort()
    clearTimeout(hover)
    cancelAnimationFrame(frame)
    if (studio) {
      studio.worker.onmessage=({data})=>{
        studio.pending=false
        data?.bitmap.close()
      }
      studio.worker.onerror=()=>{studio?.worker.terminate();studio=null}
      clearTimeout(disposeTimer)
      disposeTimer=setTimeout(()=>{
        studio?.worker.terminate()
        studio=null
      },15000)
    }
    detachMachine=null
  }
}
