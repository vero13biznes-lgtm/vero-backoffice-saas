import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'Vero Backoffice AI - Automatyzacja back-office',
  description: 'Automatyczna obsługa poczty e-mail, ekstrakcja danych z faktur i zapytań ofertowych.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" className={`${inter.variable} antialiased`}>
      <body className="min-h-screen bg-slate-50">{children}</body>
    </html>
  );
}
