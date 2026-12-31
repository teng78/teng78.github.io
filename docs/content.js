// 作品按顺序展示。影像和随笔由管理页维护，保存在 library.json。
const site = {
  "name": "L",
  "github": "https://github.com/teng78",
  "since": "2026-12-14",
  "socials": { "x": "", "music": "", "bilibili": "", "telegram": "" },
  "projects": [
    {
      "id": "graph",
      "screenshot": "",
      "note": "",
      "title": "Python 图算法库",
      "short": "最短路、最大流与匹配",
      "type": "课程项目",
      "cover": "assets/network.webp",
      "model": "assets/nodes.webp?v=8b3eaaeb16",
      "intro": "用 Python 读《图论与算法》",
      "teaser": "从左岸到灯塔，最少要过几座桥？先在群岛上试一试，再看用 Python 实现的最短路、最大流和匹配算法。",
      "description": "把《图论与算法》前十章的算法整理成 Python 库。输入一张图，就能求最短路径、最大流或最大匹配。",
      "tags": [
        "Python",
        "图论",
        "面向对象"
      ],
      "source": "https://github.com/teng78/oop-graph-algorithms",
      "url": "https://github.com/teng78/oop-graph-algorithms/blob/main/docs/algorithms.md",
      "action": "算法索引"
    },
    {
      "id": "submitready",
      "screenshot": "",
      "note": "",
      "title": "CodeShift",
      "short": "代码与实验报告改写",
      "type": "开发工具",
      "model": "assets/keycaps.webp?v=94f8fc0565",
      "intro": "代码与实验报告改写",
      "description": "批量整理代码结构、注释和排版。精简 XeLaTeX 或文字版 PDF 实验报告时，可以逐处对照原文，选择保留哪些改动。",
      "url": "https://submitready.onrender.com/",
      "action": "在线试用",
      "source": "https://github.com/teng78/SubmitReady"
    },
    {
      "id": "ics",
      "screenshot": "",
      "note": "",
      "title": "ICS PA 2026",
      "short": "RISC-V 分时多任务",
      "type": "课程项目",
      "model": "assets/workstation.webp?v=51dbc331c8",
      "intro": "从一条指令到分时多任务",
      "teaser": "一个程序被打断后，怎么从原来的地方继续运行？在 NEMU 上实现系统调用、分页和进程调度，让多个程序轮流运行。",
      "description": "从执行第一条 RISC-V 指令开始，我在 NEMU 上一步步实现了系统调用、分页和进程调度，让多个程序轮流运行。",
      "source": "https://github.com/teng78/PA-ICS2026",
      "review": "https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md",
      "url": "https://nju-projectn.github.io/ics-pa-gitbook/ics2026/",
      "action": "原教材"
    },
    {
      "id": "fpga",
      "screenshot": "",
      "note": "",
      "title": "Marsh Station",
      "type": "硬件项目",
      "model": "assets/nexys.webp?v=b441644646",
      "alt": "Nexys A7 开发板模型，中央是 FPGA 芯片，前排有拨码开关和指示灯",
      "short": "FPGA 图形计算机",
      "summary": "我们在 Nexys A7 的 FPGA 上搭了一台 RISC-V 计算机。打开桌面上的射击游戏，倾斜开发板就能瞄准。",
      "description": "我们在 Nexys A7 的 FPGA 上实现了 RV32I 软核，用它驱动 800 × 600 的 VGA 桌面。在终端里可以运行火焰和水波实验，打开 REED RUN，还能倾斜开发板瞄准。",
      "source": "https://github.com/teng78/marsh-station",
      "url": "https://github.com/teng78/marsh-station/blob/main/docs/TOUR.md",
      "action": "实板演示"
    },
    {
      "id": "repnote",
      "screenshot": "",
      "note": "",
      "title": "练笺 RepNote",
      "type": "健身工具",
      "model": "assets/dumbbell.webp?v=4b69d115a7",
      "alt": "练笺的蓝色哑铃，端盖上标着 10 kg",
      "short": "训练日历与重量统计",
      "summary": "用手机记下每组的重量和次数，日历用颜色标出练过的部位。记录能同步到电脑，方便按周、按月对比训练量。",
      "description": "点开日历上的一天，记下动作、重量、组数和每组次数。练笺会算出当天的总重量，用颜色标出练过的部位。手机和电脑配对后，两边都能查看和修改同一份训练记录。",
      "source": "https://github.com/teng78/lianjian",
      "url": "https://lianjian-repnote.netlify.app/",
      "action": "打开练笺"
    }
  ],
  "courses": [
    {
      "id":"ics-lab",
      "tab":"计算机系统",
      "title":"计算机系统实验室",
      "name":"ICS Lab",
      "illustration":"assets/course-computer.webp",
      "alt":"海边的老式电脑亮着命令提示符，旁边是处理器和两本书",
      "notation":"$ ./hello",
      "question":"按下回车后，hello 是怎么出现的？",
      "description":"我把《计算机系统：基于 x86+Linux 平台》全书 12 章整理成了 193 个学习单元。沿着 hello 的运行时间线，看看每一步 CPU 在执行谁的指令。",
      "topics":["考点速览","交互实验","复习卡与错题本","8 套往年卷"],
      "links":[
        {"title":"进入 ICS Lab","url":"https://teng78.github.io/ics-lab/"},
        {"title":"查看 hello 实验","url":"https://teng78.github.io/ics-lab/#/unit/u-9-5-1"}
      ]
    },
    {
      "id":"graph-lab",
      "tab":"图论与算法",
      "title":"图论实验室",
      "name":"GraphLab",
      "illustration":"assets/course-graph.webp",
      "alt":"八个顶点连接群岛，沿上方两个岛屿走三条边就能到达灯塔",
      "notation":"G = (V, E)",
      "question":"从左岸到灯塔，最少要走几条边？",
      "description":"跟着广度优先搜索的动画找出最短路，再对照 Python 代码看每一步。切到抽象代数，还可以交换运算顺序，比较同一个子群的左陪集和右陪集。",
      "topics":["定理与证明","算法动画","复习卡与错题本","往年试卷精讲"],
      "links":[
        {"title":"进入图论实验室","url":"https://teng78.github.io/graph-lab/"},
        {"title":"看 BFS 动画","url":"https://teng78.github.io/graph-lab/#/sec-2-3#lab-2-3-bfs"}
      ]
    },
    {
      "id":"logic-lab",
      "tab":"数字逻辑",
      "title":"数字逻辑与计算机组成",
      "name":"Logic Lab",
      "illustration":"assets/course-logic.webp",
      "alt":"海边的紫色电路板上，两个拨杆开关和芯片连着一盏亮起的灯泡",
      "question":"二进制里，为什么 1 + 1 = 10？",
      "description":"两个半加器和一个或门，怎样接成全加器？试着改变低位进位，再到三维 CPU 里执行一条 add 指令，看看结果写回了哪个寄存器。",
      "topics":["全书 10 章","50 个互动实验","139 幅交互图解","5 套往年卷"],
      "links":[
        {"title":"进入 Logic Lab","url":"https://teng78.github.io/logic-lab/"},
        {"title":"试试全加器","url":"https://teng78.github.io/logic-lab/#/lesson/3.2/lab-3.2"}
      ]
    }
  ]
};
