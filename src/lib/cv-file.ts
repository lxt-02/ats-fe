import { toast } from 'sonner'
import { errorMessage, request } from './api'

const MAX_BYTES = 5 * 1024 * 1024

/** BRULE-08: PDF or DOCX, at most 5 MB. The backend also checks the content. */
export function cvProblem(file: File): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Sai định dạng. Chỉ nhận file PDF và DOCX.'
  if (file.size > MAX_BYTES) return 'File vượt quá 5MB. Hãy chọn file nhỏ hơn.'
  if (file.size === 0) return 'File này trống.'
  return null
}

/** Shows the CV in a new tab, with a link that works for 15 minutes. A Word file is downloaded by the browser. */
export async function viewCv(candidateId: number, cvId: number) {
  // Opened before the request: afterwards the browser would block it as a pop-up.
  const tab = window.open('', '_blank')
  try {
    const { url } = await request<{ url: string }>(`/candidates/${candidateId}/cvs/${cvId}/link`, { method: 'POST' })
    if (!tab) throw new Error('Trình duyệt đã chặn tab mới. Hãy cho phép cửa sổ bật lên của trang này rồi thử lại.')
    tab.opener = null
    tab.location.replace(url)
  } catch (error) {
    tab?.close()
    toast.error(errorMessage(error))
  }
}
