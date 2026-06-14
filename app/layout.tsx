import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "双人冲突调解原型",
  description: "本地 Demo：AI 分别私下辅导冲突双方",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
