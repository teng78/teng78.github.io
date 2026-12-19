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
    <div class="repo-title"><h1>GitHub 项目</h1>${external(site.github,icon('github') + ' teng78 ' + icon('out'))}</div>
    ${pa ? `<article class="chip">
      <div class="chip-copy"><h2>${esc(pa.title)}</h2>
        <p>${esc(pa.description)}</p>
        <ul class="systems"><li>C</li><li>RISC-V 32</li><li>NEMU</li></ul>
        <div class="actions">${links(pa)}${pa.review ? external(pa.review,'项目复盘 '+icon('out'),'button secondary') : ''}</div>
      </div>
      <div class="processor">
        <img src="assets/processor.svg" width="600" height="370" alt="以芯片为主题的 RISC-V 32 系统项目插画">
        <svg aria-hidden="true" viewBox="0 0 600 370">
          <g transform="translate(305 222) scale(1.17 .63) rotate(-45)">
            <path pathLength="1" d="M-50 124v16l-54 54v38"/>
            <path pathLength="1" d="M70 124v22l36 36v92" transform="rotate(90)"/>
            <path pathLength="1" d="M50 124v19l39 39v83"/>
            <path pathLength="1" d="M-30 124v13l-51 51v47" transform="rotate(90)"/>
          </g>
        </svg>
      </div>
    </article>` : ''}
    <div class="repo-grid">${others.map(p=>`<article>
      <h2>${esc(p.title)}</h2><p>${esc(p.description)}</p>
      <div class="actions">${links(p)}</div></article>`).join('')}</div>
  </div>`
}
