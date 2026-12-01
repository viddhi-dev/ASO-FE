import { Inter, JetBrains_Mono } from 'next/font/google';

// Self-hosted at build time by next/font (no runtime request to Google).
// The CSS variables are wired into --font-sans / --font-mono in globals.css.
export const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: '500',
  display: 'swap',
  variable: '--font-jetbrains-mono',
});
