# L 的个人网站

[打开网站](https://teng78.github.io/) · [全部作品](https://teng78.github.io/#projects) · [影像](https://teng78.github.io/#gallery) · [随笔](https://teng78.github.io/#posts) · [照片配色](https://teng78.github.io/#palette)

网站使用静态 HTML、CSS 和 JavaScript。GitHub Pages 从 `main` 分支的 `/docs` 目录自动发布。内容修改提交后，可以在 [Actions](https://github.com/teng78/teng78.github.io/actions) 查看发布进度。

## 更新内容

登录 GitHub 后，在网页上上传文件，再编辑 [内容清单](https://github.com/teng78/teng78.github.io/edit/main/docs/content.js)。把下面对应的对象复制到数组最前面，保留末尾逗号。每个 `id` 用唯一的英文短名，发布后尽量保留，旧分享链接就可以继续使用。

### 发布网站、工具或教材可视化

已有网站可以直接使用完整网址。自带 HTML、CSS、JavaScript 的小网站可以整个文件夹上传到 `docs/apps/`，例如 `docs/apps/waves/index.html`。应用内的文件路径用相对路径。需要服务器、数据库或密钥的项目请单独部署，再填写公开地址。

在 `projects` 中添加一条记录。首项是首页大图，其后两项也会出现在首页，其余项目见「全部作品」。分类按 `type` 自动生成。没有封面、仓库或在线地址时，删掉对应字段即可。

```js
{
  id: 'waves',
  title: '波的叠加',
  type: '教材可视化',
  description: '调整两列波的频率与相位，观察合成波的振幅。',
  url: 'apps/waves/',
  action: '打开网站',
  source: 'https://github.com/teng78/你的仓库名',
  cover: 'assets/waves.webp'
},
```

### 添加摄影或 AI 油画

[上传图片到 assets](https://github.com/teng78/teng78.github.io/upload/main/docs/assets)，再往 `gallery` 添加记录。建议用英文文件名，导出长边约 1600 像素的 JPG 或 WebP。发布前检查 EXIF、定位和肖像授权。照片配色工具也会自动读入这些图片。

```js
{
  id: 'morning',
  title: '早晨',
  type: '摄影',
  src: 'assets/morning.jpg',
  alt: '清晨的阳光透过薄雾照在海面上',
  credit: 'L'
},
```

创作媒介可填 `AI 油画`。示例图片标有 `sample: true`，换上自己的作品后应删除该字段和原作者的 `url`，并填写实际署名。相同文件名的图片可能暂时被浏览器缓存，新作品建议换文件名。

### 发布随笔

在 [posts 新建文章](https://github.com/teng78/teng78.github.io/new/main/docs/posts)，文件名例如 `summer.md`。正文直接从第一个段落开始，段落之间留空行。支持 `## 小标题`、加粗、行内代码和 HTTPS 链接。然后在 `posts` 数组开头加上记录。

```js
{
  id: 'summer',
  title: '夏天的海',
  date: '2026-12-14',
  intro: '一段关于海风的记录。',
  file: 'posts/summer.md'
},
```

这篇文章的分享地址为 `https://teng78.github.io/#post/summer`。大图的分享地址形如 `https://teng78.github.io/#photo/sea`。

## 本机预览

在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1 --directory docs`，然后在浏览器打开 [本机预览](http://127.0.0.1:8000/)。文章加载和图片取色需要 HTTP 环境。站点没有后台账号，选入照片配色的本地图片不会发到服务器。

## 内容和素材

- 图算法、作业提交检查和计算机系统课程项目分别来自 [oop-graph-algorithms](https://github.com/teng78/oop-graph-algorithms)、[SubmitReady](https://github.com/teng78/SubmitReady)、[PA-ICS2026](https://github.com/teng78/PA-ICS2026)。首篇随笔节选自[项目复盘原文](https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md)。
- 摄影示例由 [Cesar Andriola](https://unsplash.com/photos/XZ1LKbyRtRI)、[Sora Sagano](https://unsplash.com/photos/8gPd0AWSjtA) 和 [MAK](https://unsplash.com/photos/05YHB0Kj3iA) 拍摄，遵循 [Unsplash License](https://unsplash.com/license)。
- 海边插画、标题笔迹、海鸥、项目封面和画廊的两幅 AI 油画示例使用 OpenAI 图像生成制作。图算法封面是项目插画，代码和算法说明见仓库。
- 本地字体为 Noto Sans SC 和 Noto Serif SC 的字形子集，缺字使用系统中文字体。许可见 [OFL-sans.txt](docs/assets/OFL-sans.txt) 和 [OFL.txt](docs/assets/OFL.txt)。
