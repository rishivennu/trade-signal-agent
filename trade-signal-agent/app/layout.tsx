import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'TradeSignal AI — Real-Time Market Intelligence',
  description: 'AI-powered trading signals for US markets. Multi-timeframe analysis with institutional-grade precision.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
