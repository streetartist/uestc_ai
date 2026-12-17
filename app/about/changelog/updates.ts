export type Artwork = "friends" | "theme" | "stickers" | "event" | "covers" | "brand";

export type Change = {
  kind: "大更新" | "小更新";
  topic: string;
  title: string;
  description: string;
  href?: string;
  art?: Artwork;
  details?: [title: string, text: string][];
};

export type ReleaseDay = {
  date: string;
  headline: string;
  changes: Change[];
  tweaks?: string[];
};

// One entry per day. Keep corrections with the feature they shipped with.
export const releases: ReleaseDay[] = [
  {
    date: "2026-12-17", headline: "段落书签与首页动态",
    changes: [
      {
        kind: "大更新", topic: "阅读", title: "给文章里的段落加书签",
        description: "在电脑上，把鼠标移到文章左侧的刻度上就能预览段落。点击预览卡右上角的书签，刻度旁会留下小圆点。下次打开文章，点击带圆点的刻度就能跳回这一段。书签只保存在当前浏览器里。",
        href: "/news", art: "brand",
      },
      {
        kind: "大更新", topic: "首页", title: "主图留在视野里，右栏依次浏览四篇动态",
        description: "在电脑上向下滚动「最新动态」，左侧主推文章保持居中。右栏滚到最后一篇后，两栏一起上移。主图完整显示，四周用同一张图的虚化背景填充。",
        href: "/#discover",
      },
    ],
    tweaks: [
      "拖动滚动条时，左侧阅读刻度逐格跟随，快速回滚也能看清位置。",
      "宽屏阅读时，正文和配图各自居中。图片按原比例缩放，图文间距随屏幕大小调整。",
    ],
  },
  {
    date: "2026-12-16", headline: "新增友情链接",
    changes: [{
      kind: "大更新", topic: "社区", title: "发现校园社区与开源项目",
      description: "在「友情链接」按分类浏览站点，或搜索名称、简介和域名。交换友链时可一键复制本站资料。",
      href: "/about/links", art: "friends",
    }],
    tweaks: [
      "手机友链卡片只显示站名和图标。",
      "补回早期日志，手机上可按月跳转、按天展开。",
    ],
  },
  {
    date: "2026-12-15", headline: "主题切换与图片提速",
    changes: [{
      kind: "大更新", topic: "阅读", title: "明暗主题与插图预加载",
      description: "在顶部菜单选择浅色、深色或跟随系统。资讯列表使用缩略图，阅读时优先加载首图，再提前加载下方最多两张插图。点开放大仍可查看原图。",
      href: "/news", art: "theme",
    }],
    tweaks: [
      "开启省流量模式或检测到 2G 网络时，跳过插图预加载。",
      "目录跟随当前章节，工具栏随正文滚动，避免挡住插图。",
      "调整首次打开时的页面配色，放大「我们对 AI 的愿景」标题。",
      "更新日志的蓝色封面只保留渐变背景和社团名称。",
    ],
  },
  {
    date: "2026-12-14", headline: "全站界面改版",
    changes: [
      {
        kind: "大更新", topic: "全站", title: "首页、比赛和题库改版",
        description: "首页用一篇主推和四篇侧栏资讯展示最新动态。赛道不超过三条时直接全部展示。电脑上可以点击神经网络的输入节点，观察结果变化。手机上，AI 娘融入首屏标题背景。",
        href: "/", art: "stickers",
      },
      {
        kind: "大更新", topic: "竞技场", title: "从天梯榜找到精彩对局",
        description: "五子棋、机器人足球和双蛇领地使用统一布局。可以按项目筛选精选对局，查看比分和回放。",
        href: "/arena",
      },
    ],
    tweaks: [
      "手机菜单分组展示，注册页说明了哪些邮箱可以免邀请码。",
      "选中文章正文即可写批注，批注只保存在当前浏览器中。",
      "「认识成员」收录公开文章的作者和专题编辑，点击作者可回到相关文章。",
      "AI 娘表情集整合 32 款原版和 8 款社团衍生，补上 QQ 和微信表情包入口。",
      "优化切页、滚动和横滑动画，跟随系统的减少动态效果设置。",
      "改善深色模式下编辑器和表格的对比度，修正窄屏表单按钮换行。",
      "虚拟终端里多了一位可以互动的新朋友「奶娃」。",
    ],
  },
  {
    date: "2026-12-12", headline: "首页赛道与封面",
    changes: [
      {
        kind: "大更新", topic: "赛事", title: "在首页浏览赛道和题目",
        description: "查看报名和比赛时间，切换赛道浏览题目详情。",
        href: "/#competitions", art: "event",
      },
      {
        kind: "小更新", topic: "图片", title: "AI 娘提示封面状态",
        description: "封面未上传或加载失败时，AI 娘会显示不同的表情。",
        href: "/preview/mascot#covers", art: "covers",
      },
      {
        kind: "小更新", topic: "导航", title: "首页页脚重新分组",
        description: "从页脚进入赛事、社区和个人工作台，或在「工具」里找到 API 平台和 Wiki。",
        href: "/#footer", art: "brand",
      },
    ],
  },
  {
    date: "2026-11-27", headline: "队伍与报名管理",
    changes: [{
      kind: "大更新", topic: "组队", title: "在工作台管理队伍和报名",
      description: "队员可以退出队伍，队长可以转让队长身份或移出队员。符合条件的队伍还可以取消赛道报名或解散队伍。",
      href: "/dashboard",
    }],
    tweaks: ["确认操作前会说明对报名、作品和已领取资源的影响。", "修正赛题详情跳转和登录后返回投稿页的流程。"],
  },
  {
    date: "2026-11-25", headline: "精简作品提交页",
    changes: [{
      kind: "小更新", topic: "提交", title: "精简作品提交页",
      description: "移除提交页的检查点进度区，改善深色模式下提交指南、草稿附件和错误提示的对比度。",
    }],
  },
  {
    date: "2026-11-12", headline: "报名与提交分开",
    changes: [{
      kind: "大更新", topic: "报名", title: "先报名赛道，作品可以稍后提交",
      description: "从题目详情打开参赛表单，选择队伍并确认报名。报名后可以随时回来补充作品资料。",
      href: "/problems",
    }],
    tweaks: ["切换队伍会重新确认报名状态，查询失败时可以直接重试。"],
  },
  // Original November notes, including the interactions in the previous homepage.
  {
    date: "2026-11-08", headline: "成员页与更新日志",
    changes: [
      {
        kind: "大更新", topic: "内容更新", title: "认识社区，也看见每一步变化。",
        description: "关于我们扩展为社团介绍、公开成员和更新日志三个相连的空间。",
        href: "/about",
        details: [
          ["更完整的社团介绍", "补充社区方向、平台功能与参与方式，让第一次来到这里的人也能找到起点。"],
          ["公开成员与详情", "收录网站已公开署名的项目作者和协作者，提供成员介绍与相关入口。"],
          ["可以回看的更新日志", "按日期记录网站功能与体验变化，并提供每次更新的详细说明。"],
        ],
      },
      {
        kind: "小更新", topic: "体验优化", title: "让首页的每一次滚动，更自然。",
        description: "重排最新动态，细化不同屏幕的展示，并为首页增加可以互动的 Q 版背景。",
        href: "/",
        details: [
          ["动态展示随屏幕渐进适配", "宽屏使用主视觉与缩略图列表，中等宽度将说明移到封面下方，手机采用紧凑的纵向图文列表。切换尺寸时保留当前动态。"],
          ["会流动的 Q 版水印", "背景表情默认缓慢移动，鼠标与滚轮可以改变流动方向。主卡片内部保持清晰。"],
          ["Logo 与斜向文字交叠过渡", "大 Logo 随滚动缩小、淡出，斜向滚动的 UESTC AI 大字更早显现。向上滚动时沿原路径恢复。"],
        ],
      },
    ],
  },
  {
    date: "2026-11-07", headline: "赛道卡片改版",
    changes: [{
      kind: "大更新", topic: "赛事展示", title: "把下一场挑战，放到眼前。",
      description: "赛事赛道改用斜向层叠卡片展示，优化前卡离场与后卡跟进的节奏。",
      href: "/competitions",
      details: [
        ["斜向层叠的赛道卡片", "通过卡片、赛道说明与详情入口，快速浏览挑战内容。"],
        ["多种切换方式", "支持按钮、键盘与拖动切换，也可以暂停自动播放，按自己的节奏浏览。"],
        ["更连贯的切换动画", "前卡离场时后卡依次跟进，减少等待和跳位，让层叠运动更流畅。"],
      ],
    }],
  },
  {
    date: "2026-10-18", headline: "文章目录与置顶",
    changes: [{
      kind: "大更新", topic: "资讯", title: "长文有了目录，首页可以置顶文章",
      description: "桌面端可在侧栏查看章节和阅读进度，手机端可展开目录跳转。编辑可以把一篇已发布的资讯设为首页首篇。",
      href: "/news",
    }],
    tweaks: ["自动提取正文中的第一张有效图片作为文章封面。", "调整赛事概览中的时间、每队可报赛道数和规则入口。"],
  },
  {
    date: "2026-10-16", headline: "赛后作品展示",
    changes: [{
      kind: "大更新", topic: "作品", title: "区分参赛提交与赛后展示",
      description: "参赛材料默认受保护，赛事结束后按展示设置公开符合条件的作品。",
      href: "/works",
    }],
    tweaks: ["完善学生邮箱注册时的学号填写提示，修复登录表单加载时可能丢失输入的问题。"],
  },
  {
    date: "2026-10-15", headline: "组队规则与评测日志",
    changes: [{
      kind: "大更新", topic: "比赛", title: "明确组队规则，开放评测日志",
      description: "赛事可设置每队人数范围和可报赛道上限。参赛队伍和评委可以查看脱敏后的完整评测日志。",
      href: "/competitions",
    }],
    tweaks: ["评测结果分别显示排队时间和实际运行时间。", "补充中文错误提示，优化队长管理成员的操作。"],
  },
  {
    date: "2026-10-13", headline: "赛道和资讯封面",
    changes: [{
      kind: "小更新", topic: "首页", title: "赛道和资讯卡片显示对应封面",
      description: "调整封面、日期和赛道说明的位置，让图片与对应的内容一起切换。页脚补上网站作者与前端协作者的署名。",
    }],
  },
  {
    date: "2026-10-09", headline: "Wiki 入口",
    changes: [{
      kind: "小更新", topic: "导航", title: "导航栏加入 Wiki 入口",
      description: "从站内直接访问社团 Wiki。评测回放和轨迹文件的大小上限也从 5 MB 提高到 25 MB。",
    }],
  },
  {
    date: "2026-10-06", headline: "无界杯线上参赛",
    changes: [{
      kind: "大更新", topic: "赛事", title: "完善「无界杯」线上参赛流程",
      description: "从查看赛题、组队报名到提交作品和查看评测结果，参赛者可以在同一个平台完成。",
      href: "/competitions",
    }],
  },
  {
    date: "2026-10-05", headline: "赛题运行环境",
    changes: [{
      kind: "大更新", topic: "评测", title: "为不同赛题配置运行环境",
      description: "支持打包赛题环境，加入开放世界和机械臂任务的评测流程，并为队伍设置 API 与算力额度。",
    }],
    tweaks: ["调整手机上的工作台组队表单，减少输入框和按钮拥挤。"],
  },
  {
    date: "2026-09-28", headline: "Claude 的一天",
    changes: [{
      kind: "小更新", topic: "彩蛋", title: "虚拟终端多了一段小故事",
      description: "新增「Claude 的一天」彩蛋，在社团网站里留下一段可以探索的互动。",
    }],
  },
  {
    date: "2026-09-27", headline: "移动端布局优化",
    changes: [{
      kind: "小更新", topic: "布局", title: "统一页面样式和移动端布局",
      description: "调整首页在不同屏幕上的排版，统一常用页面的间距和控件样式。",
    }],
  },
  {
    date: "2026-09-24", headline: "虚拟终端彩蛋",
    changes: [{
      kind: "大更新", topic: "互动", title: "网站里藏进了一个虚拟终端",
      description: "访客可以在模拟工作区里输入命令，探索社团网站的第一个终端彩蛋。",
    }],
  },
  {
    date: "2026-09-21", headline: "网站首版发布",
    changes: [{
      kind: "大更新", topic: "初版", title: "社团网站的第一个版本",
      description: "首版把赛事、题库、作品、榜单和资讯放在一起，支持组队报名、提交多个作品版本、评委评分和发布文章。",
    }],
  },
];
