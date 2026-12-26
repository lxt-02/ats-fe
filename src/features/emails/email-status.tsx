import { Badge, type Tone } from '@/components/ui/badge'
import { humanize } from '@/lib/labels'
import type { EmailStatus } from './api'

const TONE: Record<EmailStatus, Tone> = { PENDING: 'info', SENT: 'good', FAILED: 'bad', SKIPPED: 'neutral' }

export const EmailStatusBadge = ({ status }: { status: EmailStatus }) => <Badge tone={TONE[status]}>{humanize(status)}</Badge>
