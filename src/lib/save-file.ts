import { toast } from 'sonner'
import { download, errorMessage } from './api'

/** Click handler of download buttons: a failed download is told in a toast; answers whether it worked. */
export function saveFile(...args: Parameters<typeof download>): Promise<boolean> {
  return download(...args).then(
    () => true,
    (error: unknown) => {
      toast.error(errorMessage(error))
      return false
    },
  )
}
