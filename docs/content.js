// 每组第一项显示在最前面。id 使用唯一的英文短名，方便分享链接。
const site = {
  name: 'L',
  github: 'https://github.com/teng78',
  projects: [
    {
      id: 'graph', title: 'Python 图算法库', type: '课程项目', cover: 'assets/network.webp',
      intro: '用 Python 读《图论与算法》', description: '把《图论与算法》前十章的算法整理成 Python 库。输入一张图，就能求最短路径、最大流或最大匹配。',
      tags: ['Python', '图论', '面向对象'], source: 'https://github.com/teng78/oop-graph-algorithms',
      url: 'https://github.com/teng78/oop-graph-algorithms/blob/main/docs/algorithms.md', action: '算法索引'
    },
    {
      id: 'submitready', title: 'SubmitReady', type: '小工具', cover: 'assets/desk.webp',
      intro: '编程作业提交前检查', description: '交作业前，用课程规则检查压缩包里的文件、目录和敏感信息，生成一份检查报告。',
      url: 'https://submitready.onrender.com/', source: 'https://github.com/teng78/SubmitReady'
    },
    {
      id: 'palette', title: '照片配色', type: '小工具', cover: 'assets/colors.webp',
      intro: '从一张照片里提取五种颜色', description: '从摄影或绘画里挑出一组颜色。也可以使用自己的图片，整个过程都在浏览器里完成。',
      app: 'palette'
    },
    {
      id: 'ics', title: 'ICS PA 2026', type: '课程项目',
      intro: '从一条指令到分时多任务', description: '沿着 ICS PA 教材，在课程框架中逐步实现 RISC-V 32 教学计算机系统。',
      source: 'https://github.com/teng78/PA-ICS2026'
    },
  ],
  gallery: [
    {id:'sea', title:'海风', type:'摄影', src:'assets/sea.jpg', alt:'爱琴海畔的一棵树和远处两艘白帆船', credit:'Cesar Andriola · Unsplash', url:'https://unsplash.com/photos/XZ1LKbyRtRI', sample:true},
    {id:'hills', title:'风经过山坡', type:'AI 油画', src:'assets/hills.webp', alt:'白色积云下的绿色山坡，野花向阳开放', credit:'OpenAI 图像生成', sample:true},
    {id:'tokyo', title:'东京入夜', type:'摄影', src:'assets/tokyo.jpg', alt:'东京湾的晚霞与亮灯的东京塔', credit:'Sora Sagano · Unsplash', url:'https://unsplash.com/photos/8gPd0AWSjtA', sample:true},
    {id:'cat', title:'海边午睡', type:'AI 油画', src:'assets/summer-cat.webp', alt:'临海的蓝窗前，一只白猫在绿叶下睡觉', credit:'OpenAI 图像生成', sample:true},
    {id:'leaf', title:'叶隙', type:'摄影', src:'assets/leaf.jpg', alt:'从树下望向透过绿叶的阳光和蓝天', credit:'MAK · Unsplash', url:'https://unsplash.com/photos/05YHB0Kj3iA', sample:true},
  ],
  posts: [
    {
      id:'from-instructions', title:'从指令执行到分时多任务', date:'2026-11-26',
      intro:'一次 printf 调用，怎样把字符送到终端？重读 ICS PA 的几段调试记录。',
      file:'posts/ics.md', note:'ICS PA 2026 项目复盘节选',
      url:'https://github.com/teng78/PA-ICS2026/blob/main/docs/PA_REVIEW.md'
    }
  ]
};
