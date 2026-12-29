import type { Metadata } from 'next';
import {
  Bricolage_Grotesque,
  DM_Sans,
  JetBrains_Mono,
  Poppins,
} from 'next/font/google';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-subtitle',
});

export const metadata: Metadata = {
  title: 'Estudio Corto',
  description:
    'Generador web de videos verticales animados con guion, voz en español, subtítulos dinámicos y exportación directa.',
  openGraph: {
    title: 'Estudio Corto',
    description:
      'Generador web de videos verticales animados con guion, voz en español, subtítulos dinámicos y exportación directa.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Estudio Corto',
    description:
      'Generador web de videos verticales animados con guion, voz en español, subtítulos dinámicos y exportación directa.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${bricolage.variable} ${dmSans.variable} ${jetbrainsMono.variable} ${poppins.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans bg-[#F6F7F9] text-[#111827] antialiased selection:bg-[#3704B2]/15 selection:text-[#3704B2]"
      >
        {children}
      </body>
    </html>
  );
}
