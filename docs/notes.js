// The archive and the single entry use the same paper, heading and permalink.
function createNotes(root, {esc, icon, external}) {
  const $ = selector => root.querySelector(selector)
  const href = post => '#post/' + encodeURIComponent(post.id)
  const key = post => 'L:bookmark:' + post.id
  const originalRestoration = history.scrollRestoration
  const months = '一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ')
  const weekday = date => '周' + '日一二三四五六'[new Date(date + 'T00:00:00Z').getUTCDay()]
  let current, listTop = 0, session, release
  function bookmark(post) {
    try {
      const pos = JSON.parse(localStorage.getItem(key(post)))
      if (pos && pos.digest === post.digest && Number.isInteger(pos.node) && pos.node >= 2 &&
          Number.isInteger(pos.offset) && pos.offset >= 0) return pos
    } catch { /* Local storage is optional. */ }
  }
  function save(post, position) {
    try {
      if (position) localStorage.setItem(key(post), JSON.stringify({...position, digest:post.digest}))
      else localStorage.removeItem(key(post))
    } catch { /* Private browsing. */ }
  }

  // Keep the latest entry's request so opening the preview never downloads it twice.
  let latest
  function load(post, first) {
    if (post === first && latest) return latest
    const request = fetch(post.file, {cache:'no-cache'}).then(response => {
      if (!response.ok) throw Error('文章加载失败')
      return response.text()
    })
    if (post === first) {
      latest = request
      request.catch(() => { latest = null })
    }
    return request
  }
  function markdown(source, preview = false) {
    return source.trim().split(/\r?\n\s*\r?\n/).map(block => {
      const tag = /^#{1,3}\s/.test(block) ? 'h2' : 'p'
      const text = esc(block.replace(/^#{1,3}\s+/,''))
        .replace(/\x60([^\x60\n]+)\x60|\*\*([^*\n]+)\*\*|\[([^\[\]\n]+)\]\((https?:\/\/[^\s()]+)\)/g,
          (_,code,bold,label,url) => code ? '<code>'+code+'</code>' : bold ? '<strong>'+bold+'</strong>'
            : preview ? label : '<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+'</a>')
        .replaceAll('\n','<br>')
      return '<'+tag+'>'+text+'</'+tag+'>'
    }).join('')
  }

  // A generated cover already contains both title and date. Leave the same text
  // available to assistive technology, and show it if the image can't be loaded.
  function heading(post) {
    const [year,month,day] = post.date.split('-')
    const cover = post.share === 'card'
      ? `<img src="posts/${encodeURIComponent(post.id)}/cover.jpg" width="1200" height="630" alt="" fetchpriority="high">` : ''
    return `<header class="note-heading">
      ${cover}
      <span class="paper-tab">随笔</span>
      <div class="note-caption">
        <time datetime="${esc(post.date)}">${esc(year)}年${+month}月${+day}日${weekday(post.date)}</time>
        <h1>${esc(post.title)}</h1>
      </div>
    </header>`
  }
  function watchCover() {
    const image = $('.note-heading img')
    if (!image) return
    image.onerror = () => image.remove()
    if (image.complete && !image.naturalWidth) image.remove()
  }
  function serial(number, lead) {
    return `<span class="letter-number">${lead ? 'L · ' : ''}Letter №${number}</span>`
  }
  function actions(post, number, lead) {
    const marked = bookmark(post)
    const text = marked ? '继续阅读' : '阅读全文'
    return `<div class="note-end">
      ${serial(number,lead)}
      ${marked ? `<button type="button" class="read-start" aria-label="从头读《${esc(post.title)}》">从头读</button>` : ''}
      <a class="note-open" href="${href(post)}" aria-label="${text}《${esc(post.title)}》"${current === post.id ? ' aria-current="page"' : ''}>${text}${icon('arrow')}</a>
    </div>`
  }
  function older(post, number) {
    const [,month,day] = post.date.split('-')
    return `<li class="note-row">
      <time datetime="${esc(post.date)}"><b>${esc(day)}</b><span>${months[+month-1]}月</span><span>${weekday(post.date)}</span></time>
      <article class="note-paper older-note">
        <h3>${esc(post.title)}</h3>
        ${post.intro ? `<p>${esc(post.intro)}</p>` : ''}
        ${actions(post,number,false)}
      </article>
    </li>`
  }
  function archive(posts) {
    if (posts.length < 2) return ''
    const years = new Map()
    for (let i = 1; i < posts.length; i++) {
      const year = posts[i].date.slice(0,4)
      if (!years.has(year)) years.set(year, [])
      years.get(year).push(older(posts[i], posts.length-i))
    }
    return '<h2 class="earlier-title">更早的手记</h2>' + [...years].map(([year,entries]) =>
      `<section class="note-year">
        <div class="year-label"><h2><small>Anno</small>${esc(year)}</h2>
          <span>${entries.length} ${entries.length === 1 ? 'letter' : 'letters'}</span></div>
        <ol>${entries.join('')}</ol>
      </section>`).join('')
  }
  function list(posts, signal) {
    const first = posts[0]
    root.innerHTML = `<div class="notes-list">
      <article class="note-paper newest-note">
        ${heading(first)}
        <div class="note-preview"><div class="note-text" aria-busy="true"></div></div>
        ${actions(first,posts.length,true)}
      </article>
      ${archive(posts)}
    </div>`
    watchCover()
    const preview = $('.note-preview')
    const body = $('.note-text')
    body.textContent = first.intro || ''
    function measure() {
      preview.classList.toggle('faded',body.scrollHeight > preview.clientHeight + 1)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    observer.observe(preview)
    signal.addEventListener('abort', () => observer.disconnect(),{once:true})
    load(first, first).then(text => {
      if (signal.aborted) return
      const excerpt = text.trim().split(/\r?\n\s*\r?\n/,6).join('\n\n').slice(0,600)
      body.innerHTML = markdown(excerpt, true)
      body.removeAttribute('aria-busy')
      measure()
    }, () => {
      if (signal.aborted) return
      body.removeAttribute('aria-busy')
      if (!first.intro) body.textContent = '暂时无法预览，请打开全文重试。'
      measure()
    })
    root.addEventListener('click', event => {
      const reset = event.target.closest('.read-start')
      if (!reset) return
      const link = reset.nextElementSibling
      const post = posts.find(item => href(item) === link.hash)
      if (post) save(post, null)
      link.click()
    },{signal})
  }

  function status(message, retry, back = false) {
    root.innerHTML = `<p role="status" class="note-status">${message}
      ${retry ? '<button type="button">重新加载</button>' : ''}
      ${back ? '<a href="#posts">全部手记</a>' : ''}</p>`
    if (retry) $('button').onclick = retry
  }
  async function read(posts, post, signal) {
    status('正在加载手记…')
    let source
    try { source = await load(post,posts[0]) } catch {
      if (!signal.aborted) status('文章加载失败。', () => read(posts,post,signal), true)
      return
    }
    if (signal.aborted) return
    const index = posts.indexOf(post)
    const start = Math.max(0,Math.min(index-2,posts.length-5))
    const neighbours = posts.length > 1 ? posts.slice(start,start+5).map(other =>
      `<a href="${href(other)}"${post === other ? ' aria-current="page"' : ''}>${esc(other.title)}</a>`).join('') : ''
    root.innerHTML = `<div class="note-reader">
      <aside class="note-siblings" aria-label="附近的手记">
        <a class="all-notes" href="#posts">${icon('arrow')}全部手记</a>
        ${neighbours}
      </aside>
      <article class="note-paper note-full">
        ${heading(post)}
        <div class="note-text">${markdown(source)}${post.url ? external(post.url,'阅读完整原文 ' + icon('out')) : ''}</div>
        <div class="note-end">${serial(posts.length-index,true)}<a href="#posts">返回手记${icon('arrow')}</a></div>
      </article>
      <aside class="note-tools" aria-label="阅读工具"></aside>
    </div>`
    watchCover()
    release = connectReading($('.note-reader'),post,icon,bookmark(post),pos => save(post,pos),signal)
  }

  return {
    close(leaving) {
      if ($('.notes-list')) listTop = scrollY
      release?.()
      release = null
      session?.abort()
      root.replaceChildren()
      if (leaving) {
        history.scrollRestoration = originalRestoration
        current = null
        listTop = 0
      }
    },
    show(posts, post, loading, error) {
      // A native history jump before hashchange would save the list's scroll
      // offset as the last-read character in the outgoing article.
      history.scrollRestoration = 'manual'
      session = new AbortController()
      if (loading) status('正在加载手记…')
      else if (error) status('手记加载失败。', () => location.reload())
      else if (!posts.length) status('还没有公开的手记。')
      else if (post) {
        current = post.id
        read(posts,post,session.signal)
      } else {
        list(posts,session.signal)
        return listTop
      }
      return 0
    }
  }
}
