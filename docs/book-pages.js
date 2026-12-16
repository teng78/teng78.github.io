// The article flows continuously through CSS columns. Only the visible spread moves.
window.createBookPages = function createBookPages(view, onChange) {
  const columns = view.firstElementChild
  const prose = columns.lastElementChild
  const walker = document.createTreeWalker(columns, NodeFilter.SHOW_TEXT)
  const texts = []
  while (walker.nextNode()) {
    if (/\S/.test(walker.currentNode.data)) texts.push(walker.currentNode)
  }
  const listeners = new AbortController()
  const {signal} = listeners
  let state, anchor, width

  // Work in unscaled CSS pixels even if a parent is animated or zoomed.
  function pageOf(node, stride) {
    const box = columns.getBoundingClientRect()
    const rect = node.getClientRects()[0]
    if (!rect || !box.width || !stride) return null
    return Math.floor(((rect.left - box.left) * width / box.width + 1) / stride)
  }

  // Find the first character of the spread, even midway through a very long paragraph.
  // Keep this same range across repeated resizes until the next intentional turn.
  function bookmark(page) {
    if (!page || !texts.length) return null
    const range = document.createRange()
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
      range.setStart(node, index)
      range.setEnd(node, index + 1)
      return pageOf(range, state.stride) >= page
    }
    const node = texts[first(texts.length, i => at(texts[i], texts[i].length - 1))]
    const index = first(node.length, i => at(node, i))
    return at(node, index) ? range : null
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
    if (signal.aborted || !Number.isFinite(index)) return
    const previous = state.page
    show(index, state)
    if (previous !== state.page) anchor = bookmark(state.page)
  }

  columns.addEventListener('focusin', event => {
    view.scrollLeft = view.scrollTop = 0
    anchor = document.createRange()
    anchor.selectNodeContents(event.target)
    show(pageOf(event.target, state.stride) ?? state.page, state)
  }, {signal})
  const observer = new ResizeObserver(measure)
  observer.observe(view)
  window.addEventListener('resize', measure, {signal})
  document.fonts.addEventListener('loadingdone', measure, {signal})
  columns.style.transform = 'translateX(0)'
  measure()
  return {
    jump,
    destroy() {
      listeners.abort()
      observer.disconnect()
    }
  }
}
