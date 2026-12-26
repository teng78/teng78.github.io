[![L 的个人作品集与博客 · 海岸、帆船和灯塔，点击访问网站](.github/overview.jpg)](https://teng78.github.io/)

**[L 的个人作品集与博客](https://teng78.github.io/)** 里有一册可以动手玩的[课程手册](https://teng78.github.io/#courses)。按下回车键看 `hello` 如何运行，或在八座小岛之间找一条去灯塔的最短路。

[编程项目](https://teng78.github.io/#works) · [摄影](https://teng78.github.io/#gallery) · [油画展墙](https://teng78.github.io/#paintings) · [个人精选](https://teng78.github.io/#personal) · [随笔](https://teng78.github.io/#posts) · [关于我](https://teng78.github.io/#about)

网站用原生 HTML、CSS 和 JavaScript 编写。GitHub Pages 直接发布 `main` 分支的 [docs](docs/) 目录，部署进度见 [Actions](https://github.com/teng78/teng78.github.io/actions)。

[本机预览](#本机预览和测试) · [网站管理](#站主怎样管理网站) · [维护项目和课程](#维护项目和课程) · [动效实现](#动效与交互)

## 站主怎样管理网站

双击 `Manage.cmd` 打开个人精选，分类下拉菜单可切换到摄影和油画。点「上传图片」或拖入文件，检查后确认发布。点照片右上角的「删除」可单独移除一张。管理器在后台同步网站，不需要到仓库手工改文件。结束时点「退出」或关闭命令窗口。

在新电脑上需先安装 Node.js 22 或更新版及 GitHub CLI，并通过 `gh auth login` 登录站主账号。其他平台可运行 `node manage.mjs`。日常管理无需安装 npm 依赖。

在[摄影管理](https://teng78.github.io/manage/#gallery)、油画管理或个人精选管理中点「打开本机相册」，可直接用系统文件窗口选图，无需关联电脑。选图后会在当前标签页预览，刷新即清空。在同一页完成「站主在线登录」，所选图片会自动进入对应分类的草稿，确认发布后才会上传。若要免填令牌，请先打开本机管理器，在那里选图。

Windows 可选用 `Connect.cmd`，确认后仅为当前用户注册 `teng78-blog` 链接。此后点博客页脚的「内容管理 → 打开本机管理器」就可以打开本机管理器，浏览器可能提示确认打开应用。在管理器里为照片选择城市。链接只能选择栏目与城市，不能直接执行发布或删除。此方式启动的管理器在闲置 45 分钟后退出。取消关联时在项目根目录运行 `powershell.exe -NoProfile -File .\tools\owner-link.ps1 -Remove`。

也可使用[在线管理](https://teng78.github.io/manage/)，仅给 `teng78.github.io` 这个仓库创建短期 GitHub 细粒度令牌，授予 Contents 读写权限。令牌只用于本页会话并直接发给 GitHub。请勿保存到源码、截图或聊天里。访客无需登录即可正常浏览。

- **个人文字**　登录后点「个人文字」，可以填补充介绍、在研究、刚完成、在读、四个项目的心得及已有相册的说明。空白项自动隐藏。点「核对改动」后确认发布。清空一项可从网页撤下，公开仓库历史仍可能保留。文字保存在 `docs/library.json` 的 `writing` 中，无需重传照片。整册改名时说明会随新名称移动，合并到已有相册时保留目标相册的说明。
- **上传照片或画作**　在「影像」中选分类，点「上传图片」，批量选择 JPG、PNG、WebP 或 AVIF。可选择已有相册或输入新名称。新相册留空时个人精选按城市归档，未填城市归入「日常」，其他影像采用分类名称。浏览器自动生成展示图和缩略图。摄影可以选填这批照片的公开拍摄地点和日期。发布第一组自己的摄影后，摄影页会自动收起示例。
- **个人精选**　选择「个人精选」分类，可创建「旅行」「生活」或按地点命名的相册。首页优先显示最近加入的三张精选，其次是个人摄影和画作，始终排除标有示例的图片。
- **点亮城市**　上传个人精选时可以选「旅行城市」和「拍摄日期」。每一批共用一个地点和日期。找不到的城市可手动放置图钉，留空则只收进相册。城市、地图位置和填写的日期会公开。选中旧照片，点「城市与日期」可批量补充、微调或移除。
- **整理相册**　勾选作品后使用「移至相册」，可以批量换分类，也可把同一相册全部移至新名称。空相册自动隐藏，单张作品的分享地址保持不变。跨分类移动时会清除原有地点和拍摄日期。
- **发布随笔**　点「随笔 → 添加随笔」，可直接写，也能批量导入 UTF-8 的 Markdown 或 TXT 文件。填写标题、日期和摘要，检查正文后发布。「写建站故事」提供空白草稿，输入框里的提示不会发布。正文用空行分段，支持标题、加粗、行内代码、HTTP 和 HTTPS 链接。
- **批量删除**　筛选分类、相册或标题，勾选单项或全选当前结果，预览将移除的标题并再次确认。每批上限为新增 30 项、移动或删除 500 项。新增文件处理后合计最多 32 MiB，单篇随笔最多 512 KiB。
- **遇到版本冲突**　点管理页里的「重新载入」，已打开的新增草稿会保留。检查后再次发布。直接刷新浏览器或关闭标签页会清空草稿。

发布会将内容写入公开 GitHub 仓库，个人精选也可以被所有人浏览。发布前请检查隐私和图片授权。删除只移除当前版本中的文件，历史提交仍可能保留旧内容。管理页每次读取线上最新版本，本地仓库需另行同步。

## 维护项目和课程

首页的七节点插画支持点选起终点。蓝色路线由 [path-demo.js](docs/path-demo.js) 计算，绿色路线来自原画。直接打开子页时不会下载首页的海岸、海鸥、手写标题和图算法插画。

[GitHub 项目](https://teng78.github.io/#works)按两列展示。第一行是 [Marsh Station](https://teng78.github.io/#work/fpga) 和 [ICS PA 2026](https://teng78.github.io/#work/ics)，第二行是 [Python 图算法库](https://teng78.github.io/#work/graph) 和 [CodeShift](https://teng78.github.io/#work/submitready)。点项目标题进入详情。Marsh Station 的详情页可以调节风向，观察热量怎样在 96 × 48 的网格中传播。网页演示做了简化，实板画面见[演示目录](https://github.com/teng78/marsh-station/blob/main/docs/TOUR.md)。

在 [docs/content.js](docs/content.js) 编辑项目。`projects` 的前三项出现在首页，首页优先显示 `cover` 插画，没有时使用 `model` 模型图。项目页由 [sections.js](docs/sections.js) 将 `fpga` 和 `ics` 排在前面，其余按清单顺序展示。CodeShift 沿用 `submitready` 标识。

- `description` 是详情介绍。`teaser` 和 `summary` 分别是可选的首页、项目页短文，未填时展示详情介绍。`short` 用在窄屏四宫格。
- `source` 是仓库链接，`url` 是可选的站点或资料入口，`action` 为链接文字。
- 管理器里的项目心得优先于 `note`。在 `screenshot` 填站内截图相对地址，留空即隐藏。

在[课程网站](https://teng78.github.io/#courses)点书签，在聚焦的书签上按左右键，或在触屏上横滑，都能翻页。翻回时保留当前实验进度。书签对应[计算机系统](https://teng78.github.io/#courses/ics-lab)和[图论与算法](https://teng78.github.io/#courses/graph-lab)，复制网址即可分享当前课程。点右页插画或主按钮，在新标签页打开课程首页。

- [计算机系统实验室](https://teng78.github.io/ics-lab/)的左页可以按橙色回车键，分四步看 hello 如何运行。右页的「查看 hello 实验」直达[第 9 章 9.5.1 节](https://teng78.github.io/ics-lab/#/unit/u-9-5-1)。
- [图论实验室](https://teng78.github.io/graph-lab/)的左页可以过桥、退回已走过的岛屿，或用「看最短路」核对结果。右页的「看 BFS 动画」直达[广度优先搜索实验](https://teng78.github.io/graph-lab/#/sec-2-3#lab-2-3-bfs)。

按展示顺序向 `courses` 添加课程。填写 `id`、`title`、`description`、`topics` 和 `links`。第一条链接填写已上线的课程首页，其余链接可指向具体章节。`tab` 是书签短名，`name` 是英文名，`illustration` 和 `alt` 是右页插画与替代文字。左页用 `question` 提问，没有专属实验时显示 `notation` 或英文名。

翻页和两项实验见 [docs/courses.js](docs/courses.js)，布局见 [docs/courses.css](docs/courses.css)。电路板、键帽和群岛由本站的三维场景离线渲染为透明 WebP。网页只在操作时移动书页、键帽或绘制路径。岛屿的坐标和桥分别在 `bridgeLab` 的 `points` 和 `edges` 里，寻路和手动过桥共用这份数据。

影像和随笔的清单为 [docs/library.json](docs/library.json)。正文在 `docs/posts`，用户图片在 `docs/media`。保留已有 ID 即可沿用文章和大图分享链接。页面路由和展示逻辑见 `docs/app.js` 与 `docs/sections.js`。管理界面位于 `docs/manage`，本机入口为 `manage.mjs`。

没有标注城市时，个人精选展示生活相册，如果没有相册则推荐画作。首个城市点亮后才显示城市、时间轴与搜索。个人精选由 `docs/travel.js` 渲染地图、时间轴和城市。照片的 `pin` 保存城市名与示意图内的横纵百分比，`taken` 保存可选的 YYYY-MM-DD 日期。地图按每座城市最近一张照片的日期排序连线，无日期的按相册清单顺序排在后面。城市封面取同一组的首张，时间轴按年分组。未标城市的生活照可在下方「个人相册」中查看。

随笔由 `docs/notebook.js` 和 `docs/book-pages.js` 排版。进入随笔时自动打开封面到目录，文章和目录都按屏幕大小分页。可用左右方向键、翻页按钮或左右滑动阅读，用「目录」或 Esc 返回选篇。文章直链可跳过开书动画。在「阅读设置」调整字号或启用连续滚动。阅读位置保存在当前设备的浏览器中，重开文章后按原文位置恢复。目录可以选择「从头读」。浏览器禁用本地存储时仍可阅读。

发布时继续按原有方式写 Markdown，无需手动分页。管理器会在同一次提交中生成 `docs/posts/<id>/index.html` 和独立分享封面，浏览器不能生成封面时沿用全站分享图。点击文章的「复制链接」即可分享，例如[《语言的诅咒》](https://teng78.github.io/posts/language-curse/)。原有 `#post/<id>` 地址继续有效。手动编辑原文时可运行 `node tools/generate-posts.mjs` 重建已标记的分享页，日常发布不需要此步骤。

## 动效与交互

- 栏目切换时，`docs/motion.js` 把目标栏目写入 `data-destination`，`docs/style.css` 只对旧页快照做动画。首页潮浪、项目开屏、课程侧翻、摄影过片、油画聚光、个人精选横移、随笔沿书脊展开、关于淡入夜色。中途可继续点击，连续选择时优先显示最后一项。没有 View Transitions 的浏览器使用各栏目的短入场动画。系统开启「减少动态效果」后直接切换。
- 项目页的四个模型可以左右拖动，也可以聚焦后用方向键旋转、Home 复位。点击、回车或空格可以开关开发板指示灯、切换电脑屏幕、高亮图中的路径、按下或松开 Shift。首屏使用同机位的静态渲染图，鼠标停留或开始旋转时才启动 WebGL。四个模型共用一个独立线程，每次只请求一帧，转动停止后不再绘制。离开时空闲线程最多保留 15 秒。不支持 WebGL 时仍可点击切换画面。
- 点左上角的 L 可重播海岸开场。从首页精选打开大图，关闭后回到原来的缩略图。摄影底片和大图等下一张解码完成再交接，后到的旧请求不会覆盖最新的选择。
- 油画展墙的五张小纹理共约 28 KiB，由 [原展墙样式](https://github.com/teng78/teng78.github.io/blob/4e1d038/docs/exhibitions.css) 和 [黄铜画灯](docs/assets/picture-light.svg) 在浏览器中预先渲染。墙面、木线、灯具和灯光与作品分开，新增画作时无需处理纹理。
- 课程书本的阴影、页边和书脊由 [原书页样式](https://github.com/teng78/teng78.github.io/blob/4e1d038/docs/sections.css) 渲染成三张 PNG。边角保持原尺寸，中间部分随课程简介的长度伸缩。
- 随笔可点封面直接进入目录。连续翻页和长文使用轻量过渡，页码下的细线显示阅读进度。个人精选可在侧栏用方向键选择视图，按回车打开。
- 关于页的星空由 `docs/night-layers.js` 在后台分层绘制，`docs/night-sky.js` 负责合成和播放。画布离开视口时暂停播放，离开栏目后保留图层 12 秒供回访复用。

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

浏览器测试包含首页选点、项目独立页面、阅读进度、字号与模式、常规动效、快速切换、减少动态和本机模拟管理器。单独验证动效可运行 `node tests/motion.cjs`。该测试会检查转场中途能否点击下一个栏目、慢清单加载、关闭大图后的滚动位置及快速翻页后的状态，不按机器帧率设通过门槛。

公开网站本身无需构建。修改脚本或样式后运行 `npm run refresh` 更新资源链接，避免浏览器混用新旧文件。检查差异、提交并推送到 `main` 即可触发发布。网页内的本地字体已提供，缺字会回退到系统中文字体。可选工具 `tools/fonts.py` 配合 FontTools、Brotli 及自行下载到 `local/fonts` 的 Noto Sans SC 和 Noto Serif SC 可变字体（分别命名为 `sans.ttf` 和 `noto.ttf`）重新制作子集。

## 作品与素材

- [Marsh Station](https://github.com/teng78/marsh-station)、[PA-ICS2026](https://github.com/teng78/PA-ICS2026)、[oop-graph-algorithms](https://github.com/teng78/oop-graph-algorithms)、[CodeShift](https://github.com/teng78/SubmitReady) 为展出的项目。[PA 复盘](https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md)可从 GitHub 项目页进入。
- 开发板、复古电脑、七节点图和键帽由 [workstation.js](docs/workstation.js) 与 [miniatures.js](docs/miniatures.js) 建模渲染。启动本地预览后运行 `node tools/render-projects.cjs`，在 `local/repo-qa/renders` 检查两种状态的 WebP，再把需要更新的文件复制到 `docs/assets`。电脑屏幕里的 `cape-pixels.png` 是为本站绘制的 192 × 144 像素画，取景呼应首页灯塔。调整电脑机位时要同步更新终端的裁切位置与 `.monitor .alternate`。
- [《语言的诅咒》](https://teng78.github.io/#post/language-curse) 是 L 的第一篇随笔。[绿调厚涂装饰油画 · 九景](https://teng78.github.io/#paintings) 为 L 提供的 AI 油画作品。个人头像由站主提供。
- 摄影示例来自 [Cesar Andriola](https://unsplash.com/photos/XZ1LKbyRtRI)、[Sora Sagano](https://unsplash.com/photos/8gPd0AWSjtA) 和 [MAK](https://unsplash.com/photos/05YHB0Kj3iA)，遵循 [Unsplash License](https://unsplash.com/license)。
- 海景、首页标题笔迹、海鸥、图算法与工具插画、计算机系统与图论课程插画、胶片相机、摄影页的暗房工作台、金色画框、山湖夜景与灯下笔记本场景使用 OpenAI 图像生成制作。关于页的星轨、灯塔和海面由 `docs/night-sky.js` 在浏览器内绘制。
- 旅行示意图与城市参考点使用 [China-GeoData](https://github.com/Supeset/China-GeoData) 和 [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) 数据。来源和许可说明见 [地图](docs/assets/travel-map.svg) 与 [城市表](docs/assets/cities.js)。坐标用于近似展示照片位置。
- Noto Sans SC 与 Noto Serif SC 的许可见 [OFL-sans.txt](docs/assets/OFL-sans.txt) 和 [OFL.txt](docs/assets/OFL.txt)。
