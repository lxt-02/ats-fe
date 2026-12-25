interface ImportMetaEnv {
  /** Set by .env.mock only. */
  readonly VITE_USE_MOCKS?: string
  /** Set by .env.dev-login only. */
  readonly VITE_LOCAL_LOGIN?: string
  /** Shown on the Career Site; same value as the backend's company name. */
  readonly VITE_COMPANY_NAME?: string
}
