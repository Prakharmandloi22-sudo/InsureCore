import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'InsureCore - Digital Insurance Policy, Underwriting & Claims Management',
  description: 'Enterprise insurance platform for quotes, underwriting, policy endorsements, claims adjudication, and idempotent settlements.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
