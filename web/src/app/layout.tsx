import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "乐谱工具（合规版）",
  description: "搜索官方授权乐谱并跳转合法下载/购买入口",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full text-[var(--foreground)] flex flex-col selection:bg-indigo-100 selection:text-indigo-900 dark:selection:bg-indigo-500/30 dark:selection:text-indigo-50">
        {children}
      </body>
    </html>
  );
}
