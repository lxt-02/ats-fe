import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { errorMessage } from './api'

/** One write to the backend; everything cached under `keys` is read again afterwards, also when it was refused. */
export function useWrite<V, R>(keys: string[], mutationFn: (variables: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}

export const toastError = (error: unknown) => void toast.error(errorMessage(error))
