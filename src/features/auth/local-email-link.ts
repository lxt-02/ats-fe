import { request } from '@/lib/api'
import { toastError } from '@/lib/use-write'

const PAGES = { offer: '/offers/', booking: '/interview-bookings/' }

/** dev:local only: opens the page a candidate would reach from the email. Every call makes a new link. */
export async function openLocalEmailLink(kind: keyof typeof PAGES, id: number) {
  // Opened before the request, while the browser still counts it as the answer to the click.
  const tab = window.open('', '_blank')
  try {
    const token = await request<string>('/local/email-link', { method: 'POST', body: { kind, id: String(id) }, anonymous: true })
    if (tab) tab.location.href = PAGES[kind] + token
    else window.location.assign(PAGES[kind] + token)
  } catch (error) {
    tab?.close()
    toastError(error)
  }
}
