import type { ReactNode } from 'react'

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-6 shadow-xs">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  )
}
