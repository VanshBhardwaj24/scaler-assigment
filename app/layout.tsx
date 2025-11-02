import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Vansh Calendar',
  description: 'A modern calendar application inspired by Google Calendar',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, height: '100vh', overflow: 'hidden' }}>
        {children}
      </body>
    </html>
  )
}