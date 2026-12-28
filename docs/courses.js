// Each subject has a left-hand experiment and a right-hand course index.
// All spreads share their grid tracks. Turning the page keeps the exercise
// state and does not change the height of the book.
function renderCourses(root, courses, {esc, icon, external, id, onSelect}) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const narrow=matchMedia('(max-width:760px)')
  const experiments={'ics-lab':computerLab, 'graph-lab':bridgeLab, 'logic-lab':adderLab}
  const stamps={
    'ics-lab':'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4M7 8l3 2.5L7 13m6 0h4"/>',
    'graph-lab':'<circle cx="5" cy="15" r="3"/><circle cx="13" cy="5" r="3"/><circle cx="19" cy="18" r="3"/><path d="M7 12.5l4-5m3.5.3 3.2 7.4M8 16l8 1.4"/>',
    'logic-lab':'<path d="M2 8h4m-4 8h4M6 5h6a7 7 0 0 1 0 14H6zM19 12h3"/>'
  }
  let current=Math.max(0,courses.findIndex(course=>course.id===id)), turn
  root.innerHTML=`<div class="course-page">
    <header class="course-heading">
      <h1>课程网站</h1>
      <img src="assets/paper-flight.svg" width="440" height="86" alt="">
      <div class="course-tabs" role="tablist" aria-label="选择课程">
        ${courses.map((c,i)=>`<button type="button" role="tab" id="tab-${esc(c.id)}" aria-controls="book-${esc(c.id)}" aria-selected="${i===current}" tabindex="${i===current ? 0 : -1}">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${stamps[c.id] || '<path d="M5 3h14v18l-7-5-7 5z"/>'}</svg>${esc(c.tab || c.title)}
        </button>`).join('')}
      </div>
    </header>
    <div class="course-spread">
      ${courses.map((c,i)=>`<article class="course-book" id="book-${esc(c.id)}" data-course="${esc(c.id)}" role="tabpanel" aria-labelledby="tab-${esc(c.id)}" ${i===current ? '' : 'inert'}>
        <div class="course-lab">
          <h3>${esc(c.question || c.title)}</h3>
          <div class="experiment"></div>
        </div>
        <div class="course-copy">
          ${c.illustration ? `<img class="course-art" width="1350" height="500" src="${esc(c.illustration)}" alt="${esc(c.alt)}">` : ''}
          <header><h2>${esc(c.title)}</h2>${c.name ? `<span lang="en">${esc(c.name)}</span>` : ''}</header>
          <p>${esc(c.description)}</p>
          <ul class="syllabus">${c.topics.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
          <div class="course-links">${c.links.map(l=>external(l.url,esc(l.title)+icon('out'))).join('')}</div>
        </div>
      </article>`).join('')}
    </div>
  </div>`
  const spread=root.querySelector('.course-spread')
  const books=[...spread.querySelectorAll('.course-book')]
  const tabs=[...root.querySelectorAll('[role=tab]')]
  for (const [i, book] of books.entries()) {
    const c=courses[i], host=book.querySelector('.experiment')
    if(Object.hasOwn(experiments,c.id)) experiments[c.id](host,reduced)
    else host.textContent=c.notation || c.name || ''
  }
  function settle() {
    if(!turn) return
    for(const animation of turn.animations) animation.cancel()
    for(const leaf of turn.leaves) leaf.style.removeProperty('z-index')
    for(const book of books) book.classList.remove('turning')
    turn=null
  }
  function select(next,focus=false) {
    onSelect(courses[next])
    if (next===current) return
    const old=books[current], book=books[next], forward=next>current
    tabs[current].ariaSelected='false'
    tabs[current].tabIndex=-1
    tabs[next].ariaSelected='true'
    tabs[next].tabIndex=0
    if(focus || old.contains(document.activeElement)) tabs[next].focus({preventScroll:true})
    old.inert=true
    book.inert=false
    current=next
    if(reduced.matches) return settle()
    if(turn && turn.books.includes(book) && turn.mobile===narrow.matches) {
      for(const animation of turn.animations) animation.reverse()
      return
    }
    settle()
    const mobile=narrow.matches
    const out=mobile ? old : old.children[forward?1:0]
    const into=mobile ? book : book.children[forward?0:1]
    const leaves=[out,into]
    // Keep the stationary half above the new spread until the leaf covers it.
    if(!mobile){
      const fixed=old.children[forward?0:1]
      fixed.style.zIndex=1
      leaves.push(fixed)
    }
    out.style.zIndex=5
    into.style.zIndex=4
    old.classList.add('turning')
    book.classList.add('turning')
    const frames=(a,b)=>[a,b].map(angle=>({transform:`perspective(4400px) rotateY(${angle}deg)`}))
    const options={duration:mobile ? 300:420,easing:'cubic-bezier(.3,.16,.35,1)',fill:'both'}
    const end=forward?-180:180
    // A phone shows a single page. Keep the next page underneath it instead
    // of exposing the cover when both sides of the leaf are edge-on.
    const animations=mobile ? [
      out.animate([0,forward?90:-90].map(angle=>({
        transformOrigin:forward?'left center':'right center',
        transform:`perspective(1100px) rotateY(${angle}deg)`
      })),options),
      into.animate({opacity:[.72,1]},options)
    ] : [out.animate(frames(0,end),options),into.animate(frames(-end,0),options)]
    turn={animations,leaves,books:[old,book],mobile}
    animations[0].onfinish=()=>{ if(turn?.animations===animations) settle() }
  }
  for(const [i,tab] of tabs.entries()){
    tab.onclick=()=>select(i)
    tab.onkeydown=event=>{
      const keys={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}
      if(!Object.hasOwn(keys,event.key)) return
      event.preventDefault()
      select(keys[event.key],true)
    }
  }
  // Keep native pan and pinch enabled. Constraining the pan axis can
  // consume the first tap on an island after a quick horizontal swipe.
  let start
  spread.addEventListener('touchcancel',()=>{start=null},{passive:true})
  spread.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
  spread.addEventListener('touchend',e=>{
    if(!start) return
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
    const next=current+(dx<0?1:-1)
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.6 && books[next]) select(next)
    start=null
  },{passive:true})

  narrow.addEventListener('change',settle)
  reduced.addEventListener('change',settle)
  return ()=>{
    settle()
    narrow.removeEventListener('change',settle)
    reduced.removeEventListener('change',settle)
  }
}

function computerLab(host,reduced) {
  const phases=[
    ['','<span>$ ./hello</span>','按橙色回车键，一步步运行程序。'],
    ['回车','shell','回车后，Shell 读到命令，准备运行 hello。'],
    ['创建','fork()','Shell 调用 fork()，创建一个子进程。'],
    ['装入','execve()','子进程调用 execve()，装入并运行 hello。'],
    ['输出','Hello<br>world!','程序向标准输出写入文字，终端显示结果。']
  ]
  host.innerHTML=`<div class="lab-board" data-step="0">
      <img src="assets/lab-base.webp" width="1200" height="640" alt="微型电路板上的回车键、内存条、处理器和显示器">
      <button class="enter-key" type="button"><img src="assets/return-key.webp" width="236" height="202" alt=""></button>
      <div class="lab-display" aria-hidden="true"></div>
      <svg class="signal" viewBox="0 0 1200 640" aria-hidden="true">
        <path pathLength="1" d="M395 365l50 6 30-15 22 2"/>
        <path pathLength="1" d="M493 347l-22-2-21 11-47-6"/>
        <path pathLength="1" d="M398 376l49 6 30-15 17 2"/>
        <path pathLength="1" d="M700 405l53 6 52-26 70 8"/>
      </svg>
      <span class="cpu-label" aria-hidden="true">CPU</span>
      <span class="board-lamp" aria-hidden="true"></span>
    </div>
    <p class="lab-note" role="status"></p>
    <div class="lab-steps" role="group" aria-label="选择运行步骤">
      ${phases.slice(1).map(([label],i)=>`<button type="button" class="lab-step" data-step="${i+1}"><b>${i+1}</b>${label}</button>`).join('')}
    </div>`
  const board=host.querySelector('.lab-board'), key=host.querySelector('.enter-key')
  const display=host.querySelector('.lab-display'), note=host.querySelector('.lab-note')
  const steps=host.querySelectorAll('.lab-step')
  let step=0, press, pulse
  function show(next) {
    step=next
    board.dataset.step=step
    display.innerHTML=phases[step][1]
    note.textContent=phases[step][2]
    if(step && !reduced.matches) {
      pulse?.cancel()
      pulse=board.querySelectorAll('.signal path')[step-1].animate(
        [{strokeDashoffset:.45,opacity:0},{opacity:1,offset:.25},{opacity:1,offset:.8},{strokeDashoffset:-1,opacity:0}],
        {duration:390,easing:'ease-in-out'}
      )
    }
    key.setAttribute('aria-label', step===4 ? '回车键，重新运行' : '回车键，下一步'+phases[step+1][0])
    steps.forEach((button,i)=>{
      button.setAttribute('aria-pressed',i+1===step)
      button.classList.toggle('passed',i+1<step)
    })
  }
  key.onclick=()=>{
    show(step%4+1)
    if(reduced.matches) return
    press?.cancel()
    press=key.animate({transform:['translateY(0)','translateY(10%)','translateY(0)']},{duration:185,easing:'ease-in-out'})
  }
  steps.forEach((button,i)=>{button.onclick=()=>show(i+1)})
  show(0)
}

function adderLab(host) {
  // The right two segments stay lit for both 0 and 1.
  const digit=`<svg viewBox="0 0 60 96" aria-hidden="true">
    <path d="M53 12v29m0 14v29"/>
    <path class="zero" d="M14 6h32M7 12v29m0 14v29m7 6h32"/>
    <path class="middle" d="M14 48h32"/>
  </svg>`
  host.innerHTML=`<div class="lab-adder" role="group" aria-label="半加器输入">
      <img src="assets/lab-adder.webp" width="1200" height="640" alt="半加器实验板，异或门计算和位，与门计算进位">
      ${['A','B'].map(label=>`<button type="button" class="bit-key" aria-label="输入 ${label}" data-label="${label}">
        <img src="assets/bit-zero.webp" width="244" height="230" alt="">
        <img src="assets/bit-one.webp" width="244" height="230" alt="">
      </button>`).join('')}
      <div class="adder-screen" aria-hidden="true">${digit}${digit}</div>
    </div>
    <p class="lab-note">点按 A、B 切换数字，试着让两个键都显示 1。</p>
    <div class="adder-result" role="status" aria-atomic="true">
      <b></b><span>进位 <strong></strong></span><span>和位 <strong></strong></span>
    </div>`
  const keys=host.querySelectorAll('.bit-key')
  const digits=host.querySelectorAll('.adder-screen svg')
  const values=host.querySelectorAll('.adder-result strong')
  const note=host.querySelector('.lab-note')
  const equation=host.querySelector('.adder-result b')
  const bits=[1,0]
  function update(){
    const [a,b]=bits, carry=a & b, sum=a ^ b
    keys.forEach((key,i)=>key.setAttribute('aria-pressed',bits[i]===1))
    digits.forEach((digit,i)=>{
      const bit=i===0 ? carry : sum
      digit.dataset.bit=bit
      values[i].textContent=bit
    })
    equation.textContent=`${a} + ${b} = ${carry}${sum}₂`
  }
  keys.forEach((key,i)=>{
    key.onclick=()=>{
      bits[i]^=1
      update()
      note.textContent=[
        '两个输入都是 0，和位与进位也都是 0。',
        '只有一个输入是 1，异或门输出 1，不进位。',
        '两个 1 相加，和位写 0，与门向左送出进位 1。'
      ][bits[0]+bits[1]]
    }
  })
  update()
}

function bridgeLab(host,reduced) {
  const points={S:[112,331],A:[319,163],B:[370,477],C:[532,305],D:[674,155],E:[802,472],F:[884,322],T:[1074,284]}
  const edges=['SA','SB','AB','AC','AD','BC','CD','CE','DE','DT','EF','FT']
  const neighbors=v=>edges.filter(edge=>edge.includes(v)).map(edge=>edge.replace(v,''))
  // Breadth-first search on the same undirected bridges used for each move.
  const queue=['S'],seen=new Set('S')
  let shortest
  for(const route of queue) {
    if(route.endsWith('T')) { shortest=route; break }
    for(const v of neighbors(route.at(-1))) if(!seen.has(v)){
      seen.add(v)
      queue.push(route+v)
    }
  }
  host.innerHTML=`<div class="lab-route" data-path="S">
      <img src="assets/lab-islands.webp" alt="八座小岛由十二座桥连接，S 是起点，T 是灯塔。" width="1200" height="640">
      <svg aria-hidden="true" viewBox="0 0 1200 640"></svg>
      ${Object.entries(points).map(([id,[x,y]])=>`<button type="button" data-node="${id}" style="left:${x/12}%;top:${y/6.4}%">${id}</button>`).join('')}
    </div>
    <p class="lab-note" role="status"></p>
    <div class="route-actions">
      <button type="button" class="route-reset">重走</button>
      <button type="button" class="route-back">退一步</button>
      <button type="button" class="route-solve">看最短路</button>
    </div>`
  const map=host.querySelector('.lab-route'), line=map.querySelector('svg')
  const note=host.querySelector('.lab-note'), back=host.querySelector('.route-back')
  let path='S'
  function plot(next) {
    const previous=path
    path=next
    map.dataset.path=path
    const current=path.at(-1), done=current==='T', count=path.length-1
    const exits=neighbors(current).filter(n=>!path.includes(n))
    for (const button of map.querySelectorAll('button')) {
      const id=button.dataset.node
      const state=id===current?'here':path.includes(id)?'past':!done && exits.includes(id)?'next':''
      button.className=state
      button.setAttribute('aria-label',id+({here:'，当前位置',past:'，返回此处',next:'，可走'}[state] || '')+(id==='T'?'，灯塔':''))
    }
    // Leave completed segments alone while the newest bridge lights up.
    let shared=0
    while(shared<path.length && previous[shared]===path[shared]) shared++
    while(line.childElementCount>Math.max(0,shared-1))line.lastElementChild.remove()
    for(let i=shared;i<path.length;i++){
      const segment=document.createElementNS('http://www.w3.org/2000/svg','path')
      segment.setAttribute('d',`M${points[path[i-1]]} L${points[path[i]]}`)
      segment.setAttribute('pathLength',1)
      line.append(segment)
      if(!reduced.matches) segment.animate({strokeDashoffset:[1,0]},{duration:195,delay:125*(i-shared),fill:'backwards',easing:'ease-out'})
    }
    back.disabled=count===0
    const route=[...path].join(' → ')
    if(done) note.textContent=path.length===shortest.length ? `${route}，恰好 ${count} 条边，已是最短路。` : `走了 ${count} 条边到达灯塔。还能再短一点吗？`
    else if(!count) note.textContent='从 S 出发，点相邻的小岛，走到灯塔 T。'
    else note.textContent=`${route}，已走 ${count} 条边。`+(exits.length?'':'请退一步。')
  }
  for(const button of map.querySelectorAll('button')) button.onclick=()=>{
    const id=button.dataset.node
    if(path.includes(id))return plot(path.slice(0,path.indexOf(id)+1))
    if(path.endsWith('T')) {note.textContent='已到灯塔。点「重走」再试一次。';return}
    if(!neighbors(path.at(-1)).includes(id)){
      note.textContent=`${path.at(-1)} 和 ${id} 之间没有桥，试试相邻的小岛。`
      return
    }
    plot(path+id)
  }
  back.onclick=()=>plot(path.slice(0,-1))
  host.querySelector('.route-reset').onclick=()=>plot('S')
  host.querySelector('.route-solve').onclick=()=>{
    if(path===shortest) plot('S')
    plot(shortest)
  }
  plot('S')
}
