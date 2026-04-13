import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata = {
  title: 'Thinkzaar — Crowd-Powered Innovation Marketplace',
  description: 'A social platform where problem creators meet solvers. Submit real challenges, collaborate on solutions, and build a reputation in the innovation ecosystem.',
  keywords: ['innovation', 'problem solving', 'collaboration', 'crowdsourcing'],
  openGraph: {
    title: 'Thinkzaar',
    description: 'Crowd-Powered Problem Solving & Innovation Marketplace',
    type: 'website',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50`}>
        {children}
      </body>
    </html>
  );
}
