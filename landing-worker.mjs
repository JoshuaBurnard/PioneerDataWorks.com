// Cloudflare Workers Route. Never set a Custom Domain for this script.
const live = new Set(["pioneerdataworks.com"]);
const prefix = '/_pdw-site/';
const marker = 'pdw-v1.0.0';
export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    const production = live.has(u.hostname);
    const preview = u.hostname.endsWith('.workers.dev') ||
      u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    const denied = () => new Response('Not found', {status:404,
      headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
    if (!production && !preview) return denied();
    const read = request.method === 'GET' || request.method === 'HEAD';
    const home = u.pathname === '/' && !u.search;
    const asset = u.pathname.startsWith(prefix);
    if (!read || (!home && !asset) || request.headers.has('Upgrade') ||
        (production && u.protocol !== 'https:')) {
      // Only a production route can reach its own existing origin. No proxy on previews.
      if (production) return fetch(request);
      return denied();
    }
    // Only public files. No client cookies, authorization, referrer or query reach ASSETS.
    const path = home ? '/index.html' : u.pathname;
    const result = await env.ASSETS.fetch(new Request('https://assets.local'+path, {method:request.method}));
    const headers = new Headers(result.headers);
    headers.set('X-Landing-Site',marker);
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    headers.set('X-Content-Type-Options','nosniff');
    headers.set('Referrer-Policy','strict-origin-when-cross-origin');
    if (preview) headers.set('X-Robots-Tag','noindex, nofollow');
    return new Response(request.method === 'HEAD' ? null : result.body,
      {status:result.status,headers});
  }
};
