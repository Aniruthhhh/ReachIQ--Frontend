import type { Metadata } from 'next';
import './globals.css';
import Providers from '@/components/Providers';

export const metadata: Metadata = {
  title: 'ReachIQ — AI-Native Customer Engagement Platform',
  description: 'Reach the right customer, on the right channel, with the right message. An AI-native CRM platform for modern consumer brands.',
  keywords: 'CRM, AI, customer engagement, marketing automation, WhatsApp marketing',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-background text-text-primary overflow-hidden relative font-sans">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
