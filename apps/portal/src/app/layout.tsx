import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { BrandHeader } from '@/components/BrandHeader';
import './globals.css';

const fontSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap'
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap'
});

export const metadata: Metadata = {
  title: 'KlerkPH — Enterprise Client Onboarding & PH Regulatory Document Intelligence',
  description:
    'Zero-blob 5 TB Google Drive onboarding vault, RA 10173 consent gate, RA 11976 EOPT / BIR Form 2303 verification, and Gemini Multimodal intelligence.'
};

const FOUC_SCHEME_SCRIPT = `try{var s=localStorage.getItem("color-scheme");document.querySelector('meta[name="color-scheme"]').content=(s==="light"||s==="dark")?s:"light dark";}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontMono.variable}`} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_SCHEME_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <BrandHeader />
        <main>{children}</main>
      </body>
    </html>
  );
}
