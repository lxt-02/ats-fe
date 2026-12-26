import { useSearchParams } from 'react-router'

/** Filters of a list, kept in the URL so that a list can be shared, reloaded and returned to. */
export function useUrlFilters<K extends string>(...names: K[]) {
  const [params, setParams] = useSearchParams()
  const values = Object.fromEntries(names.map((name) => [name, params.get(name) ?? ''])) as Record<K, string>

  /** Every filter change goes back to the first page. */
  const set = (name: K, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('page')
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    })
  const setPage = (page: number) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('page', String(page))
      return next
    })
  const clear = () =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const name of [...names, 'page']) next.delete(name)
      return next
    })
  return { values, set, clear: Object.values(values).some(Boolean) && clear, page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1), setPage }
}
