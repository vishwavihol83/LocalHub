import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { LocalHubProvider } from '@/components/providers/LocalHubProvider';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'LocalHub — Discover Amazing Offers Around You',
    template: '%s | LocalHub',
  },
  description:
    'Discover More. Save More. Live Local. Explore verified local deals, discounts, and experiences in Ahmedabad and Gandhinagar.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F7F9FC] text-[#172033]">
        <LocalHubProvider>{children}</LocalHubProvider>
      </body>
    </html>
  );
}
