import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { useSessionUser } from '@/lib/session'
import { createQueryClient } from './query-client'
import { createRouter } from './router'

export function App() {
  const [client] = useState(createQueryClient)
  const [router] = useState(createRouter)

  // Never show one user's cached data to the next one.
  const userId = useSessionUser()?.id
  useEffect(() => () => client.clear(), [client, userId])

  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
      </MotionConfig>
      <Toaster richColors position="top-right" offset={{ top: 76 }} />
    </QueryClientProvider>
  )
}
