import type { Metadata } from "next";
import { SessionProvider } from "@/app/components/SessionProvider";
import { ToastProvider } from "@/app/components/ToastProvider";
import { ThemeController } from "@/app/components/ThemeSwitch";
import { themeInitScript } from "@/app/lib/theme";
import "./globals.css";
import "katex/dist/katex.min.css";
import "./markdownMath.css";
import "./arena/arena.css";
import "./components/easter-egg.css";
import "./components/status-mascot.css";
import "./community.css";
import "./api-platform/platform.css";
import "./site.css";
import "./workspace.css";
import "./reading-polish.css";
import "./public-detail.css";
import "@/app/reader.css";
import "./home/home.css";
import "./integration.css";
import "@/app/home/motion.css";
import "./layout-scale.css";

export const metadata: Metadata = {
  title: "UESTC AI 社 | 电子科技大学 AI 社",
  description: "在成电，与志同道合的伙伴一起探索 AI，参加比赛、分享作品，交流新的发现。",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeController />
        <ToastProvider><SessionProvider>{children}</SessionProvider></ToastProvider>
      </body>
    </html>
  );
}
