import type { Metadata } from 'next';
import 'leaflet/dist/leaflet.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'WASH FIT · Plataforma de Monitoreo y Seguimiento | OPS/OMS',
  description:
    'Sistema regional de monitoreo y evaluación de establecimientos de salud bajo la metodología WASH FIT (OPS/OMS).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[var(--bg-page)] text-[var(--text)] antialiased">
        {children}
      </body>
    </html>
  );
}

