function mountPalette(container) {
  const icon = path => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">${path}</svg>`;
  const copy = icon('<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>');
  const upload = icon('<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>');
  const download = icon('<path d="M12 3v13m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>');
  const app = document.createElement('section');
  app.className = 'lp-tool';
  app.innerHTML = `
    <h1>照片配色</h1>
    <p class="lp-lead">从一张图里提取五种颜色，点选色块即可复制色值。</p>
    <div class="lp-grid">
      <div>
        <figure>
          <div class="lp-preview"></div>
          <figcaption></figcaption>
        </figure>
        <div class="lp-examples" role="group" aria-label="从画廊选图"></div>
      </div>
      <div class="lp-controls">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden>
        <button type="button" class="lp-open">${upload}选择本地图片</button>
        <p class="lp-privacy">图片仅在本机处理，不会上传。</p>
        <div class="lp-colors" role="group" aria-label="点击复制颜色"></div>
        <div class="lp-results">
          <button type="button" class="lp-save" disabled>${download}保存色卡</button>
          <span class="lp-status" role="status"></span>
        </div>
      </div>
    </div>`;
  container.replaceChildren(app);
  const get = sel => app.querySelector(sel);
  const examples = get('.lp-examples'), input = get('input');
  const status = get('.lp-status'), save = get('.lp-save');
  let palette = [], version = 0, localURL;

  async function copyHex(hex, button) {
    const current = version;
    try {
      await navigator.clipboard.writeText(hex);
      if (current === version) status.textContent = '已复制 ' + hex;
    } catch {
      if (current !== version) return;
      const range = document.createRange();
      range.selectNodeContents(button.querySelector('span'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = '色值已选中，请手动复制。';
    }
  }

  async function show(item, file) {
    const current = ++version;
    const img = new Image();
    if (localURL) URL.revokeObjectURL(localURL);
    localURL = file ? URL.createObjectURL(file) : null;
    img.alt = file ? file.name : item.alt || item.title;
    img.src = localURL || item.src;
    status.textContent = '正在取色…';
    try {
      await img.decode();
      if (current !== version) return;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 130 / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(scale * img.naturalWidth));
      canvas.height = Math.max(1, Math.round(scale * img.naturalHeight));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      palette = extractPalette(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
      get('.lp-preview').replaceChildren(img);
      const caption = get('figcaption');
      caption.textContent = file ? file.name : item.title;
      if (!file && item.credit) {
        const credit = document.createElement(item.url ? 'a' : 'span');
        if (item.url) {
          credit.href = item.url;
          credit.target = '_blank';
          credit.rel = 'noopener noreferrer';
        }
        credit.textContent = item.credit;
        caption.append(item.sample ? ' · 示例图 / ' : ' · ', credit);
      }
      Array.from(examples.children).forEach((button, i) => {
        button.setAttribute('aria-pressed', String(site.gallery[i] === item));
      });
      get('.lp-colors').replaceChildren(...palette.map(hex => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', '复制 ' + hex);
        button.style.setProperty('--swatch', hex);
        button.innerHTML = `<span>${hex}</span>${copy}`;
        button.onclick = () => copyHex(hex, button);
        return button;
      }));
      save.disabled = false;
      status.textContent = '';
    } catch {
      if (current !== version) return;
      status.textContent = file ? '无法读取，请换一张 JPG 或 PNG 图片。' : '图片加载失败，请重试或换一张图。';
    }
  }

  for (const item of site.gallery) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', '使用图片「' + item.title + '」');
    const thumb = new Image();
    thumb.src = item.src;
    thumb.alt = '';
    button.append(thumb);
    button.onclick = () => show(item);
    examples.append(button);
  }
  get('.lp-open').onclick = () => input.click();
  input.onchange = () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)) {
      status.textContent = '请使用 JPG、PNG、WebP、AVIF 或 GIF 图片。';
      return;
    }
    show(null, file);
  };
  save.onclick = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 450;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    palette.forEach((hex, index) => {
      ctx.fillStyle = hex;
      ctx.fillRect(index * 240, 0, 240, 360);
      ctx.fillStyle = '#092e35';
      ctx.fillText(hex, index * 240 + 120, 417);
    });
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = 'palette-' + palette[0].slice(1) + '.png';
    link.click();
  };
  if (site.gallery.length) show(site.gallery.find(item => item.id === 'sea') || site.gallery[0]);
  else status.textContent = '请选择一张本地图片。';
  return () => {
    version++;
    if (localURL) URL.revokeObjectURL(localURL);
    app.remove();
  };
}
