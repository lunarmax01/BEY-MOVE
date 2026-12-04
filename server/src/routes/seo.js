import { Router } from 'express';
import Movie from '../models/Movie.js';

const router = Router();
const site = () => (process.env.SITE_URL || process.env.CLIENT_URL || 'https://bey-move.vercel.app').replace(/\/$/, '');
const escapeXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const safeJs = o => JSON.stringify(o).replace(/</g, '\\u003c');

router.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const movies = await Movie.find({ published: true, ageRestricted: false })
      .select('slug updatedAt').sort({ updatedAt: -1 }).limit(20000).lean();
    const urls = [{ loc: site(), updatedAt: null }, ...movies.map(m => ({loc: `${site()}/movie/${encodeURIComponent(m.slug)}`, updatedAt: m.updatedAt }))];
    res.type('application/xml').set('Cache-Control', 'public, max-age=300').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map(u => `<url><loc>${escapeXml(u.loc)}</loc>${u.updatedAt ? `<lastmod>${new Date(u.updatedAt).toISOString()}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>');
  } catch (error) { next(error); }
});
router.get('/robots.txt', (_req, res) => res.type('text/plain').send(
  `User-agent: *\nDisallow: /admin\nDisallow: /profile\nDisallow: /favorites\nDisallow: /signin\nDisallow: /signup\nDisallow: /reset-password\nDisallow: /verify-email\nSitemap: ${site()}/sitemap.xml\n`
));

// Returns SSR metadata + original Vite app HTML so Google can read movie information WITHOUT JS.
// Map /movie/:slug to this endpoint using the documented production Vercel rewrites.
router.get('/movie/:slug', async (req, res, next) => {
  try {
    const movie = await Movie.findOne({ slug: req.params.slug, published: true, ageRestricted: false })
      .select('title slug description year genre category poster banner updatedAt').lean();
    if (!movie) return res.status(404).type('text/plain').send('Kino topilmadi');
    const publicUrl = `${site()}/movie/${encodeURIComponent(movie.slug)}`;
    const title = `${movie.title}${movie.year ? ` (${movie.year})` : ''} — BEY MOVI`;
    const description = String(movie.description || `${movie.title} — BEY MOVI kino tafsilotlari.`).replace(/\s+/g, ' ').slice(0, 165);
    const img = movie.poster?.startsWith('http') ? movie.poster : movie.poster?.startsWith('/') ? site() + movie.poster : '';
    const jsonLd = {
      '@context': 'https://schema.org', '@type': movie.category === 'serial' ? 'TVSeries' : 'Movie',
      name: movie.title, description, url: publicUrl, ...(movie.year ? { datePublished: String(movie.year) } : {}),
      ...(img ? { image: img } : {}), ...(movie.genre ? { genre: movie.genre } : {}),
    };
    const frontend = site();
    const response = await fetch(`${frontend}/index.html`, { headers: { Accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Frontend index.html: ${response.status}`);
    const html = await response.text();
    if (!html.includes('</head>') || !html.includes('<div id="root">')) throw new Error('Vite index.html topilmadi');
    const tags = `<title>${escapeXml(title)}</title><meta name="description" content="${escapeXml(description)}"/>` +
      `<link rel="canonical" href="${escapeXml(publicUrl)}"/>` +
      `<meta property="og:type" content="video.movie"/><meta property="og:title" content="${escapeXml(title)}"/>` +
      `<meta property="og:description" content="${escapeXml(description)}"/>` +
      (img ? `<meta property="og:image" content="${escapeXml(img)}"/>` : '') +
      `<script type="application/ld+json">${safeJs(jsonLd)}</script>`;
    const modified = html.replace(/<title>[^<]*<\/title>/i, '').replace('</head>', tags + '</head>');
    // Helmet's default CSP would block Vite scripts and Google Identity on this SSR response.
    // Match the frontend's current CSP behavior; configure an explicit CSP at the edge later.
    res.removeHeader('Content-Security-Policy');
    res.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.type('html').set('Cache-Control', 'public, max-age=60').send(modified);
  } catch (error) { next(error); }
});
export default router;
