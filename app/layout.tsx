import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nudge — Tasteful Interactive React Components & Motion Studio",
  description:
    "A free, open-source collection of 274+ ultra-smooth interactive React components, spring physics tools, and tactile micro-interactions built with Tailwind CSS 4 and Motion.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var d=document.documentElement;var t=localStorage.getItem('nudge-theme');d.dataset.theme=t==='light'?'light':'dark';var a=localStorage.getItem('nudge-accent');var map={tangerine:['#F75001','#ffffff','rgba(247,80,1,0.15)','rgba(247,80,1,0.38)'],cobalt:['#1A73F2','#ffffff','rgba(26,115,242,0.15)','rgba(26,115,242,0.38)'],emerald:['#34C759','#ffffff','rgba(52,199,89,0.15)','rgba(52,199,89,0.36)'],violet:['#AF52DE','#ffffff','rgba(175,82,222,0.15)','rgba(175,82,222,0.36)'],crimson:['#FF3B30','#ffffff','rgba(255,59,48,0.15)','rgba(255,59,48,0.36)'],monochrome:['#e4e4e7','#09090b','rgba(228,228,231,0.13)','rgba(228,228,231,0.28)']};var p=a&&map[a];if(p){d.style.setProperty('--accent',p[0]);d.style.setProperty('--accent-fg',p[1]);d.style.setProperty('--accent-soft',p[2]);d.style.setProperty('--accent-glow',p[3]);}}catch{document.documentElement.dataset.theme='dark'}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
