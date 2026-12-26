import { CalendarCheck } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/state'
import { FormDialog } from '@/features/pipeline/form-dialog'
import { formatDate, formatDateTime, formatTime, toBusinessDate } from '@/lib/format'
import { toastError } from '@/lib/use-write'
import { ROUNDS, useBook, useBooking, useNoneSuitable, type Booking } from './api'

/** UC-01.13: opened from the link in the invitation email, without signing in. */
export function BookingPage() {
  const token = useParams().token!
  const { data: booking, error } = useBooking(token)
  if (booking) return <BookingView booking={booking} token={token} />
  if (error) return <ErrorState title="Không mở được lời mời này" error={error} />
  return <Skeleton className="mx-auto my-10 h-96 max-w-2xl" />
}

function BookingView({ booking, token }: { booking: Booking; token: string }) {
  const { interview } = booking
  const [changing, setChanging] = useState(false)
  const [slot, setSlot] = useState<Booking['slots'][number] | null>(null)
  const book = useBook(token)
  const none = useNoneSuitable(token)
  const choosing = !interview || changing
  // Two interviewers may be free at the same time; the candidate only chooses the time.
  const times = booking.slots.filter((item, index, all) => all.findIndex((other) => other.startsAt === item.startsAt && other.endsAt === item.endsAt) === index)
  const days = Map.groupBy(times, (item) => toBusinessDate(item.startsAt))
  const close = () => {
    setSlot(null)
    book.reset()
  }

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6 px-4 py-10 sm:px-6">
      <header className="grid gap-1">
        <h1 className="text-[28px] font-bold tracking-tight text-balance">{interview ? 'Lịch phỏng vấn của bạn' : 'Chọn giờ phỏng vấn'}</h1>
        <p className="text-muted-foreground">
          {ROUNDS[booking.round]} · phỏng vấn cho vị trí {booking.jobTitle}
        </p>
      </header>
      {interview && (
        <section className="flex gap-4 rounded-xl border bg-card p-6 shadow-xs">
          <CalendarCheck className="size-6 shrink-0 text-success" />
          <div className="grid min-w-0 gap-1">
            <p className="font-medium">
              {formatDateTime(interview.startsAt)}–{formatTime(interview.endsAt)} (giờ Việt Nam)
            </p>
            <p className="text-sm text-muted-foreground">Người phỏng vấn: {interview.interviewerName}</p>
            {interview.location && <p className="text-sm break-words">{interview.location}</p>}
            {booking.canReschedule && !changing && (
              <Button variant="outline" size="sm" className="mt-2 justify-self-start" onClick={() => setChanging(true)}>
                Chọn giờ khác
              </Button>
            )}
            {!booking.canReschedule && <p className="text-sm text-muted-foreground">Muốn đổi giờ, vui lòng liên hệ nhân viên tuyển dụng.</p>}
          </div>
        </section>
      )}
      {none.isSuccess ? (
        <p role="status" className="rounded-xl border bg-card p-6">
          Cảm ơn bạn. Chúng tôi đã báo cho nhân viên tuyển dụng rằng không có giờ nào phù hợp, họ sẽ liên hệ với bạn.
        </p>
      ) : (
        choosing && (
          <section className="grid gap-5 rounded-xl border bg-card p-6 shadow-xs">
            <p className="text-sm text-muted-foreground">
              Mọi giờ đều là giờ Việt Nam.
              {interview && ' Bạn được đổi giờ một lần.'}
              {!interview && booking.validUntil && ` Hãy chọn trước ${formatDateTime(booking.validUntil)}.`}
            </p>
            {booking.slots.length === 0 && <p>Hiện không còn giờ trống.</p>}
            {[...days].map(([day, slots]) => (
              <div key={day} className="grid gap-2">
                <h2 className="text-sm font-semibold">{formatDate(day)}</h2>
                <div className="flex flex-wrap gap-2">
                  {slots.map((item) => (
                    <Button key={item.id} variant="outline-primary" onClick={() => setSlot(item)}>
                      {formatTime(item.startsAt)}–{formatTime(item.endsAt)}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            {!interview && (
              <Button variant="ghost" className="justify-self-start" loading={none.isPending} onClick={() => none.mutate(undefined, { onError: toastError })}>
                Không có giờ nào phù hợp
              </Button>
            )}
          </section>
        )
      )}
      {slot && (
        <FormDialog
          title={`${interview ? 'Chuyển lịch phỏng vấn sang' : 'Đặt lịch'} ${formatDateTime(slot.startsAt)}?`}
          submitLabel="Xác nhận"
          pending={book.isPending}
          error={book.error}
          onClose={close}
          onSubmit={() =>
            book.mutate(slot.id, {
              onSuccess: () => {
                toast.success('Đã đặt lịch phỏng vấn.')
                setChanging(false)
                close()
              },
            })
          }
        />
      )}
    </div>
  )
}
