import type { Metadata } from 'next'
import './globals.css'
import 'react-quill/dist/quill.snow.css'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/lib/auth-context'

export const metadata: Metadata = {
  title: 'CyberAwareX - Enterprise Security',
  description: 'Enterprise Security Platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          {children}
          <Toaster position="top-right" />
        </AuthProvider>
      </body>
    </html>
  )
}
