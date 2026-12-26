function setupHomeLinks(site) {
  for (const a of document.querySelectorAll('#home [data-social]')) {
    const target = site.socials?.[a.dataset.social]
    if (/^https:\/\//i.test(target)) {
      a.href = target
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
    } else {
      a.removeAttribute('title')
      a.setAttribute('aria-hidden','true')
    }
  }
}

// Keep the first screen independent of the individual article bodies.
function updateHomeStats(site) {
  const latest = site.posts.reduce((last,post) =>
    !last || (post.date || '') > (last.date || '') ? post : last, null)
  if (latest) document.querySelector('#latest-post').href = '#post/' + encodeURIComponent(latest.id)

  const counts = [site.posts.length + ' 篇']
  if (site.posts.every(post => Number.isInteger(post.words))) {
    const total = site.posts.reduce((sum,post) => sum + post.words, 0)
    counts.push(total >= 10000 ? Number((total / 10000).toFixed(1)) + ' 万字' : total + ' 字')
  }
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.floor((today - Date.parse(site.since)) / 86400000)
  if (Number.isFinite(days)) counts.push(Math.max(0,days) + ' 天')
  document.querySelector('.site-counts').textContent = counts.join('　·　')
}
