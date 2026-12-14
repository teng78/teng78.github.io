// 作品按顺序展示。影像和随笔由管理页维护，保存在 library.json。
const site = {
  "name": "L",
  "github": "https://github.com/teng78",
  "projects": [
    {
      "id": "graph",
      "title": "Python 图算法库",
      "type": "课程项目",
      "cover": "assets/network.webp",
      "intro": "用 Python 读《图论与算法》",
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
      "title": "SubmitReady",
      "type": "小工具",
      "cover": "assets/desk.webp",
      "intro": "编程作业提交前检查",
      "description": "交作业前，用课程规则检查压缩包里的文件、目录和敏感信息，生成一份检查报告。",
      "url": "https://submitready.onrender.com/",
      "source": "https://github.com/teng78/SubmitReady"
    },
    {
      "id": "ics",
      "title": "ICS PA 2026",
      "type": "课程项目",
      "intro": "从一条指令到分时多任务",
      "description": "沿着 ICS PA 教材，在课程框架中逐步实现 RISC-V 32 教学计算机系统。",
      "source": "https://github.com/teng78/PA-ICS2026",
      "review": "https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md"
    }
  ],
  "courses": [
    {
      "id":"graph-lab",
      "title":"图论实验室",
      "name":"GraphLab",
      "illustration":"assets/course-graph.webp",
      "question":"从左岸到灯塔，最少要走几条边？",
      "description":"这是我为《图论与算法》做的复习网站。跟着动画一步步找出最短路径，再对照 Python 代码，看看算法如何选择下一条边。",
      "topics":["定理与证明","算法动画","复习卡与错题本","往年试卷精讲"],
      "links":[
        {"title":"进入图论实验室","url":"https://teng78.github.io/graph-lab/"}
      ]
    }
  ]
};
