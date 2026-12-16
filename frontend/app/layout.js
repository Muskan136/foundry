import './globals.css';
import { Bricolage_Grotesque, Instrument_Sans } from 'next/font/google';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display' });
const body = Instrument_Sans({ subsets: ['latin'], variable: '--font-body' });

export const metadata = {
  title: 'Foundry: five AI agents pressure-test your startup idea',
  description: 'Research, financial simulation, brand, a working prototype and an investor cross-examination, streamed live.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
