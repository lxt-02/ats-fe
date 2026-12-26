import { toast } from 'sonner'
import { errorMessage, request } from './api'

const MAX_BYTES = 5 * 1024 * 1024

/** BRULE-08: PDF or DOCX, at most 5 MB. The backend also checks the content. */
export function cvProblem(file: File): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Invalid format. Only PDF and DOCX files are supported.'
  if (file.size > MAX_BYTES) return 'File size exceeds the 5MB limit. Please upload a smaller file.'
  if (file.size === 0) return 'This file is empty.'
  return null
}

/** Shows the CV in a new tab, with a link that works for 15 minutes. A Word file is downloaded by the browser. */
export async function viewCv(candidateId: number, cvId: number) {
  // Opened before the request: afterwards the browser would block it as a pop-up.
  const tab = window.open('', '_blank')
  try {
    const { url } = await request<{ url: string }>(`/candidates/${candidateId}/cvs/${cvId}/link`, { method: 'POST' })
    if (!tab) throw new Error('Your browser blocked the new tab. Allow pop-ups for this site and try again.')
    tab.opener = null
    tab.location.replace(url)
  } catch (error) {
    tab?.close()
    toast.error(errorMessage(error))
  }
}
