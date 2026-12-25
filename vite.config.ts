import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { localLogin } from './dev/local-login.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'ATS_')
  const identity = env.ATS_IDENTITY_URL || 'http://localhost:8081'
  const core = env.ATS_CORE_URL || 'http://localhost:8082'
  const notification = env.ATS_NOTIFICATION_URL || 'http://localhost:8083'

  // The backend has no CORS configuration and no gateway yet, so the dev server routes each path to the
  // service that owns it (first match wins). Everything not listed belongs to core-service.
  const proxy: Record<string, string> = env.ATS_GATEWAY_URL
    ? { '/api': env.ATS_GATEWAY_URL }
    : {
        '^/api/v1/(auth|users|departments|sso-configurations)(/|\\?|$)': identity,
        '^/api/v1/(notifications|email-templates|email-logs|public/hm-actions)(/|\\?|$)': notification,
        '/api': core,
      }

  return {
    plugins: [
      react(),
      tailwindcss(),
      mode === 'dev-login' &&
        localLogin({ identity, core, jwtSecret: env.ATS_JWT_SECRET, jwtIssuer: env.ATS_JWT_ISSUER, internalToken: env.ATS_INTERNAL_TOKEN }),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // Port 3000: the links in the backend's emails point there (ATS_PORTAL_URL).
    server: { port: 3000, strictPort: true, proxy },
    preview: { port: 3000, strictPort: true, proxy },
    test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
  }
})
