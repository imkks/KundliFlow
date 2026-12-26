// Use the same unambiguous date formats for routing the question and checking the answer.
const monthNames = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const month = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const day = '(\\d{1,2})(?:st|nd|rd|th)?';
const year = '((?:19|20)\\d{2})';
const monthYear = new RegExp(`\\b${month}\\.?\\s+${year}\\b`, 'gi');
const fullDate = new RegExp(
  `\\b(?:(\\d{4}-\\d{2}-\\d{2})|(?:${day}\\s+(?:of\\s+)?${month}\\.?|${month}\\.?\\s+${day}),?\\s+${year})\\b`,
  'gi',
);

function monthNumber(name: string): string {
  return String(monthNames.indexOf(name.slice(0, 3).toLowerCase()) + 1).padStart(2, '0');
}

export function explicitDates(text: string): string[] {
  const dates = new Set<string>();
  for (const [, iso, dayFirst, name, monthFirst, date, yr] of text.matchAll(fullDate)) {
    dates.add(iso ?? `${yr}-${monthNumber(name ?? monthFirst)}-${(dayFirst ?? date).padStart(2, '0')}`);
  }
  return [...dates];
}

export function namedMonths(text: string): Array<{ label: string; ym: string }> {
  return Array.from(text.matchAll(monthYear), ([label, name, yr]) => ({
    label, ym: `${yr}-${monthNumber(name)}`,
  }));
}
