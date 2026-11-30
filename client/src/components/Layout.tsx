// Every screen = title bar on top + one screen below it (the <Outlet/> is whichever route matched).
import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import TitleBar from './TitleBar';

export default function Layout() {
  return (
    <div className="min-h-screen bg-page text-gray-900">
      <TitleBar />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}

/** the white rounded box every screen uses for its sections */
export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-white rounded-lg shadow-sm p-6 ${className}`}>
      {title && <h2 className="text-lg font-bold mb-4">{title}</h2>}
      {children}
    </section>
  );
}

/** big title at the top of a screen, with an optional grey note on the right */
export function ScreenTitle({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between mb-6 gap-4">
      <h1 className="text-3xl">{title}</h1>
      {note && <p className="text-gray-500 text-sm">{note}</p>}
    </div>
  );
}