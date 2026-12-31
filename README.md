# [L 的个人作品集与博客](https://teng78.github.io/)

我把计算机课上遇到的问题做成了能动手试的[课程手册](https://teng78.github.io/#courses)。复习时可以在群岛间找最短路，也可以按下回车，看 `hello` 怎样从一行命令变成屏幕上的文字。

[项目](https://teng78.github.io/#works) · [课程网站](https://teng78.github.io/#courses) · [摄影](https://teng78.github.io/#album) · [相册](https://teng78.github.io/#albums) · [手记](https://teng78.github.io/#posts) · [关于](https://teng78.github.io/#about)

## 到灯塔最少过几座桥？

[![图论课程手册截图。左页用红线标出从 S 经 B、C、E、F 到灯塔 T 的路线，右页可打开广度优先搜索动画。](.github/islands.jpg)](https://teng78.github.io/#courses/graph-lab)

1. 打开[群岛地图](https://teng78.github.io/#courses/graph-lab)，从 S 出发，依次点 **B → C → E → F → T**，就能走出图中的路线。
2. 点「重走」，这次先到 **A**。每座桥都只算一步，试试能不能省下两步。
3. 点「看最短路」核对答案。想知道为什么没法再少一步，可以跟着[广度优先搜索动画](https://teng78.github.io/graph-lab/#/sec-2-3#lab-2-3-bfs)看搜索怎样一层层展开。

翻到[计算机系统](https://teng78.github.io/#courses/ics-lab)，连按四次橙色回车键就能跑完 `hello`。翻到[数字逻辑](https://teng78.github.io/#courses/logic-lab)，初始输入是 A = 1、B = 0，点一下 B，看数码管怎样从 `01` 变成 `10`。

## 作品、影像与手记

[![深色模式下的项目页。开发板、复古电脑、七节点图、键帽和哑铃分别对应 Marsh Station、ICS PA 2026、Python 图算法库、CodeShift 和练笺 RepNote。](.github/projects.jpg)](https://teng78.github.io/#works)

- [给火焰换个风向](https://teng78.github.io/#work/fpga)　点「向右吹」，看热量怎样向右上方传播。网页展示的是简化模型，[实板演示](https://github.com/teng78/marsh-station/blob/main/docs/TOUR.md)里可以看开发板的实际输出。
- [在练笺里试算训练量](https://teng78.github.io/#work/repnote)　点「休息日」，看看卧推和飞鸟的记录还在不在，再点一次恢复计重。这个示例不会改动训练簿。
- [翻看天坛相册](https://teng78.github.io/#album/天坛)　打开《檐下的祈年殿》，放大看飞檐和蓝瓦之间的金顶。
- [读《语言的诅咒》](https://teng78.github.io/posts/language-curse/)　从布拉格一家旧酒馆里的翻译家读起。下次在同一浏览器打开，可以接着上次的位置读。

## 网站源码与维护

网站用原生 HTML、CSS 和 JavaScript 编写。GitHub Pages 直接发布 `main` 分支的 [docs](docs/) 目录，部署进度见 [Actions](https://github.com/teng78/teng78.github.io/actions)。

[本机预览与测试](#本机预览和测试) · [网站管理](#站主怎样管理网站) · [维护项目和课程](#维护项目和课程) · [动效实现](#动效与交互) · [作品与素材](#作品与素材)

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

浏览器测试包含首页流光与导航、精选作品选点、项目独立页面、相册筛选与两种排版、大图浏览、阅读进度、字号与字体、常规动效、快速切换、减少动态和本机模拟管理器。单独验证动效可运行 `node tests/motion.cjs`。该测试会检查转场中途能否点击下一个栏目、慢清单加载、关闭大图后的滚动位置及快速翻页后的状态，不按机器帧率设通过门槛。

公开网站本身无需构建。修改脚本或样式后运行 `npm run refresh` 更新资源链接，避免浏览器混用新旧文件。检查差异后提交更改，合入 `main` 即可触发发布。网页内的本地字体已提供，缺字会回退到系统中文字体。可选工具 `tools/fonts.py` 配合 FontTools、Brotli 及自行下载到 `local/fonts` 的 Noto Sans SC 和 Noto Serif SC 可变字体（分别命名为 `sans.ttf` 和 `noto.ttf`）重新制作子集。

## 站主怎样管理网站

在手机或电脑上打开[相册管理](https://teng78.github.io/manage/#album)，输入相册密码，点「进入相册」。可以上传、编辑、移动和删除照片，无需另填 GitHub 令牌。浏览公开相册无需登录。

点「上传照片」或拖入文件，核对预览和拍摄信息后确认发布。也可以先点「打开本机相册」选图，登录后会自动进入草稿。确认发布前，照片只在本机预览。

密码登录只管理照片。登录有效期为一小时，过期后在原页面重新登录可保留上传草稿。使用完毕点「退出」。刷新或关闭页面会清空草稿和当前页面的登录状态。验证和发布由[独立的相册服务](album-service/)处理。

需要管理手记、个人文字或使用本机工具时，双击 `Manage.cmd`。结束时点「退出」或关闭命令窗口。

在新电脑上需先安装 Node.js 22 或更新版及 GitHub CLI，并通过 `gh auth login` 登录站主账号。其他平台可运行 `node manage.mjs`。日常管理无需安装 npm 依赖。

Windows 可选用 `Connect.cmd`，确认后仅为当前用户注册 `teng78-blog` 链接。此后点「打开本机管理器」，浏览器可能提示确认打开应用。链接可指定要打开的栏目和预填地点，不会直接发布或删除内容。此方式启动的管理器在闲置 45 分钟后退出。取消关联时在项目根目录运行 `powershell.exe -NoProfile -File .\tools\owner-link.ps1 -Remove`。

手记和个人文字也可以通过[站主在线登录](https://teng78.github.io/manage/#posts)管理。只为 `teng78.github.io` 仓库创建短期 GitHub 细粒度令牌，授予 Contents 读写权限。令牌只用于本页会话并直接发给 GitHub。请勿把密码或令牌保存到源码、截图或聊天里。

- **个人文字**　登录后点「个人文字」，可以填补充介绍、在研究、刚完成、在读、各项目的心得及已有相册的说明。空白项自动隐藏。点「核对改动」后确认发布。清空一项可从网页撤下，公开仓库历史仍可能保留。文字保存在 `docs/library.json` 的 `writing` 中，无需重传照片。整册改名时说明会随新名称移动，合并到已有相册时保留目标相册的说明。
- **上传照片**　可批量选择 JPG、PNG、WebP 或 AVIF，选择已有相册或输入新名称。留空时归入「日常」。浏览器会生成展示图和缩略图。没有照片时，相册显示「暂无照片」。
- **核对拍摄信息**　管理器会尝试从 JPG、PNG 和 WebP 文件开头的 1 MiB 中读取 EXIF 拍摄日期和相机型号。可逐张补填、修改或清空，也可用「批量填写拍摄信息」统一设置。照片会重新编码，地点只来自手动填写的内容。
- **整理相册**　可按相册筛选，或搜索标题、日期、相机和地点。勾选照片后点「编辑信息」可批量调整日期、相机、地点和署名。单选时还可修改标题和图片说明。用「移至相册」将照片移到另一相册，或将整册移至新名称。空相册自动隐藏，单张照片的分享地址保持不变。
- **发布手记**　在管理器点「随笔 → 添加随笔」，可直接写，也能批量导入 UTF-8 的 Markdown 或 TXT 文件。填写标题、日期和摘要，检查正文后发布。「写建站故事」提供空白草稿，输入框里的提示不会发布。正文用空行分段，支持标题、加粗、行内代码、HTTP 和 HTTPS 链接。
- **批量删除**　筛选相册或搜索标题，勾选单项或全选当前结果，预览将移除的标题并再次确认。每批上限为新增 30 项、移动或删除 500 项。新增文件处理后合计最多 32 MiB，单篇随笔最多 512 KiB。
- **遇到版本冲突**　点管理页里的「重新载入」，已打开的新增草稿会保留。检查后再次发布。直接刷新浏览器或关闭标签页会清空草稿。

发布会将内容写入公开 GitHub 仓库，照片及填写的拍摄信息对所有人可见。发布前请检查隐私和图片授权。删除只移除当前版本中的文件，历史提交仍可能保留旧内容。管理页每次读取线上最新版本，本地仓库需另行同步。

## 维护项目和课程

首页排版参考 [Innei](https://innei.in/)。在 [docs/index.html](docs/index.html) 修改自我介绍和引语，[docs/content.js](docs/content.js) 的 `since` 用于计算建站天数，`socials` 可填入各平台的 HTTPS 个人主页地址。留空时只显示图标。首页使用本地 [Manrope](docs/assets/OFL-manrope.txt) 和 [Fira Code](docs/assets/OFL-fira-code.txt) 字体。

首页保留一屏个人介绍，与其他页面共用顶部导航。点击右上角的月亮或太阳切换浅色和深色模式，选择会保存在当前浏览器。篇数与字数来自 [docs/library.json](docs/library.json)，管理页增删随笔时会同步更新 [RSS](docs/feed.xml)。

[精选作品](https://teng78.github.io/#featured-works)保留原网址，可直接访问。页面展示最近加入的三张照片，七节点插画支持点选起终点。蓝色路线由 [path-demo.js](docs/path-demo.js) 计算，绿色路线来自原画。仅打开精选作品时加载演示。

[GitHub 项目](https://teng78.github.io/#works)按两列向下排列。第一行是 [Marsh Station](https://teng78.github.io/#work/fpga) 和 [ICS PA 2026](https://teng78.github.io/#work/ics)，第二行是 [Python 图算法库](https://teng78.github.io/#work/graph) 和 [CodeShift](https://teng78.github.io/#work/submitready)，第三行从[练笺 RepNote](https://teng78.github.io/#work/repnote) 开始。点项目标题进入详情，返回时会回到原来的滚动位置。

- Marsh Station 的详情页可以调节风向，观察热量怎样在 96 × 48 的网格中传播。网页演示做了简化，实板画面见[演示目录](https://github.com/teng78/marsh-station/blob/main/docs/TOUR.md)。
- 练笺的详情页用卧推和飞鸟演示当天的总重量。点击「休息日」可暂停和恢复计重。示例只在博客页面里运行，不会读写训练簿。点「打开练笺」进入[训练日历](https://lianjian-repnote.netlify.app/)。

在 [docs/content.js](docs/content.js) 编辑项目。`projects` 的前三项出现在精选作品页，优先显示 `cover` 插画，没有时使用 `model` 模型图。项目页由 [sections.js](docs/sections.js) 将 `fpga` 和 `ics` 排在前面，其余按清单顺序展示。CodeShift 沿用 `submitready` 标识。

- `description` 是详情介绍。`teaser` 和 `summary` 分别是可选的精选作品页、项目页短文，未填时展示详情介绍。`short` 用在窄屏项目列表。向 `projects` 末尾追加项目会自动接着排，若要在管理器里编辑项目心得，也请在 [writingFields](docs/manage/store.js) 加入对应的 ID 和标题。
- `source` 是仓库链接，`url` 是可选的站点或资料入口，`action` 为链接文字。
- 管理器里的项目心得优先于 `note`。在 `screenshot` 填站内截图相对地址，留空即隐藏。

在[课程网站](https://teng78.github.io/#courses)点书签，在聚焦的书签上按左右键，或在触屏上横滑，都能翻页。翻回时保留当前实验进度。点右页插画或主按钮，在新标签页打开课程首页。复制当前网址即可分享对应书页。

- [计算机系统实验室](https://teng78.github.io/#courses/ics-lab)的左页可以按橙色回车键，分四步看 hello 如何运行。右页的「查看 hello 实验」直达[第 9 章 9.5.1 节](https://teng78.github.io/ics-lab/#/unit/u-9-5-1)。
- [图论实验室](https://teng78.github.io/#courses/graph-lab)的左页可以过桥、退回已走过的岛屿，或用「看最短路」核对结果。右页的「看 BFS 动画」直达[广度优先搜索实验](https://teng78.github.io/graph-lab/#/sec-2-3#lab-2-3-bfs)。
- [数字逻辑与计算机组成](https://teng78.github.io/#courses/logic-lab)的左页是一台半加器。点 A、B 键切换输入，数码管左边显示进位，右边显示和位。右页可进入 [Logic Lab](https://teng78.github.io/logic-lab/)，也可直接试[第 3.2 节的全加器实验](https://teng78.github.io/logic-lab/#/lesson/3.2/lab-3.2)。

按展示顺序向 `courses` 添加课程。填写 `id`、`title`、`description`、`topics` 和 `links`。第一条链接填写已上线的课程首页，其余链接可指向具体章节。`tab` 是书签短名，`name` 是英文名，`illustration` 和 `alt` 是右页插画与替代文字。左页用 `question` 提问，没有专属实验时显示 `notation` 或英文名。

翻页和三项实验见 [docs/courses.js](docs/courses.js)，布局见 [docs/courses.css](docs/courses.css)。电路板、键帽和群岛由本站的三维场景离线渲染为透明 WebP。`adderLab` 用异或计算和位，用与运算计算进位。岛屿的坐标和桥分别在 `bridgeLab` 的 `points` 和 `edges` 里，寻路和手动过桥共用这份数据。

相册和随笔的清单为 [docs/library.json](docs/library.json)。正文在 `docs/posts`，用户图片在 `docs/media`。保留已有 ID 即可沿用文章和大图分享链接。页面路由和展示逻辑见 `docs/app.js` 与 `docs/sections.js`。管理界面位于 `docs/manage`，本机入口为 `manage.mjs`。

摄影页的筛选和布局见 [docs/album.js](docs/album.js) 与 [docs/album.css](docs/album.css)。`#album` 展示全部照片，点右上角「相册」进入 `#albums`，每本相册取最近加入的三张照片做封面。`#album/<相册名>` 打开指定相册，`#photo/<id>` 打开单张大图。可按拍摄年份和相机筛选，按日期排序，切换等高排版和瀑布流。未填写拍摄日期的照片排在有日期的照片之后。

大图先显示预览，高清图加载后可点按照片或放大镜放大，拖动查看细节。支持双指缩放、滚轮及加减键，按 0 还原。正常大小时可用方向键或左右滑动切换，按 Esc 退出放大或返回筛选结果。

[手记](https://teng78.github.io/#posts)按日期倒序排列，最新一篇展示封面和正文试读。从第二篇开始，较早的文章按年归档。第一篇《语言的诅咒》使用原有的 [分享封面](docs/posts/language-curse/cover.jpg)。封面中已有篇名与日期，图片缺失时会自动换成文字标题。列表和正文由 [notes.js](docs/notes.js) 与 [notes.css](docs/notes.css) 渲染。

正文连续滚动。点击阅读百分比回到开头，点击字体名称调整字号或切换宋体和黑体。点「全部手记」或按 Esc 返回列表。浏览器在本机保存阅读位置，同一篇文章再次打开时可以续读，列表也可以选择「从头读」。[reading.js](docs/reading.js) 兼容旧版阅读记录，浏览器禁用本地存储时仍可阅读。

发布时继续按原有方式写 Markdown，无需手动分页。管理器会在同一次提交中生成 `docs/posts/<id>/index.html` 和独立分享封面，浏览器不能生成封面时沿用全站分享图。点击文章的「复制链接」即可分享，例如[《语言的诅咒》](https://teng78.github.io/posts/language-curse/)。原有 `#post/<id>` 地址继续有效。手动编辑原文时可运行 `node tools/generate-posts.mjs` 重建已标记的分享页，日常发布不需要此步骤。

## 动效与交互

- 栏目切换时，`docs/motion.js` 把目标栏目写入 `data-destination`，`docs/style.css` 只对旧页快照做动画。首页潮浪、项目开屏、课程侧翻、相册淡入、手记上移淡入、关于淡入夜色。中途可继续点击，连续选择时优先显示最后一项。没有 View Transitions 的浏览器使用各栏目的短入场动画。系统开启「减少动态效果」后直接切换。
- 项目页的模型可以左右拖动，也可以聚焦后用方向键旋转、Home 复位。点击、回车或空格可以开关开发板指示灯、切换电脑屏幕、高亮图中的路径、按下或松开 Shift，或给哑铃装卸配重片。首屏使用同机位的静态渲染图，鼠标停留或开始旋转时才启动 WebGL。所有模型共用一个独立线程，每次只请求一帧，转动停止后不再绘制。离开时空闲线程最多保留 15 秒。不支持 WebGL 时仍可点击切换画面。
- 点左上角的头像可返回首页并重播 AI Agents 流光。从精选作品页打开照片，关闭后回到原来的缩略图。查看大图时，新照片解码完成后才替换上一张。
- 课程书本的阴影、页边和书脊由 [原书页样式](https://github.com/teng78/teng78.github.io/blob/4e1d038/docs/sections.css) 渲染成三张 PNG。边角保持原尺寸，中间部分随课程简介的长度伸缩。
- 手记可点封面或「阅读全文」打开。宽屏下侧栏显示相邻手记和阅读工具，小屏下工具移至底部。
- 关于页的星空由 `docs/night-layers.js` 在后台分层绘制，`docs/night-sky.js` 负责合成和播放。画布离开视口时暂停播放，离开栏目后保留图层 12 秒供回访复用。

## 作品与素材

- [Marsh Station](https://github.com/teng78/marsh-station)、[PA-ICS2026](https://github.com/teng78/PA-ICS2026)、[oop-graph-algorithms](https://github.com/teng78/oop-graph-algorithms)、[CodeShift](https://github.com/teng78/SubmitReady)、[练笺 RepNote](https://github.com/teng78/lianjian) 为展出的项目。读 [PA 复盘](https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md)时，可以对照[南京大学 ICS PA 2026 原教材](https://nju-projectn.github.io/ics-pa-gitbook/ics2026/)查看各阶段的实验要求。
- 开发板、复古电脑、七节点图、键帽和哑铃由 [workstation.js](docs/workstation.js) 与 [miniatures.js](docs/miniatures.js) 建模渲染。启动本地预览后运行 `node tools/render-projects.cjs`，在 `local/repo-qa/renders` 检查两种状态的 WebP，再把需要更新的文件复制到 `docs/assets`。电脑屏幕里的 `cape-pixels.png` 是为本站绘制的 192 × 144 像素画，取景呼应首页灯塔。调整电脑机位时要同步更新终端的裁切位置与 `.monitor .alternate`。
- [《语言的诅咒》](https://teng78.github.io/#post/language-curse) 是 L 的第一篇随笔。个人头像由站主提供。
- [旧版首页海景](.github/overview.jpg)、标题笔迹、海鸥、图算法与工具插画、三门课程的海岸水彩插画、查理大桥插图使用 OpenAI 图像生成制作。关于页的星轨、灯塔和海面由 `docs/night-sky.js` 在浏览器内绘制。
- Noto Sans SC 与 Noto Serif SC 的许可见 [OFL-sans.txt](docs/assets/OFL-sans.txt) 和 [OFL.txt](docs/assets/OFL.txt)。
