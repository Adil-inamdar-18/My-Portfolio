import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@/styles/cinematic.css';
import { portfolio } from '@/data/portfolio';

export const metadata: Metadata = {
  title: `${portfolio.name} — Beyond Reality`,
  description: portfolio.role
    ? `${portfolio.name} · ${portfolio.role}. A digital journey through my world.`
    : `${portfolio.name}. A digital journey through my world.`,
};

export const viewport: Viewport = {
  themeColor: '#03040a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* repeat visit in this tab: flag it before first paint so the server-rendered loader never flashes */}
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(sessionStorage.getItem('cin-loader-seen')==='1')document.documentElement.classList.add('cin-seen')}catch(e){}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}