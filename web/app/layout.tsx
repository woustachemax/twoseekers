import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { MotionProvider } from "@/components/motion-provider";
import { CSS_MOTION_VARS } from "@/lib/motion";
import "./globals.css";

export const metadata: Metadata = {
  title: "Two Seekers",
  description: "Anonymous one to one chat between job seekers and recruiters.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} style={CSS_MOTION_VARS as React.CSSProperties}>
      <body className="min-h-screen bg-bg font-sans text-fg antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
