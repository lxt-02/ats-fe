import { localize } from './backend-messages'
import { sessionStore, type AuthTokens } from './session'

/** Every JSON answer of the backend (com.ats.shared.web.ApiResponse). */
interface Envelope<T> {
  result: 'OK' | 'NG'
  code: number
  message?: string
  data?: T
}

export interface Page<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface FieldError {
  field: string
  code: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  /** Business rule that refused the request, e.g. "JOB_R4". */
  readonly rule: string | null
  readonly fieldErrors: FieldError[]
  readonly details: Record<string, unknown>

  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = data && !Array.isArray(data) ? (data as Record<string, unknown>) : {}
    // Validation errors are the data itself; a business rule lists them next to its name.
    const errors = Array.isArray(data) ? data : this.details.errors
    this.fieldErrors = Array.isArray(errors) ? (errors as FieldError[]) : []
    this.rule = typeof this.details.rule === 'string' ? this.details.rule : null
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Đã có lỗi xảy ra. Vui lòng thử lại.'
}

type Query = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  /** Public endpoint: send no token and do not try to refresh the session. */
  anonymous?: boolean
  signal?: AbortSignal
}

const BASE = '/api/v1'

function buildUrl(path: string, query: Query = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const search = params.toString()
  return `${BASE}${path}${search ? `?${search}` : ''}`
}

async function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  let body: BodyInit | undefined
  if (options.body instanceof FormData) {
    body = options.body
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.')
  }
}

async function parse<T>(response: Response): Promise<{ data: T; message?: string }> {
  if (response.status === 204) return { data: undefined as T }
  const envelope = localize((await response.json().catch(() => null)) as Envelope<T> | null)
  if (!response.ok || !envelope) {
    throw new ApiError(
      response.ok ? 502 : response.status,
      envelope?.message ?? `Máy chủ trả lời không đúng (HTTP ${response.status}).`,
      envelope?.data,
    )
  }
  return { data: envelope.data as T, message: envelope.message }
}

let refreshing: Promise<string | null> | null = null

/** Refresh tokens work once, so only one refresh may run at a time: in this tab and across tabs. */
export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= withCrossTabLock(async () => {
    const refreshToken = sessionStore.getRefreshToken()
    if (!refreshToken) return null
    const response = await send('/auth/refresh', { method: 'POST', body: { refreshToken } }, null)
    if (response.status === 400 || response.status === 401) {
      sessionStore.expire()
      return null
    }
    const { data } = await parse<AuthTokens>(response)
    sessionStore.renew(data)
    return data.accessToken
  }).finally(() => {
    refreshing = null
  })
  return refreshing
}

function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  // navigator.locks only exists on https and localhost
  return navigator.locks ? (navigator.locks.request('ats.refresh', task) as Promise<T>) : task()
}

/** Sends the access token, and once more with a new one when it has expired. */
async function authorized(path: string, options: RequestOptions): Promise<Response> {
  const token = sessionStore.getAccessToken() ?? (await refreshAccessToken())
  const response = await send(path, options, token)
  if (response.status !== 401 || !token) return response
  const renewed = await refreshAccessToken()
  return renewed ? send(path, options, renewed) : response
}

/** Calls the backend and unwraps the envelope; throws {@link ApiError} for every failure. */
export async function requestWithMessage<T>(path: string, options: RequestOptions = {}) {
  return parse<T>(await (options.anonymous ? send(path, options, null) : authorized(path, options)))
}

export async function request<T>(path: string, options?: RequestOptions): Promise<T> {
  return (await requestWithMessage<T>(path, options)).data
}

/** Saves a file of the backend under the name it was uploaded with. */
export async function download(path: string, fallbackName: string, options: Pick<RequestOptions, 'method' | 'anonymous'> = {}) {
  const response = await (options.anonymous ? send(path, options, null) : authorized(path, options))
  if (!response.ok) await parse(response)
  const name = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('Content-Disposition') ?? '')?.[1]
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = name ? decodeURIComponent(name) : fallbackName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
