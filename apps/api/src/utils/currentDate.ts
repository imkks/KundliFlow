/** Calendar date for chart periods and relative questions in the profile's time zone. */
export function currentDateInTz(tzId?: string, at = new Date()): string {
  if (tzId) {
    try {
      return new Intl.DateTimeFormat('sv-SE', { timeZone: tzId }).format(at);
    } catch {
      // Older profiles and imported charts may lack a valid IANA time zone.
    }
  }
  return at.toISOString().slice(0, 10);
}
