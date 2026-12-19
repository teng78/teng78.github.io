// 作品按顺序展示。影像和随笔由管理页维护，保存在 library.json。
const site = {
  "name": "L",
  "github": "https://github.com/teng78",
  "projects": [
    {
      "id": "graph",
      "screenshot": "",
      "note": "",
      "title": "Python 图算法库",
      "type": "课程项目",
      "cover": "assets/network.webp",
      "model": "assets/nodes.webp",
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
      "type": "开发工具",
      "model": "assets/keycaps.webp",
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
      "type": "课程项目",
      "model": "assets/workstation.webp",
      "intro": "从一条指令到分时多任务",
      "teaser": "一个程序被打断后，怎么从原来的地方继续运行？在 NEMU 上实现系统调用、分页和进程调度，让多个程序轮流运行。",
      "description": "从执行第一条 RISC-V 指令开始，我在 NEMU 上一步步实现了系统调用、分页和进程调度，让多个程序轮流运行。",
      "source": "https://github.com/teng78/PA-ICS2026",
      "review": "https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md"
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
      "description":"我把《计算机系统：基于 x86+Linux 平台》前九章的非星标内容整理成了 125 个复习单元。沿着 hello 的运行时间线，看看每一步 CPU 在执行谁的指令。",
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
      "description":"这是我为《图论与算法》做的复习网站。跟着动画一步步找出最短路径，再对照 Python 代码，看看算法如何选择下一条边。",
      "topics":["定理与证明","算法动画","复习卡与错题本","往年试卷精讲"],
      "links":[
        {"title":"进入图论实验室","url":"https://teng78.github.io/graph-lab/"},
        {"title":"看 BFS 动画","url":"https://teng78.github.io/graph-lab/#/sec-2-3#lab-2-3-bfs"}
      ]
    }
  ]
};
