// The article flows continuously through CSS columns. Only the visible spread moves.
window.createBookPages = function createBookPages(view, onChange, {position, save, scrolling}) {
  const columns = view.firstElementChild
  const prose = columns.lastElementChild
  const walker = document.createTreeWalker(columns, NodeFilter.SHOW_TEXT)
  const texts = []
  while (walker.nextNode()) {
    if (/\S/.test(walker.currentNode.data)) texts.push(walker.currentNode)
  }
  const listeners = new AbortController()
  const {signal} = listeners
  let state, anchor, width, lastScroll = 0, scrollTimer
  // Save a text node and character offset, never a viewport-dependent page number.
  // Inline links and emphasis have their own text nodes in the same document order.
  function character(node, offset) {
    const range = document.createRange()
    range.setStart(node, offset)
    range.setEnd(node, offset + 1)
    return range
  }
  if (position && Number.isInteger(position.node) && Number.isInteger(position.offset) &&
      position.offset >= 0 && position.offset < texts[position.node]?.length) {
    anchor = character(texts[position.node], position.offset)
  }

  // Work in unscaled CSS pixels even if a parent is animated or zoomed.
  function pageOf(node, stride) {
    const box = columns.getBoundingClientRect()
    const rect = node.getClientRects()[0]
    if (!rect || !box.width || !stride) return null
    return Math.floor(((rect.left - box.left) * width / box.width + 1) / stride)
  }

  // Find the first character of the spread, even midway through a very long paragraph.
  // Keep this same range across repeated resizes until the next intentional turn.
  function bookmark() {
    if (!texts.length || (scrolling ? view.scrollTop <= 0 : state.page === 0)) {
      anchor = null
      save(null)
      return
    }
    const top = view.getBoundingClientRect().top
    function first(length, test) {
      let low = 0, high = length - 1
      while (low < high) {
        const mid = Math.floor((low + high) / 2)
        if (test(mid)) high = mid
        else low = mid + 1
      }
      return low
    }
    function at(node, index) {
      const range = character(node, index)
      if (scrolling) return range.getBoundingClientRect().bottom > top + 1
      return pageOf(range, state.stride) >= state.page
    }
    const node = first(texts.length, i => at(texts[i], texts[i].length - 1))
    const offset = first(texts[node].length, i => at(texts[node], i))
    anchor = character(texts[node], offset)
    save({node, offset})
  }

  function flushScroll() {
    clearTimeout(scrollTimer)
    if (!scrolling || !view.clientHeight || lastScroll === view.scrollTop) return
    lastScroll = view.scrollTop
    bookmark()
  }
  function updateScroll() {
    const max = view.scrollHeight - view.clientHeight
    onChange({scroll: max > 0 ? Math.min(1, Math.max(0, view.scrollTop / max)) : 1})
  }

  function show(index, {pages, visible, stride}) {
    const page = Math.max(0, Math.floor(Math.min(index, pages - 1) / visible) * visible)
    if (state && state.page === page && state.pages === pages && state.visible === visible &&
        Math.abs(state.stride - stride) < .0001) return
    state = {page, pages, visible, stride}
    columns.style.transform = `translateX(${-page * stride}px)`
    onChange({...state})
  }

  function measure() {
    if (signal.aborted || (state && !columns.offsetWidth)) return
    if (scrolling) {
      view.scrollTop = anchor ? view.scrollTop + anchor.getBoundingClientRect().top - view.getBoundingClientRect().top - 3 : 0
      lastScroll = view.scrollTop
      updateScroll()
      return
    }
    const style = getComputedStyle(columns)
    const visible = Number(style.columnCount) || 1
    const gap = style.columnGap === 'normal' ? parseFloat(style.fontSize) : parseFloat(style.columnGap)
    width = parseFloat(style.width) || columns.clientWidth
    let stride = (width + gap) / visible
    // Each block fragment occupies one physical column. The title can fill earlier ones.
    const fragments = prose.getClientRects()
    const pages = Math.max(1, fragments.length + (stride ? Math.round(prose.offsetLeft / stride) : 0))
    const box = columns.getBoundingClientRect()
    if (pages > 1 && box.width && fragments.length) {
      // Measure actual column pitch to prevent accumulated fractional-pixel drift.
      const last = fragments[fragments.length - 1]
      const scale = Math.abs(box.width - width) < .001 ? 1 : box.width / width
      const pitch = (last.left - box.left) / scale / (pages - 1)
      if (Math.abs(pitch - stride) < .1) stride = pitch
    }
    const progress = state ? state.page / state.pages : 0
    show((anchor && pageOf(anchor, stride)) ?? Math.round(progress * pages), {pages, visible, stride})
  }

  function jump(index) {
    if (signal.aborted || scrolling || !Number.isFinite(index)) return
    const previous = state.page
    show(index, state)
    if (previous !== state.page) bookmark()
  }

  view.addEventListener('scroll', () => {
    if (!scrolling) return
    updateScroll()
    clearTimeout(scrollTimer)
    scrollTimer = setTimeout(flushScroll, 120)
  }, {signal, passive:true})
  window.addEventListener('pagehide', flushScroll, {signal})
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushScroll() }, {signal})
  columns.addEventListener('focusin', event => {
    if (scrolling) return
    view.scrollLeft = view.scrollTop = 0
    jump(pageOf(event.target, state.stride) ?? state.page)
  }, {signal})
  const observer = new ResizeObserver(measure)
  observer.observe(view)
  window.addEventListener('resize', measure, {signal})
  document.fonts.addEventListener('loadingdone', measure, {signal})
  columns.style.transform = 'translateX(0)'
  measure()
  return {
    jump,
    reflow(scroll, apply) {
      flushScroll()
      apply()
      scrolling = scroll
      state = null
      view.scrollTop = 0
      columns.style.transform = 'translateX(0)'
      measure()
    },
    destroy() {
      flushScroll()
      listeners.abort()
      observer.disconnect()
    }
  }
}
