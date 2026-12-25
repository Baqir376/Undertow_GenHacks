import type { Metadata, Viewport } from 'next';
import { Anybody, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

// Anybody stretches from very narrow to very wide, so the big type can be squeezed the way a crowd is
const show = Anybody({ subsets: ['latin'], axes: ['wdth'], variable: '--font-any', display: 'swap' });
const text = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });

export const metadata: Metadata = {
  title: 'Undertow: see a crowd turn dangerous before your eyes can',
  description: 'Undertow watches how a crowd moves, not how many people are in it, and raises an alarm when the slow sway found in dangerously dense crowds begins.',
  icons: { icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%23ff2e74'/><path d='M4 19q6-11 12 0t12 0' fill='none' stroke='%23ffd84d' stroke-width='5' stroke-linecap='round'/></svg>" },
};
export const viewport: Viewport = { themeColor: '#03120e' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${text.variable} ${show.variable}`}>
      <body>
        <noscript><style>{`[style*="opacity:0"],h1{opacity:1!important;transform:none!important;visibility:visible!important}`}</style></noscript>
        {children}
      </body>
    </html>
  );
}
