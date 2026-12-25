const KEY = 'ats.utm'
const PARAMETERS = { utm_source: 'utmSource', utm_medium: 'utmMedium', utm_campaign: 'utmCampaign' } as const

/** Remembers the campaign of the link that brought the visitor, until the tab closes. */
export function captureUtm(search: string) {
  const params = new URLSearchParams(search)
  const found: Record<string, string> = {}
  for (const [parameter, field] of Object.entries(PARAMETERS)) {
    const value = params.get(parameter)?.trim()
    if (value) found[field] = value
  }
  if (Object.keys(found).length > 0) sessionStorage.setItem(KEY, JSON.stringify(found))
}

export function capturedUtm(): Record<string, string> {
  return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, string>
}
