import { z } from 'zod';

export const PlaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  admin: z.string().optional(),
  country: z.string(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  tzId: z.string(),
  source: z.string(),
});

export type Place = z.infer<typeof PlaceSchema>;

export const PlacesListSchema = z.array(PlaceSchema);

export function formatPlaceLabel(place: Pick<Place, 'name' | 'admin' | 'country'>): string {
  return place.admin ? `${place.name}, ${place.admin}, ${place.country}` : `${place.name}, ${place.country}`;
}

export function searchCities(cities: readonly Place[], query: string, limit = 12): Place[] {
  const q = query.trim().toLowerCase();
  const capped = Math.max(1, limit);
  if (!q) return cities.slice(0, capped);
  return cities
    .filter(
      (city) =>
        city.name.toLowerCase().includes(q) ||
        (city.admin && city.admin.toLowerCase().includes(q)) ||
        city.country.toLowerCase().includes(q),
    )
    .sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.name.localeCompare(b.name);
    })
    .slice(0, capped);
}
