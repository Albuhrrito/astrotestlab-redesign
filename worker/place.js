// Answers one question for the visit counter: roughly where is this visitor? Cloudflare works out the city from the
// internet connection. The position is rounded to about 10 km, the IP address is never sent on, and nothing is stored here.
// Everything else on the site is a static file.
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/place') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' || request.headers.get('Sec-Fetch-Site') !== 'same-origin') return new Response(null, { status: 404 });
    const { city = '', region = '', country = '', latitude, longitude } = request.cf || {}, round = (x) => Math.round(Number(x) * 10) / 10;
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' };
    if (!/^[A-Z]{2}$/.test(country) || country === 'XX' || !latitude || !longitude) return new Response(null, { status: 204, headers });
    return Response.json({ city, region, country, lat: round(latitude), lon: round(longitude) }, { headers });
  },
};
