const ORIGIN = 'https://moneishkumar.com';
const headers = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'X-Page-View',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const empty = status => new Response(null, {status, headers});
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/views' || url.search) return empty(404);
    if (request.headers.get('Origin') !== ORIGIN) return empty(403);
    if (request.method === 'OPTIONS') return empty(204);
    if (request.method === 'POST') {
      if (request.headers.get('X-Page-View') !== '1') return empty(400);
      // workerd can supply a stream even when a browser POST has zero bytes.
      if (request.body !== null) {
        for await (const chunk of request.body) {
          if (chunk.byteLength > 0) return empty(400);
        }
      }
      const country = request.cf?.country;
      if (!/^[A-Z]{2}$/.test(country ?? '') || country === 'XX' || country === 'ZZ') return empty(204);
      // Only the edge-provided country code reaches D1. Counts are views, not unique people.
      await env.DB.prepare('INSERT INTO country_views (country, views) VALUES (?, 1) ON CONFLICT(country) DO UPDATE SET views = views + 1').bind(country).run();
      return empty(204);
    }
    if (request.method !== 'GET') return empty(405);
    const {results} = await env.DB.prepare('SELECT country, views FROM country_views ORDER BY views DESC, country LIMIT 676').all();
    return Response.json(results, {headers});
  }
};
