/**
 * Google reviews via the Places API (New). Optional: needs GOOGLE_PLACES_API_KEY and the
 * shop's Place ID in Settings. Google returns up to 5 recent reviews; they are stored so the
 * site never waits on Google, and staff can hide any of them.
 */
import { db, getSettings, setSetting } from './db.js';
import { GOOGLE_PLACES_API_KEY } from './config.js';

export const googleSyncAvailable = () => Boolean(GOOGLE_PLACES_API_KEY);

export async function syncGoogleReviews() {
  const placeId = getSettings().google_place_id;
  if (!GOOGLE_PLACES_API_KEY) throw new Error('Google sync needs GOOGLE_PLACES_API_KEY set on the server.');
  if (!/^[\w-]{10,}$/.test(placeId || '')) throw new Error('Add the shop’s Google Place ID in Settings first.');
  const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en`, {
    headers: { 'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY, 'X-Goog-FieldMask': 'rating,userRatingCount,reviews,googleMapsUri' },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error?.message || `Google returned HTTP ${res.status}`);
  if (body.rating) setSetting('google_rating', String(body.rating));
  if (body.userRatingCount) setSetting('google_rating_count', String(body.userRatingCount));
  const upsert = db.prepare(`INSERT INTO reviews (author, rating, body, source, source_url, reviewed_on, external_id)
    VALUES (@author, @rating, @body, 'google', @url, @date, @id)
    ON CONFLICT(external_id) DO UPDATE SET rating = excluded.rating, body = excluded.body`);
  const reviews = (body.reviews || []).filter((r) => r.text?.text && r.rating);
  db.transaction(() => reviews.forEach((r) => upsert.run({
    id: r.name, author: r.authorAttribution?.displayName || 'Google user', rating: Math.round(r.rating),
    body: r.text.text.slice(0, 2000), url: r.authorAttribution?.uri || body.googleMapsUri || '',
    date: (r.publishTime || '').slice(0, 10),
  })))();
  return { imported: reviews.length, rating: body.rating, count: body.userRatingCount };
}
