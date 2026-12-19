// Coordinates are on the original 1922 × 818 illustration. The green 1–3–5–7
// trail is part of the print. A blue route shows the visitor's own BFS result.
function connectPathDemo(root) {
  const points = [[356,390],[703,200],[773,460],[1210,187],[1231,460],[937,638],[1593,340]]
  const edges = ['13','12','23','24','35','36','45','47','56','57']
  function shortest(start, end) {
    const queue = [start], seen = new Set([start])
    for (const path of queue) {
      const from = path.at(-1)
      if (from===end) return path
      for (const pair of edges) {
        if (!pair.includes(from)) continue
        const to = pair.replace(from,'')
        if (seen.has(to)) continue
        seen.add(to)
        queue.push(path+to)
      }
    }
  }

  const scene = document.createElement('div')
  scene.className = 'path-scene'
  scene.append(root.querySelector('img'))
  scene.insertAdjacentHTML('beforeend',`<svg viewBox="0 0 1922 818" aria-hidden="true"></svg>
    ${points.map(([x,y],i)=>`<button type="button" class="path-point" style="left:${x/19.22}%;top:${y/8.18}%" data-vertex="${i+1}" aria-label="节点 ${i+1}"></button>`).join('')}`)
  root.append(scene)
  root.insertAdjacentHTML('beforeend',`<div class="path-caption">
    <span role="status"></span><button type="button" disabled>重选</button></div>`)
  root.setAttribute('role','group')
  root.setAttribute('aria-label','选择两个节点，寻找最短路')
  const line = scene.querySelector('svg')
  const dots = [...scene.querySelectorAll('button')]
  const status = root.querySelector('[role=status]')
  const reset = root.querySelector('.path-caption button')
  let start, finished
  function choose(vertex) {
    const end = start && !finished && start!==vertex ? vertex : null
    if (!end) start = vertex
    finished = !!end
    reset.disabled = !start
    const path = finished ? shortest(start,end) : start || ''
    status.textContent = finished ? `${[...path].join(' → ')}　最短 ${path.length-1} 条边`
      : start ? `已选起点 ${start}，再点一个终点` : '点选两个数字，看看最短路'
    for (const button of dots) {
      const id = button.dataset.vertex
      button.setAttribute('aria-pressed',String(path.includes(id)))
      button.setAttribute('aria-label', '节点 '+id+(id===start?'，起点':id===end?'，终点':''))
    }
    line.replaceChildren()
    if (!finished) return
    for (let i=1;i<path.length;i++) {
      const a=points[path[i-1]-1], b=points[path[i]-1]
      const distance=Math.hypot(b[0]-a[0],b[1]-a[1])
      const trim=(p,q)=>p.map((v,j)=>v+(q[j]-v)*71/distance).join(' ')
      const segment=document.createElementNS('http://www.w3.org/2000/svg','path')
      segment.setAttribute('d',`M${trim(a,b)} L${trim(b,a)}`)
      segment.setAttribute('pathLength','1')
      segment.style.animationDelay=(i-1)*145+'ms'
      line.append(segment)
    }
  }
  for (const button of dots) button.onclick=()=>choose(button.dataset.vertex)
  reset.onclick=()=>{ choose(null); dots[0].focus({preventScroll:true}) }
  choose(null)
}
