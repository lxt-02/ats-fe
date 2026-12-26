/** Scripts and forms of the email cannot run, and it cannot reach the portal. */
export const EmailBody = ({ html }: { html: string }) => <iframe title="Email" sandbox="" srcDoc={html} className="h-96 w-full rounded-md border bg-white" />
