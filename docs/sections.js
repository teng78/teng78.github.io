// Public pages share content, but each has its own materials and typography.
function renderSection(root, route, site, {icon, esc, external, links}) {
  const pa = site.projects.find(p => p.id === 'ics')
  const others = site.projects.filter(p => p.id !== 'ics')
  if (route === 'courses') {
    root.innerHTML = `<div class="course-page">
      <h1>课程网站</h1>
      <div class="notebook">
        ${site.courses.map(c => `<article>
          <div class="subject">${esc(c.subject)}</div>
          <h2>${esc(c.title)}</h2>
          <p>${esc(c.description)}</p>
          <div class="syllabus">${c.topics.map(t=>`<span>${esc(t)}</span>`).join('')}</div>
          <div class="course-links">${c.links.map(l=>external(l.url,esc(l.title)+icon('out'))).join('')}</div>
        </article>`).join('')}
      </div>
    </div>`
    return
  }
  root.innerHTML = `<div class="repository">
    <div class="repo-title"><h1>GitHub 项目</h1>${external(site.github,icon('github') + ' teng78 ' + icon('out'))}</div>
    ${pa ? `<article class="chip">
      <div class="chip-copy"><h2>${esc(pa.title)}</h2>
        <p>${esc(pa.description)}</p>
        <ul class="systems"><li>C</li><li>RISC-V 32</li><li>NEMU</li></ul>
        <div class="actions">${links(pa)}<a class="button secondary" href="#courses">课程资料 ${icon('arrow')}</a></div>
      </div>
      <img src="assets/processor.svg" alt="以芯片为主题的 RISC-V 32 系统项目插画">
    </article>` : ''}
    <div class="repo-grid">${others.map(p=>`<article>
      <h2>${esc(p.title)}</h2><p>${esc(p.description)}</p>
      <div class="actions">${links(p)}</div></article>`).join('')}</div>
  </div>`
}
