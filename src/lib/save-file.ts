import { toast } from 'sonner'
import { download, errorMessage } from './api'

/** Click handler of download buttons: a failed download is told in a toast. */
export function saveFile(path: string, fallbackName: string) {
  download(path, fallbackName).catch((error: unknown) => toast.error(errorMessage(error)))
}
