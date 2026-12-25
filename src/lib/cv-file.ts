const MAX_BYTES = 5 * 1024 * 1024

/** BRULE-08: PDF or DOCX, at most 5 MB. The backend also checks the content. */
export function cvProblem(file: File): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Invalid format. Only PDF and DOCX files are supported.'
  if (file.size > MAX_BYTES) return 'File size exceeds the 5MB limit. Please upload a smaller file.'
  if (file.size === 0) return 'This file is empty.'
  return null
}
