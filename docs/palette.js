// 输入 Canvas 的 RGBA 像素。颜色不足时重复已有颜色，全透明时返回白色。
function extractPalette(data, count = 5) {
  if (count <= 0) return [];
  const bins = new Map();
  for (let i = 0; i + 3 < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    if (!alpha) continue;
    const key = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4);
    if (!bins.has(key)) bins.set(key, [0, 0, 0, 0]);
    const bin = bins.get(key);
    for (let c = 0; c < 3; c++) bin[c] += data[i + c] * alpha;
    bin[3] += alpha;
  }
  const mean = ([r, g, b, w]) => [r / w, g / w, b / w];
  const distance = (a, b) => 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;
  const colors = Array.from(bins.values(), bin => ({ rgb: mean(bin), weight: bin[3] }));
  if (!colors.length) return Array(count).fill('#FFFFFF');

  // 先保留最常见的颜色，再选距离远、饱和度高且有一定面积的代表色。
  const centers = [];
  while (centers.length < Math.min(count, colors.length)) {
    let best = -1, choice;
    for (const { rgb, weight } of colors) {
      const chroma = (Math.max(...rgb) - Math.min(...rgb)) / 255;
      const gap = Math.min(...centers.map(center => distance(center, rgb)));
      const score = centers.length ? gap * Math.sqrt(weight) * (1 + 2 * chroma) : weight;
      if (score > best) { best = score; choice = rgb; }
    }
    centers.push(choice);
  }

  // 用按像素面积加权的聚类修正取样偏差。
  for (let round = 0; round < 6; round++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const { rgb, weight } of colors) {
      let nearest = 0;
      for (let j = 1; j < centers.length; j++) {
        if (distance(rgb, centers[j]) < distance(rgb, centers[nearest])) nearest = j;
      }
      for (let c = 0; c < 3; c++) sums[nearest][c] += rgb[c] * weight;
      sums[nearest][3] += weight;
    }
    sums.forEach((sum, j) => { if (sum[3]) centers[j] = mean(sum); });
  }
  const light = rgb => {
    const [r, g, b] = rgb.map(channel => {
      const v = channel / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const palette = centers.map(rgb => rgb.map(Math.round)).sort((a, b) => light(b) - light(a));
  return Array.from({ length: count }, (_, i) => {
    const rgb = palette[Math.floor(i * palette.length / count)];
    return '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  });
}
