import type { ReactNode } from 'react'
import { Skeleton } from './skeleton'
import { ErrorState } from './state'

interface LoadedProps<T> {
  query: { data: T | undefined; error: unknown; refetch: () => unknown }
  /** For example "settings" */
  noun: string
  children: (data: T) => ReactNode
}

/** Shows the children once their data is there. */
export function Loaded<T>({ query, noun, children }: LoadedProps<T>) {
  if (query.data !== undefined) return children(query.data)
  if (query.error) return <ErrorState title={`The ${noun} could not be loaded`} error={query.error} onRetry={query.refetch} />
  return <Skeleton className="h-80" />
}
