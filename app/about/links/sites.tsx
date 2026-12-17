import { Github, SquareTerminal } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { API_PLATFORM_URL, WIKI_URL } from "@/app/lib/links";

export const repository = "https://github.com/streetartist/uestc_ai";
export const categories = ["校园社区", "开源项目", "社团站点"] as const;
export type Category = typeof categories[number];

type Site = {
  name: string;
  category: Category;
  href: `https://${string}`;
  description: string;
  mark: React.ReactNode;
};

// Local artwork keeps the directory usable without contacting any third-party site.
export const sites: Site[] = [
  {
    name: "清水河畔", category: "校园社区", href: "https://bbs.uestc.edu.cn/",
    description: "电子科技大学校园论坛",
    mark: <svg viewBox="0 0 48 48" fill="#40bbed">
      <circle cx="24" cy="24" r="23" fill="#e2f5ff" />
      <circle cx="30" cy="14" r="6" fill="#ffb134" />
      <path d="M2 25Q12 10 26 21T47 22A23 23 0 0 1 2 25Z" />
      <path d="M2 28Q11 21 24 28T46 28A23 23 0 0 1 2 28Z" fill="#1283de" />
      <path d="M5 36Q15 29 26 36T43 36Q35 47 24 47T5 36Z" fill="#1251ac" />
    </svg>,
  },
  {
    name: "成电飞跃手册", category: "校园社区", href: "https://uestc-leap.github.io/",
    description: "成电学子的留学申请经验",
    mark: <svg viewBox="0 0 48 48" strokeLinejoin="round">
      <path fill="#9385ff" d="M1 21 46 3 16 28Z" />
      <path fill="#6b52e5" d="M16 28 46 3 20 44Z" />
      <path fill="#bdaaff" d="M20 44 22 30 35 40 46 3Z" />
      <path fill="#8972f8" d="m20 44 2-14 7 6Z" />
    </svg>,
  },
  {
    name: "成电微软学生俱乐部", category: "校园社区", href: "https://uestc-msc.github.io/",
    description: "校园编程培训与技术交流",
    mark: <svg viewBox="0 0 48 48">
      <path fill="#f25022" d="M4 4h19v19H4z" /><path fill="#7fba00" d="M25 4h19v19H25z" />
      <path fill="#00a4ef" d="M4 25h19v19H4z" /><path fill="#ffb900" d="M25 25h19v19H25z" />
    </svg>,
  },
  {
    name: "Real2SimHub", category: "开源项目", href: "https://real2simhub.github.io/",
    description: "真实场景仿真与评测",
    mark: <svg viewBox="0 0 48 48">
      <path fill="#7adfd6" d="m24 1 20 11.5-20 12-20-12Z" />
      <path fill="#2689e7" d="m4 12.5 20 12V47L4 35Z" />
      <path fill="#5157d8" d="m44 12.5-20 12V47l20-12Z" />
      <path stroke="white" strokeOpacity=".85" strokeWidth="2" fill="none" d="M14 41V18.5l20-12m-20 0 20 12V41M4 24l20 12 20-12" />
    </svg>,
  },
  {
    name: "Loop Behind", category: "开源项目", href: "https://github.com/XijieGo/LoopBehind",
    description: "循环语言模型研究",
    mark: <svg viewBox="0 0 48 48" strokeWidth="6.5" fill="none">
      <ellipse cx="24" cy="24" rx="20" ry="11" stroke="#ffae47" transform="rotate(-42 24 24)" />
      <ellipse cx="24" cy="24" rx="20" ry="11" stroke="#ff7253" transform="rotate(42 24 24)" />
      <path d="M27 12Q19 16 13 24" stroke="#ffae47" />
    </svg>,
  },
  {
    name: "ResearchBoost-Agent", category: "开源项目", href: "https://github.com/DAGroup-PKU/ResearchBoost-Agent",
    description: "模型训练加速智能体",
    mark: <svg viewBox="0 0 48 48">
      <path fill="#66e0b8" d="m1 44 11-20h10L11 44Z" />
      <path fill="#21c498" d="m15 44 17-31h10L25 44Z" />
      <path fill="#11936d" d="M18 4h28v28l-9-14Z" />
    </svg>,
  },
  {
    name: "AI 社 Wiki", category: "社团站点", href: WIKI_URL,
    description: "社团学习资料与实验指南",
    mark: <StatusMascot mood="searching" still />,
  },
  {
    name: "AI 社 API 平台", category: "社团站点", href: API_PLATFORM_URL,
    description: "模型调用与密钥管理",
    mark: <SquareTerminal color="var(--coral)" strokeWidth={1.8} />,
  },
  {
    name: "网站源码", category: "社团站点", href: repository,
    description: "参与开发与反馈问题",
    mark: <Github fill="currentColor" strokeWidth={1.6} />,
  },
];
