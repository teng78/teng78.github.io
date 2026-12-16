// A city belongs to the photo. Albums may span several stops on one trip.
export function createPinPicker(root, gallery, selected = [], initialCity = '') {
  const editing = selected.length > 0
  const cities = new Map()
  // Keep the same default position as the newest dated visit on the public map.
  const visits = gallery.filter(row=>row.pin).sort((a,b)=>(b.taken || '').localeCompare(a.taken || ''))
  for (const row of visits) {
    if (!cities.has(row.pin.city)) cities.set(row.pin.city, row.pin)
  }
  for (const entry of window.travelCities || []) {
    if (!cities.has(entry.city)) cities.set(entry.city, entry)
  }
  const first = selected[0]?.pin
  const initial = first && selected.every(row => row.pin?.city === first.city) ? first : null
  const sameDate = selected.every(row => row.taken === selected[0]?.taken)
  const initialDate = sameDate ? selected[0]?.taken || '' : ''
  let pin = initial, removing = false, removeDate = false, pinEdited = false
  const list = editing ? 'edit-cities' : 'draft-cities'
  root.classList.add('pin-editor')
  root.innerHTML = `
    <div class="travel-fields">
      <div class="pin-field">
        <label>旅行城市（选填）<input class="pin-city" maxlength="40" autocomplete="off"
          list="${list}" placeholder="例如 南京"></label>
        ${selected.some(row => row.pin) ? '<button type="button" class="pin-remove">移除标记</button>' : ''}
      </div>
      <div class="pin-field">
        <label>拍摄日期（选填）<input class="pin-taken" type="date" min="0001-01-01" max="9999-12-31"></label>
        ${selected.some(row => row.taken) ? '<button type="button" class="date-remove">移除日期</button>' : ''}
      </div>
    </div>
    <datalist id="${list}"></datalist>
    <p class="pin-message" role="status"></p>
    <details class="pin-details">
      <summary>查看或调整图钉</summary>
      <button class="pin-map" type="button" aria-label="点击放置图钉，方向键微调">
        <img src="../assets/travel-map.svg#labels" alt="" draggable="false"><span hidden></span>
      </button>
      <p>点地图放置图钉，方向键微调。按住 Shift 可加快移动。</p>
    </details>`
  const $ = selector => root.querySelector(selector)
  const city = $('.pin-city'), remove = $('.pin-remove'), message = $('.pin-message')
  const date = $('.pin-taken'), clearDate = $('.date-remove')
  const details = $('.pin-details'), map = $('.pin-map'), marker = $('.pin-map span')
  $('datalist').replaceChildren(...[...cities.values()].map(entry => new Option(entry.province || '已标记', entry.city)))
  city.value = initial?.city || initialCity
  date.value = initialDate
  function draw() {
    marker.hidden = !pin
    if (pin) {
      marker.style.left = pin.x + '%'
      marker.style.top = pin.y + '%'
      map.setAttribute('aria-label', pin.city + '，向右 ' + pin.x + '%，向下 ' + pin.y + '%。方向键微调。')
    } else map.setAttribute('aria-label','在地图中心放置图钉，方向键微调')
    details.hidden = removing || !city.value.trim()
    if (details.hidden) details.open = false
    if (removing) message.textContent = '确认后将移除所选照片的城市标记。'
    else if (pin) message.textContent = '所选照片将连到「' + pin.city + '」。'
    else if (city.value.trim()) message.textContent = '未找到这个城市，请在地图上点选位置。'
    else message.textContent = editing ? '留空保留原标记。' : '这批照片共用一个城市。城市留空时只加入相册。'
    if (removeDate) message.textContent += '确认后将移除拍摄日期。'
    else if (editing && !date.value && selected.some(row => row.taken)) message.textContent += '日期留空会保留原日期。'
    if ((pin && !removing) || (date.value && !removeDate)) message.textContent += '填写的城市与日期将公开。'
  }
  city.oninput = () => {
    city.setCustomValidity('')
    pinEdited = true
    const name = city.value.trim()
    const match = cities.get(name) || cities.get(name.replace(/市$/, ''))
    pin = match ? {city:match.city, x:match.x, y:match.y} : null
    draw()
  }
  details.ontoggle = () => {
    if (details.open) details.scrollIntoView({block:'nearest'})
  }
  if (remove) remove.onclick = () => {
    removing = !removing
    city.setCustomValidity('')
    city.disabled = removing
    remove.textContent = removing ? '取消移除' : '移除标记'
    draw()
  }
  date.oninput = () => {
    city.setCustomValidity('')
    draw()
  }
  if (clearDate) clearDate.onclick = () => {
    removeDate = !removeDate
    date.disabled = removeDate
    clearDate.textContent = removeDate ? '取消移除' : '移除日期'
    date.oninput()
  }
  function place(x, y) {
    const round = n => Number(Math.max(0,Math.min(n,100)).toFixed(2))
    pin = {city:pin?.city || city.value.trim(), x:round(x), y:round(y)}
    pinEdited = true
    city.setCustomValidity('')
    draw()
  }
  map.onclick = event => {
    if (!event.detail) return place(pin?.x ?? 50, pin?.y ?? 50)
    const bounds = $('img').getBoundingClientRect()
    place(100 * (event.clientX - bounds.left) / bounds.width, 100 * (event.clientY - bounds.top) / bounds.height)
  }
  map.onkeydown = event => {
    const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[event.key]
    if (!direction) return
    event.preventDefault()
    const step = event.shiftKey ? 2 : .2
    place((pin?.x ?? 50) + direction[0] * step, (pin?.y ?? 50) + direction[1] * step)
  }
  $('img').onerror = () => {
    map.disabled = true
    $('.pin-details p').textContent = '地图加载失败。请重新载入页面，或从城市列表中选择。'
  }
  if (initialCity) city.oninput()
  else draw()
  return function readTravel() {
    const changes = {}
    if (!date.reportValidity()) throw new Error('请填写有效的拍摄日期。')
    if (removeDate) changes.taken = null
    else if (date.value && date.value !== initialDate) changes.taken = date.value
    if (removing) changes.pin = null
    else if (pinEdited && pin) changes.pin = pin
    if (!removing && city.value.trim() && !pin) {
      details.open = true
      city.setCustomValidity('请在地图上点选位置。')
    } else if (editing && !Object.keys(changes).length) {
      city.setCustomValidity('请更改城市或拍摄日期。')
    }
    if (!city.reportValidity()) throw new Error(city.validationMessage)
    return changes
  }
}
