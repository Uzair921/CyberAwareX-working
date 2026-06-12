'use client';

import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/lib/auth-context';
import { usePathname } from 'next/navigation';
import Layout from '@/components/Layout';

const inter = Inter({ subsets: ['latin'] });

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';

  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          {isLoginPage ? (
            <main className="min-h-screen">{children}</main>
          ) : (
            <Layout>{children}</Layout>
          )}
          <Toaster position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
