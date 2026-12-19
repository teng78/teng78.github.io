function renderProjects(root, site, {icon, esc, external, links}) {
  const pa = site.projects.find(p => p.id === 'ics')
  const others = site.projects.filter(p => p.id !== 'ics')
  const heading = p => p.id
    ? `<a href="#work/${encodeURIComponent(p.id)}" title="查看项目详情">${esc(p.title)}${icon('arrow')}</a>`
    : esc(p.title)
  root.innerHTML = `<div class="repository">
    <div class="repo-title">
      <h1>GitHub 项目</h1>
      ${external(site.github,icon('github') + ' teng78 ' + icon('out'))}
    </div>
    ${pa ? `<article class="workbench">
      <div class="work-copy">
        <h2>${heading(pa)}</h2>
        <p>${esc(pa.description)}</p>
        <ul class="systems"><li>C</li><li>RISC-V 32</li><li>NEMU</li></ul>
        <div class="actions">${links(pa)}</div>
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
      <h2>${heading(p)}</h2>
      <p>${esc(p.description)}</p>
      <div class="actions">${links(p)}</div>
      ${p.model ? `<img src="${esc(p.model)}" alt="" width="600" height="540">` : ''}
    </article>`).join('')}</div>
  </div>`
  const machine=root.querySelector('.machine')
  if (machine) connectMachine(machine)
}

// Each example is paired with the file that supplies its input or implements the rule.
function projectExample(id) {
  switch (id) {
    case 'graph': return {
      question:'从 0 到 3，走三条边反而更近？',
      figure:`<svg class="weighted-path" viewBox="0 0 390 188" role="img" aria-label="有向图。0 到 1 权重 7，0 到 2 权重 2，2 到 1 权重 1，1 到 3 权重 3，2 到 3 权重 9。顶点 4 独立。">
        <defs>
          <marker id="path-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path fill="#9fefd5" d="M0 0L10 5 0 10Z"/></marker>
          <marker id="edge-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="#9db6ca" d="M0 0L10 5 0 10Z"/></marker>
        </defs>
        <g fill="none" stroke="#9db6ca" stroke-width="2" marker-end="url(#edge-tip)">
          <path d="M54 85 169 41"/><path d="M212 148 326 104"/>
        </g>
        <g fill="none" stroke="#9fefd5" stroke-width="3.5" marker-end="url(#path-tip)">
          <path d="M54 102 169 146"/><path d="M192 133V56"/><path d="M213 40 325 84"/>
        </g>
        <g text-anchor="middle" fill="#dce8ef">
          <text x="107" y="51">7</text><text x="275" y="150">9</text>
          <g fill="#ffca76"><text x="105" y="148">2</text><text x="173" y="100">1</text><text x="275" y="51">3</text></g>
          ${[[33,94],[192,32],[192,155],[349,94],[349,160]].map(([x,y],i)=>
            `<circle cx="${x}" cy="${y}" r="20" fill="${i===4?'#adc2d0':'#9fefd5'}"/><text x="${x}" y="${y+6}" fill="#142839">${i}</text>`).join('')}
        </g>
      </svg>`,
      caption:'最短路径 0 → 2 → 1 → 3，权重和为 6',
      steps:[
        '先看直达的边。从起点 0 到顶点 1 要花 7，到顶点 2 只要 2。Dijkstra 先确定到 2 的最短距离。',
        '从 2 再走一步到 1，代价降到 2 + 1 = 3。再从 1 走到 3，总共花 6，比走 0 → 1 → 3 少了 4。',
        '沿着结果里的 parent 从终点往回找，就能还原路径。顶点 4 没有边连到它，输出中的距离是 null。'
      ],
      files:[['示例输入','examples/dijkstra.json'],['Dijkstra 源码','graphkit/paths.py']],
      aside:'图论实验室里的桥都算一步，可以用广度优先搜索。这里每条边的代价不同，且都非负。'
    }
    case 'ics': return {
      question:'程序被打断后，怎样接着跑？',
      figure:`<ol class="interrupt-trace">
        <li><b>NEMU</b>触发时钟中断</li>
        <li><b>Abstract Machine</b>保存寄存器和执行位置</li>
        <li><b>Nanos-lite</b>选出下一个进程</li>
        <li><b>Abstract Machine</b>切换地址空间，恢复现场</li>
      </ol>`,
      caption:'RISC-V 32 上的一次抢占式调度',
      steps:[
        '时钟中断把控制权交给内核。异常入口切到内核栈，把寄存器和下一条指令的位置存进 Context。',
        '调度器记下当前进程的 Context，再选出要运行的进程。演示配置每调度 20 次，后台的 Hello 就能运行一次。',
        '两个程序里相同的虚拟地址可能指向不同的物理内存。切换页表、恢复寄存器后，目标进程就能从上次暂停的位置继续执行。'
      ],
      files:[['调度器源码','ics2026/nanos-lite/src/proc.c']],
      aside:'想从程序启动开始看？计算机系统实验室用 x86 和 Linux 演示 hello 的运行过程，这里的 PA 用的是 RISC-V 32。',
      course:'ics-lab'
    }
    case 'submitready': return {
      question:'精简报告，怎样保留读数？',
      figure:`<div class="report-diff">
        <p><b>原文</b><del>综上所述，我们对</del>输出电压<del>进行了测量</del>，读数为 4.98 V。</p>
        <p><b>改写后</b><ins>测量了</ins>输出电压，读数为 4.98 V。</p>
      </div>`,
      caption:'项目文档中的改写示例',
      steps:[
        '在「实验报告」里打开内置的 RC 电路示例。浏览器在独立线程中处理报告。读入 TeX 时，扫描器会跳过常见的公式和代码环境。',
        '点击「开始处理」，再用「查看改动」按行号或页码核对。示例里删去了套话，测量对象、数值和单位都留了下来。',
        '取消勾选想保留原文的地方，点击「应用选择」，工具会从原文件重新生成副本。导出后再检查公式、表格和换行。'
      ],
      files:[['改写对照截图','docs/images/codeshift-lab-review.png'],['报告规则源码','frontend/src/lab/style.ts']]
    }
  }
}

function renderProjectDetail(root, site, project, {icon, esc, external, links}) {
  const example = projectExample(project.id)
  const note = project.note?.trim()
  const shot = project.screenshot?.trim()
  const image = shot && !shot.startsWith('/') && !shot.split('/').includes('..')
    && /^[^:\\?#]+\.(?:webp|png|jpe?g|avif)$/i.test(shot)
  const course = example?.course && site.courses.find(c => c.id === example.course)
  root.innerHTML = `<article class="repository project-detail">
    <a class="text-link project-back" href="#works">${icon('arrow')} GitHub 项目</a>
    <header class="detail-intro">
      <div class="work-copy">
        <h1>${esc(project.title)}</h1>
        <p>${esc(project.description)}</p>
        <div class="actions">${links(project)}</div>
      </div>
      ${project.model ? `<img src="${esc(project.model)}" alt="">` : ''}
    </header>
    ${example ? `<section class="walkthrough">
      <h2>${esc(example.question)}</h2>
      <figure>
        ${example.figure}
        <figcaption>${esc(example.caption)}</figcaption>
      </figure>
      <div class="explanation">
        ${example.steps.map(line => `<p>${esc(line)}</p>`).join('')}
        ${example.aside ? `<p>${esc(example.aside)}</p>` : ''}
        <div class="actions">
          ${course ? `<a class="text-link" href="#courses/${encodeURIComponent(course.id)}">试试 hello 实验 ${icon('arrow')}</a>` : ''}
          ${example.files.map(([label,path])=>external(project.source+'/blob/main/'+path,esc(label)+icon('out'))).join('')}
        </div>
      </div>
    </section>` : ''}
    ${note || image ? `<section class="project-note">
      <h2>项目记录</h2>
      ${note ? `<p>${esc(note)}</p>` : ''}
      ${image ? `<img src="${esc(shot)}" alt="${esc(project.title)} 项目截图" loading="lazy">` : ''}
    </section>` : ''}
  </article>`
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
