import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import './product.css';
export const metadata: Metadata = { title: 'CollabSpace | Tu equipo, un espacio', description: 'Documentos colaborativos, tareas, diagramas y archivos privados en un solo espacio.' };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>;
}
