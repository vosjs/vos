/**
 * Why a test file has no browser to drive, in one line. On a machine
 * without one the file's tests are skipped and say so. In CI that would be
 * a green run that tested nothing, so there it is an error.
 */
export function browserMissing(e: unknown): string {
  const reason = e instanceof Error ? e.message.split('\n')[0] : String(e)
  if (process.env.CI)
    throw new Error(
      `no browser launched in CI, so this file would test nothing: ${reason}`,
    )
  return reason
}
