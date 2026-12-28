import type { Metadata } from 'next';
import { CampusLoaderGate, CampusSidebarBootstrap, CampusToaster } from '@campuz360/ui';
import '@campuz360/ui/globals.css';

export const metadata: Metadata = {
  title: 'Connect · Campuz360',
  description: 'Notifications and announcements.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <CampusSidebarBootstrap />
      </head>
      <body>
        <CampusLoaderGate />
        <CampusToaster />
        {children}
      </body>
    </html>
  );
}
