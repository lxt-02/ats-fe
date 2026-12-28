import type { ReactNode } from 'react'

export function AccountCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-md gap-6 px-4 py-14">
      <header className="grid gap-1.5">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </header>
      {children}
    </div>
  )
}

export const FormProblem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
    {children}
  </p>
)
