// The two systems projects share the first row. The rest follow in file order.
const projectModels={
  fpga:{part:'开发板',actions:['关闭指示灯','点亮指示灯'],second:'assets/nexys-off.webp?v=8b8acad22b',size:[900,720]},
  ics:{part:'复古电脑',actions:['切换到终端','切换到海岸'],second:'assets/terminal.webp?v=08f6376c4b',size:[1200,800]},
  graph:{part:'七节点图',actions:['高亮路径','还原节点'],second:'assets/nodes-path.webp?v=4732998d96',size:[600,540]},
  submitready:{part:'键帽',actions:['按下 Shift','松开 Shift'],second:'assets/shift-down.webp?v=a252071b37',size:[600,540]},
  repnote:{part:'哑铃',actions:['10 kg，加装配重片','15 kg，卸下配重片'],second:'assets/dumbbell-loaded.webp?v=aa093bbecd',size:[900,720]}
}

function renderProjects(root, site, {icon, esc, external, links}) {
  const first=['fpga','ics']
  const projects=[...first.map(id=>site.projects.find(p=>p.id===id)).filter(Boolean),
    ...site.projects.filter(p=>!first.includes(p.id))]
  function miniature(p) {
    if(!p.model) return ''
    const model=projectModels[p.id]
    if(!model) return `<img class="still-model" src="${esc(p.model)}" alt="${esc(p.alt)}">`
    const [width,height]=model.size
    return `<button class="project-model${p.id==='ics'?' machine':''}" type="button" data-model="${p.id}"
      aria-label="${model.part}，${model.actions[0]}" aria-describedby="model-help">
      <span class="model-view${p.id==='ics'?' monitor':''}" style="--ratio:${width}/${height}">
        <img src="${esc(p.model)}" width="${width}" height="${height}" alt="">
        <img class="alternate" src="${model.second}" alt="" fetchpriority="low">
      </span>
      <span class="model-action" aria-hidden="true">${model.actions[0]}</span>
    </button>`
  }
  root.innerHTML = `<div class="repository">
    <div class="repo-title">
      <h1>GitHub 项目</h1>
      <span id="model-help">
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 6C1 7.4-1 11 4 13.5c8 4.3 23-1 17-5-1-.9-2.5-1.6-4-2"/><path d="m9 11 4 4-4 4"/></svg>
        <span class="rotate-help">拖动旋转，</span>点击模型互动
      </span>
      ${external(site.github,icon('github') + ' teng78 ' + icon('out'))}
    </div>
    <div class="repo-grid">${projects.map(p=>`<article>
      <h2>${p.id ? `<a href="#work/${encodeURIComponent(p.id)}" title="查看项目详情">${esc(p.title)}${icon('arrow')}</a>` : esc(p.title)}</h2>
      ${miniature(p)}
      <p><span class="summary">${esc(p.summary || p.description).replaceAll('RISC-V','RISC&#8209;V')}</span><span class="short">${esc(p.short || p.intro || p.description)}</span></p>
      <div class="actions">${links(p)}</div>
    </article>`).join('')}</div>
  </div>`
  return connectModels(root)
}

// Each example is paired with the file that supplies its input or implements the rule.
function projectExample(id) {
  switch (id) {
    case 'fpga': return {
      question:'一行命令，怎样让屏幕燃起火焰？',
      figure:`<div class="fire-demo">
        <code>run fire.c</code>
        <canvas width="96" height="48" role="img" aria-label="六处热源向上扩散，火焰随风向偏转"></canvas>
        <div role="group" aria-label="调整风向">
          <button type="button" data-wind="-1" aria-pressed="false">向左吹</button>
          <button type="button" data-wind="0" aria-pressed="true">无风</button>
          <button type="button" data-wind="1" aria-pressed="false">向右吹</button>
        </div>
      </div>`,
      caption:'火焰传播示意 · 96 × 48 个温度格点',
      steps:[
        '在终端输入 run fire.c，命令解析器会找到程序编号，调用编进固件的火焰函数。',
        '底部有六处移动的热源。每个格点从下一行取三个相邻温度，按 1∶2∶1 加权，再减去冷却量和随机扰动。点「向右吹」，取样位置就会向左偏一格，热量随之向右上方传播。',
        '处理器每次打包写入两个温度值，整帧只需写 2,304 次。图形硬件对相邻四点做双线性插值，再调色、抖动，输出到 800 × 600 的 VGA 屏幕。'
      ],
      files:[['火焰模型','app/desk/lab_model.h'],['图形硬件','rtl/fine.sv'],['实验报告','docs/Marsh-Station-R12b.pdf']]
    }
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
    case 'repnote': return {
      question:'今天的训练总重量怎么算？',
      figure:`<div class="training-demo">
        <dl>
          <div><dt>卧推</dt><dd>60 kg × 4 组 × 8 次</dd><dd>1,920 kg</dd></div>
          <div><dt>飞鸟</dt><dd>12.5 kg × 3 组 × 10 次</dd><dd>375 kg</dd></div>
        </dl>
        <div class="training-total">
          <div>当日总重量<output aria-label="当日总重量">2,295 kg</output></div>
          <button type="button" aria-pressed="false">休息日</button>
        </div>
      </div>`,
      caption:'当天练了两个动作，计为 1 个训练日',
      steps:[
        '每个动作的重量乘以组数和每组次数，再把各行相加。要是最后一组换了重量，就把那一组单独记一行。',
        '点一下「休息日」，这一天就不计入训练天数和总重量。便签里的动作还在，再点一次就能恢复。',
        '打开统计页，看看最近四周练了几天、举了多重。切换到「月对比」，就能把最近四个月的记录放在一起看。'
      ],
      files:[['计重源码','src/training.js'],['统计源码','src/stats.js']]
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
      ${project.model ? `<img src="${esc(project.model)}" alt="${esc(project.alt)}">` : ''}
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
  if(project.id==='fpga') return connectFire(root.querySelector('.fire-demo'))
  if(project.id==='repnote'){
    const rest=root.querySelector('.training-demo button')
    const weight=root.querySelector('.training-total output')
    const caption=root.querySelector('figcaption')
    const total=weight.value, training=caption.textContent
    rest.onclick=()=>{
      const paused=rest.getAttribute('aria-pressed')!=='true'
      rest.setAttribute('aria-pressed',String(paused))
      weight.value=paused ? '0 kg' : total
      caption.textContent=paused ? '休息日保留动作记录，不计入训练天数' : training
    }
  }
}

// A browser illustration of the grid update, not footage from the board.
// Each wind change plays one propagation across the grid, then rests.
function connectFire(demo) {
  const {width:w,height:h}=demo.querySelector('canvas')
  const ctx=demo.querySelector('canvas').getContext('2d')
  const image=ctx.createImageData(w,h)
  const heat=new Uint8Array(w*h)
  const stops=[[13,32,48],[75,40,85],[163,51,60],[241,78,32],[255,143,30],[255,210,78],[255,250,205]]
  const colors=Array.from({length:256},(_,value)=>{
    const f=value*(stops.length-1)/256,i=Math.floor(f)
    return [...stops[i].map((a,j)=>Math.round(a+(stops[i+1][j]-a)*(f-i))),255]
  })
  let step=0,wind=0,frame=0
  function advance(){
    const bottom=(h-1)*w
    heat.fill(0,bottom)
    for(let i=0;i<6;i++){
      const x=8+16*i+Math.round(4*Math.sin(step*.12+2*i))
      const peak=205+47*Math.sin(step*.09+i*2.6)
      for(let d=-7;d<=7;d++){
        const j=bottom+(x+d+w)%w
        heat[j]=Math.max(heat[j],peak-Math.max(0,Math.abs(d)-2)*31)
      }
    }
    for(let y=0;y<h-1;y++) for(let x=0;x<w;x++){
      const row=(y+1)*w,mid=(x-wind+w)%w
      const sum=heat[row+(mid+w-1)%w]+2*heat[row+mid]+heat[row+(mid+1)%w]
      heat[y*w+x]=Math.max(0,sum/4-1.7-Math.random()*4.6)
    }
    step++
  }
  function paint(){
    for(let i=0;i<heat.length;i++) image.data.set(colors[heat[i]],i*4)
    ctx.putImageData(image,0,0)
  }
  function propagate(instant){
    cancelAnimationFrame(frame)
    const start=performance.now(),end=step+h
    function draw(now){
      const goal=instant ? end : end-h+Math.ceil((now-start)/32)
      while(step<Math.min(end,goal)) advance()
      paint()
      if(step<end) frame=requestAnimationFrame(draw)
    }
    draw(start)
  }
  const buttons=demo.querySelectorAll('button')
  for(const button of buttons) button.onclick=()=>{
    wind=Number(button.dataset.wind)
    for(const other of buttons) other.setAttribute('aria-pressed',other===button)
    propagate(matchMedia('(prefers-reduced-motion: reduce)').matches)
  }
  propagate(true)
  return ()=>cancelAnimationFrame(frame)
}

// A shared worker only draws on demand. Coalesce drag events per model and
// keep at most one frame in flight, even when switching between two models.
let studio, disposeTimer
function connectModels(root) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const events=new AbortController()
  const buttons=root.querySelectorAll('.project-model')
  const queue=new Set()
  let frame=0,hover,available=!!(window.Worker && window.OffscreenCanvas && window.ImageBitmapRenderingContext)
  function fallback(){
    available=false
    queue.clear()
    studio?.terminate()
    studio=null
    root.querySelector('#model-help').textContent='点击模型互动'
    for(const button of buttons){
      button.classList.add('flat')
      button.querySelector('canvas')?.remove()
    }
  }
  function next(){
    if(!available || frame || !queue.size || studio?.pending) return
    frame=requestAnimationFrame(()=>{
      frame=0
      if(!available) return
      try{
        if(!studio) studio=new Worker('workstation.js?v=8581d15880')
        clearTimeout(disposeTimer)
        const model=queue.values().next().value
        queue.delete(model)
        studio.pending=true
        studio.onerror=fallback
        studio.onmessage=({data})=>{
          studio.pending=false
          if(!data.bitmap) return fallback()
          model.show(data)
          next()
        }
        studio.postMessage(model.position())
      }catch{ fallback() }
    })
  }
  for(const button of buttons){
    const id=button.dataset.model
    const {actions,part}=projectModels[id]
    const view=button.querySelector('.model-view')
    const alternate=view.querySelector('.alternate')
    const action=button.querySelector('.model-action')
    const on=(type,fn)=>button.addEventListener(type,fn,{signal:events.signal})
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('bitmaprenderer')
    if(!ctx) available=false
    canvas.setAttribute('aria-hidden','true')
    let angle=0,target=0,active=false,drag,moved=false,handledTap=false
    const model={
      position(){
        const width=Math.min(1200,Math.round(view.clientWidth*Math.max(2,devicePixelRatio)))
        const delta=target-angle
        const yaw=reduced.matches || Math.abs(delta)<.002 ? target : angle+delta*(drag ? .68 : .36)
        return {id,angle:yaw,active,width}
      },
      show(data){
        if(data.active!==active){
          data.bitmap.close()
          return request()
        }
        angle=data.angle
        ctx.transferFromImageBitmap(data.bitmap)
        if(!canvas.isConnected) view.append(canvas)
        if(angle!==target) request()
      }
    }
    function request(){
      if(!available) return
      queue.add(model)
      next()
    }
    function rotate(value){
      // The CRT has no rear panel. The other models can turn all the way around.
      target=id==='ics' ? Math.max(-1.59,Math.min(.57,value)) : value
      request()
    }
    on('pointerenter',event=>{
      if(event.pointerType==='mouse') hover=setTimeout(request,160)
    })
    on('pointerleave',()=>clearTimeout(hover))
    on('pointerdown',event=>{
      if(!event.isPrimary || event.button!==0) return
      moved=false
      handledTap=false
      if(!available) return
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,origin:target,width:button.offsetWidth}
      button.setPointerCapture(event.pointerId)
    })
    on('pointermove',event=>{
      if(drag?.id!==event.pointerId) return
      const dx=event.clientX-drag.x
      if(!moved && Math.abs(dx)<5) return
      moved=true
      rotate(drag.origin-dx*3.7/drag.width)
    })
    on('lostpointercapture',event=>{
      if(drag?.id===event.pointerId) drag=null
    })
    on('keydown',event=>{
      if(!available) return
      if(event.key==='ArrowLeft') rotate(target+.21)
      else if(event.key==='ArrowRight') rotate(target-.21)
      else if(event.key==='Home') rotate(0)
      else return
      event.preventDefault()
    })
    // Keep the first pose visible while the low-priority image is loading.
    function updatePoster(){
      view.classList.toggle('alternate-on',active && alternate.complete && alternate.naturalWidth>0)
    }
    alternate.addEventListener('load',updatePoster,{once:true,signal:events.signal})
    function toggle(){
      active=!active
      updatePoster()
      if(id==='ics') view.classList.toggle('terminal',active)
      action.textContent=actions[Number(active)]
      button.setAttribute('aria-label',part+'，'+action.textContent)
      if(canvas.isConnected || queue.has(model) || studio?.pending) {
        if(id==='ics') rotate(0)
        else request()
      }
    }
    // Chrome may suppress the first click after a fast swipe. Accept the
    // tap on pointerup and ignore its compatibility click if one follows.
    on('pointerup',event=>{
      if(event.pointerType!=='touch' || event.pointerId!==drag?.id || moved) return
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>9) return
      handledTap=true
      toggle()
    })
    on('click',event=>{
      if(event.detail && (moved || handledTap)) return
      toggle()
    })
    const help=root.querySelector('.rotate-help')
    on('focus',()=>{if(available && button.matches(':focus-visible')) help.textContent='左右键旋转，Home 复位，'})
    on('blur',()=>{help.textContent='拖动旋转，'})
  }
  if(!available) fallback()
  return ()=>{
    events.abort()
    clearTimeout(hover)
    cancelAnimationFrame(frame)
    if(studio?.pending){
      studio.terminate()
      studio=null
    }else if(studio){
      studio.onmessage=null
      studio.onerror=()=>{studio?.terminate();studio=null}
      clearTimeout(disposeTimer)
      disposeTimer=setTimeout(()=>{studio?.terminate();studio=null},15000)
    }
  }
}
