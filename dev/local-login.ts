import { readFile } from 'node:fs/promises'
import { createHmac, randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Plugin } from 'vite'

/**
 * Sign-in by role for testing against a backend on this machine (npm run dev:local). Staff can only sign in with
 * Google, which needs an OAuth client, so this dev server signs the access token itself with the backend's dev secret.
 * It is part of the dev server only, never of a build, and refuses a backend that is not on localhost.
 */

const PREFIX = 'local:'
const TTL_SECONDS = 900
const DEPARTMENTS = ['Engineering', 'Product', 'Human Resources']
const STAFF: Record<string, { fullName: string; email: string }> = {
  ADMIN: { fullName: 'Local Admin', email: 'admin@example.com' },
  RECRUITER: { fullName: 'Local Recruiter', email: 'recruiter@example.com' },
  HIRING_MANAGER: { fullName: 'Local Manager', email: 'manager@example.com' },
}

interface User {
  id: number
  fullName: string
  email: string
  role: string
}

interface Options {
  identity: string
  core: string
  jwtSecret?: string
  jwtIssuer?: string
  internalToken?: string
}

export function localLogin(options: Options): Plugin {
  const secret = options.jwtSecret || 'dev-only-change-this-ats-jwt-secret-32-chars-minimum'
  const issuer = options.jwtIssuer || 'ats-auth-service'
  const internalToken = options.internalToken || 'dev-only-change-this-internal-token'
  for (const url of [options.identity, options.core]) {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Error(`dev:local only works with a backend on this machine, not ${url}`)
  }

  const accessToken = (userId: number, role: string) => {
    const now = Math.floor(Date.now() / 1000)
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const claims = { iss: issuer, sub: String(userId), roles: [role], typ: 'access', jti: randomUUID(), iat: now, exp: now + TTL_SECONDS }
    const content = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`
    return `${content}.${createHmac('sha256', secret).update(content).digest('base64url')}`
  }
  const tokens = (userId: number, role: string) => ({
    accessToken: accessToken(userId, role),
    expiresInSeconds: TTL_SECONDS,
    refreshToken: `${PREFIX}${userId}:${role}`,
  })

  async function call<T>(url: string, headers: Record<string, string>, body?: object): Promise<T> {
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    }).catch(() => {
      throw new Error(`No answer from ${new URL(url).origin}. Is the backend running?`)
    })
    if (response.status === 401) throw new Error('The backend refused the token. Copy ATS_JWT_SECRET from its .env to .env.local, then restart npm run dev:local.')
    const answer = (await response.json()) as { message?: string; data?: unknown }
    if (!response.ok) throw new Error(answer.message ?? `${url} answered ${response.status}`)
    // Only /api/v1 wraps its answers.
    return (url.includes('/internal/') ? answer : answer.data) as T
  }

  /** Technical interviews need an Interview Notes template, so that they can be tried without adding one first. */
  async function prepareTemplate(headers: Record<string, string>) {
    const url = `${options.core}/api/v1/interview-templates`
    if ((await call<unknown[]>(`${url}?active=true`, headers)).length > 0) return
    const form = new FormData()
    form.set('name', 'Interview Notes')
    form.set('file', new Blob([await readFile(new URL('samples/interview-notes-template.xlsx', import.meta.url))]), 'interview-notes-template.xlsx')
    const response = await fetch(url, { method: 'POST', headers, body: form })
    if (!response.ok) throw new Error(`The Interview Notes template could not be added (HTTP ${response.status}).`)
  }

  /** The three test users, some departments and the template, created the first time. */
  async function prepare(): Promise<User[]> {
    const admin = { Authorization: `Bearer ${accessToken(1, 'ADMIN')}` }
    const api = `${options.identity}/api/v1`
    const departments = await call<unknown[]>(`${api}/departments?all=true`, admin)
    if (departments.length === 0) for (const name of DEPARTMENTS) await call(`${api}/departments`, admin, { name })
    const users: User[] = []
    for (const [role, person] of Object.entries(STAFF)) {
      const { items } = await call<{ items: User[] }>(`${api}/users?keyword=${encodeURIComponent(person.email)}&size=100`, admin)
      const found = items.find((user) => user.email === person.email && user.role === role)
      users.push(found ?? (await call<User>(`${api}/users/local`, admin, { ...person, role })))
    }
    await prepareTemplate(admin)
    return users
  }

  let preparing: Promise<User[]> | null = null

  async function answer(path: string, body: Record<string, string>): Promise<{ status: number; data?: unknown; message?: string }> {
    if (path === '/local/login') {
      preparing ??= prepare().finally(() => (preparing = null))
      const user = (await preparing).find((item) => item.role === body.role)
      if (!user) return { status: 400, message: 'Unknown role' }
      return { status: 200, data: { user, tokens: tokens(user.id, user.role), newUser: false } }
    }
    if (path === '/local/email-link') {
      const id = Number(body.id)
      const source = body.kind === 'booking' ? `interview-invitations/${id}/email` : `offers/${id}/candidate-email`
      const email = await call<{ linkToken: string }>(`${options.core}/internal/${source}`, { 'X-Internal-Token': internalToken }, {})
      return { status: 200, data: email.linkToken }
    }
    // A candidate who registered here has real tokens, so identity-service answers.
    if (!body.refreshToken?.startsWith(PREFIX)) {
      const response = await fetch(`${options.identity}/api/v1${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const { data, message } = (await response.json().catch(() => ({}))) as { data?: unknown; message?: string }
      return { status: response.status === 204 ? 200 : response.status, data, message }
    }
    if (path === '/auth/logout') return { status: 200 }
    const [, id, role] = /^local:(\d+):([A-Z_]+)$/.exec(body.refreshToken) ?? []
    return role in STAFF ? { status: 200, data: tokens(Number(id), role) } : { status: 401, message: 'Please sign in again.' }
  }

  return {
    name: 'ats-local-login',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/v1', (request, response, next) => {
        const path = request.url?.split('?')[0] ?? ''
        if (request.method !== 'POST' || !/^\/(local\/(login|email-link)|auth\/(refresh|logout))$/.test(path)) return next()
        void readJson(request)
          .then((body) => answer(path, body))
          .catch((error: Error) => ({ status: 503, message: error.message, data: undefined }))
          .then(({ status, data, message }) => {
            response.statusCode = status
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify({ result: status < 400 ? 'OK' : 'NG', code: status, message, data }))
          })
      })
    },
  }
}

async function readJson(request: IncomingMessage): Promise<Record<string, string>> {
  let text = ''
  for await (const chunk of request) text += String(chunk)
  return JSON.parse(text || '{}') as Record<string, string>
}
