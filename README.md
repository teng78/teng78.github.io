# L 的个人博客与作品集

[首页](https://teng78.github.io/) · [GitHub 项目](https://teng78.github.io/#works) · [课程网站](https://teng78.github.io/#courses) · [摄影](https://teng78.github.io/#gallery) · [油画](https://teng78.github.io/#paintings) · [个人精选](https://teng78.github.io/#personal) · [随笔](https://teng78.github.io/#posts) · [关于](https://teng78.github.io/#about)

网站使用原生 HTML、CSS 和 JavaScript。GitHub Pages 直接发布 `main` 分支下的 `docs` 目录。修改提交后可在 [Actions](https://github.com/teng78/teng78.github.io/actions) 查看发布进度。

## 站主怎样管理影像和随笔

在 Windows 上安装 Node.js 22 或更新版及 GitHub CLI，并通过 `gh auth login` 登录有权限的站主账号。双击 `Manage.cmd`，管理窗口会自动在浏览器打开。使用期间保持命令窗口开启，结束时直接关闭。其他平台可以运行 `node manage.mjs`。日常管理无需安装 npm 依赖。

也可使用[在线管理](https://teng78.github.io/manage/)，仅给 `teng78.github.io` 这个仓库创建短期 GitHub 细粒度令牌，授予 Contents 读写权限。令牌只用于本页会话并直接发给 GitHub。请勿保存到源码、截图或聊天里。访客无需登录即可正常浏览。

- **上传照片或画作**　在「影像」中选分类，点「添加影像」，选择已有相册或填写新名称，批量选择 JPG、PNG、WebP 或 AVIF。浏览器将生成长边最大 2400 像素的 WebP 展示图和 600 像素缩略图。核对标题、说明和署名后确认发布。
- **个人精选**　选择「个人精选」分类，可创建「旅行」「生活」或按地点命名的相册。首页优先显示最近加入的三张精选，其次是个人摄影和画作，始终排除标有示例的图片。
- **整理相册**　勾选作品后使用「移至相册」，可以批量换分类，也可把同一相册全部移至新名称。空相册自动隐藏，单张作品的分享地址保持不变。
- **发布随笔**　点「随笔 → 添加随笔」，可直接写，也能批量导入 UTF-8 的 Markdown 或 TXT 文件。填写标题、日期和摘要，检查正文后发布。正文用空行分段，支持标题、加粗、行内代码、HTTP 和 HTTPS 链接。
- **批量删除**　筛选分类、相册或标题，勾选单项或全选当前结果，预览将移除的标题并再次确认。每批上限为新增 30 项、移动或删除 500 项。新增文件处理后合计最多 32 MiB，单篇随笔最多 512 KiB。
- **遇到版本冲突**　点管理页里的「重新载入」，已打开的新增草稿会保留。检查后再次发布。直接刷新浏览器或关闭标签页会清空草稿。

发布会将内容写入公开 GitHub 仓库，个人精选也可以被所有人浏览。发布前请检查隐私和图片授权。删除只移除当前版本中的文件，历史提交仍可能保留旧内容。管理页每次读取线上最新版本，本地仓库需另行同步。

## 维护项目和课程

编辑 [docs/content.js](docs/content.js)。`projects` 的前三项出现在首页，`source` 是仓库链接，`url` 是可选的站点或资料入口，`action` 为链接文字。项目页单独突出 `id` 为 `ics` 的 PA。

`courses` 目前只展示[图论实验室](https://teng78.github.io/graph-lab/)。课程网站独立部署，点课程页的插图或「进入图论实验室」即可在新标签页打开。新增课程时填写 `title`、`description`、`topics` 和 `links`，第一条链接使用已上线的公开网址。`name`、`question` 和 `illustration` 可选。仅 `graph-lab` 使用群岛图的路径动画。

影像和随笔的清单为 [docs/library.json](docs/library.json)。正文在 `docs/posts`，用户图片在 `docs/media`。保留已有 ID 即可沿用文章和大图分享链接。页面路由和展示逻辑见 `docs/app.js` 与 `docs/sections.js`。管理界面位于 `docs/manage`，本机入口为 `manage.mjs`。

## 本机预览和测试

修改代码前先用 `git status` 确认工作区，再执行 `git pull --ff-only` 同步管理页提交的内容。以下命令在仓库根目录运行。

```sh
python -m http.server 55125 --bind 127.0.0.1 --directory docs
```

打开[本机预览](http://127.0.0.1:55125/)。在另一个终端可运行以下测试。浏览器测试需要本机安装 Chrome，发布测试使用模拟仓库。

```sh
npm ci
npm test
npm run test:browser
```

公开网站本身无需构建。检查差异、提交并推送到 `main` 即可触发发布。网页内的本地字体已提供，缺字会回退到系统中文字体。可选工具 `tools/fonts.py` 配合 FontTools、Brotli 及自行下载到 `local/fonts` 的 Noto Sans SC 和 Noto Serif SC 可变字体（分别命名为 `sans.ttf` 和 `noto.ttf`）重新制作子集。

## 作品与素材

- [PA-ICS2026](https://github.com/teng78/PA-ICS2026)、[oop-graph-algorithms](https://github.com/teng78/oop-graph-algorithms)、[SubmitReady](https://github.com/teng78/SubmitReady) 为展出的项目。[PA 复盘](https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md)可从 GitHub 项目页进入。
- [《语言的诅咒》](https://teng78.github.io/#post/language-curse) 是 L 的第一篇随笔。[绿调厚涂装饰油画 · 九景](https://teng78.github.io/#paintings) 为 L 提供的 AI 油画作品。个人头像由站主提供。
- 摄影示例来自 [Cesar Andriola](https://unsplash.com/photos/XZ1LKbyRtRI)、[Sora Sagano](https://unsplash.com/photos/8gPd0AWSjtA) 和 [MAK](https://unsplash.com/photos/05YHB0Kj3iA)，遵循 [Unsplash License](https://unsplash.com/license)。
- 海景、标题笔迹、海鸥、图算法与工具插画、图论课程插画、两幅油画示例使用 OpenAI 图像生成制作。芯片与邮票是站点 SVG 插画。
- Noto Sans SC 与 Noto Serif SC 的许可见 [OFL-sans.txt](docs/assets/OFL-sans.txt) 和 [OFL.txt](docs/assets/OFL.txt)。
