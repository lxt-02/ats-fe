/// <reference types="node" />
import { File as NodeFile } from 'node:buffer'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { handlers, resetMocks } from '@/mocks/handlers'
import { sessionStore } from '@/lib/session'

export const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  sessionStore.clear()
  resetMocks()
})
afterAll(() => server.close())

// Vitest 5.1 cannot send files made by jsdom 31.3 with fetch, so uploads use Node's own classes.
const formData = await new Response(new URLSearchParams()).formData()
Object.assign(globalThis, { File: NodeFile, FormData: formData.constructor })

// Browser features that Radix, cmdk and Tiptap use and jsdom does not have
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}
window.scrollTo = () => {}
Element.prototype.hasPointerCapture ??= () => false
document.elementFromPoint ??= () => null
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect ??= () => new DOMRect()
