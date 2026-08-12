import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BrainSquared — Ask your company memory',
  description: 'Ask questions, find trusted company knowledge, and see how every idea connects.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" style={{ colorScheme: 'light' }}>
      <body>{children}</body>
    </html>
  );
}
