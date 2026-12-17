// Portfolio speed-v4 Service Worker (0-byte repeat visits, media cache, idle route warming)
const CACHE_NAME = 'portfolio-sw-4dd7a54c12d35fa2';
const MEDIA_CACHE = 'portfolio-media-v5';
const CORE_PRECACHE = ["/", "/_next/static/media/portfolio-noto-serif-sc-headings-a48f5789f5a90cb0.woff2", "/_next/static/media/portfolio-noto-serif-sc-home-5127833398b77c78.woff2", "/_next/static/chunks/webpack-c70435854c13edc7.js", "/_next/static/chunks/4bd1b696-c023c6e3521b1417.js", "/_next/static/chunks/493-fce86041445038fd.js", "/_next/static/chunks/main-app-f618e432add3f412.js", "/_next/static/chunks/301-c32d8415ec4c8388.js", "/_next/static/chunks/619-ba102abea3e3d0e4.js", "/_next/static/chunks/app/not-found-efde9b823a91b4f2.js", "/_next/static/chunks/832-50e726db107d1d24.js", "/_next/static/chunks/941-06e341b6773f5aaa.js", "/_next/static/chunks/538-2e63be58392097c2.js", "/_next/static/chunks/app/page-bff5d6f9313fb574.js", "/_next/static/chunks/app/layout-d6728e74ff21d80d.js", "/_next/static/chunks/35-85c3f05640c388e2.js", "/images/contact-icons/mail.svg", "/images/contact-icons/phone.svg", "/images/contact-icons/wechat.svg", "/images/contact-icons/qq.svg"];
const MAX_MEDIA = 220;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.all(CORE_PRECACHE.map(u => cache.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => (k.startsWith('portfolio-sw-') && k !== CACHE_NAME) || k === 'portfolio-media-v1').map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

const routeChunks = ["/_next/static/css/1f1f135d21a0128b.css", "/_next/static/css/c1104bd19141c5b0.css", "/_next/static/chunks/286-237d84aac039b377.js", "/_next/static/chunks/272-6de2a9b72e61fe7c.js", "/_next/static/chunks/app/works/%5Bslug%5D/page-8356b60a5a44fcfc.js", "/_next/static/chunks/app/honors/page-b499f0530d4db06b.js"];
const warming = new Map();
function warm(cache, url) {
  if (warming.has(url)) return warming.get(url);
  const task = (async () => {
    if (await cache.match(url)) return;
    const response = await fetch(url, { priority: 'low' });
    if (response.ok && response.type === 'basic' && !response.redirected)
      await cache.put(url, response);
  })().catch(() => {}).finally(() => warming.delete(url));
  warming.set(url, task);
  return task;
}
self.addEventListener('message', event => {
  const d = event.data;
  if (d?.type !== 'WARM_ROUTES' || !Array.isArray(d.urls)) return;
  const pages = d.urls.filter(u => typeof u === 'string' && /^\/(honors|works\/[a-z0-9-]+)\/index\.txt$/.test(u));
  event.waitUntil(caches.open(CACHE_NAME).then(async cache => {
    const queue = [...new Set([...routeChunks, ...pages])];
    const worker = async () => { while (queue.length) await warm(cache, queue.shift()); };
    await Promise.all([worker(), worker(), worker()]);
  }));
});

async function trimMedia(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX_MEDIA) {
      await Promise.all(keys.slice(0, keys.length - MAX_MEDIA).map(k => cache.delete(k)));
    }
  } catch {}
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p === '/sw.js' || p.startsWith('/videos/') || p.startsWith('/media/videos/')) return;

  const isImmutable =
    p.startsWith('/_next/static/') ||
    p.startsWith('/media/paper-pages/') ||
    p.startsWith('/images/contact-icons/') ||
    p.startsWith('/icon') ||
    p === '/share-wechat-v12.png';

  if (isImmutable) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(req).then(hit => hit || fetch(req).then(res => {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        }))
      )
    );
    return;
  }

  const isMediaImage =
    p.startsWith('/media/images-web/') ||
    p.startsWith('/media/images/') ||
    p.startsWith('/images/') ||
    p.startsWith('/images-web/');

  if (isMediaImage) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(cache =>
        cache.match(req).then(hit => {
          if (hit) return hit;
          return fetch(req).then(res => {
            if (res && res.ok && res.type === 'basic') {
              cache.put(req, res.clone());
              event.waitUntil(trimMedia(cache));
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // All index.txt files are static Next exports. Only the transport nonce can vary.
  if (p.endsWith('/index.txt') && [...url.searchParams.keys()].every(k => k === '_rsc')) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
      const hit = await cache.match(p);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === 'basic' && !res.redirected)
        await cache.put(p, res.clone()).catch(() => {});
      return res;
    }));
    return;
  }
  // Match only static homepage share parameters. Preserve actual location and hash.
  const docKey = p === '/' && [...url.searchParams.keys()].every(k =>
    /^(from|isappinstalled|scene|share_from|utm_[a-z_]+)$/.test(k)) ? '/' : req;
  const isDocOrRsc = req.mode === 'navigate' || p.endsWith('/') || p.endsWith('.html') || p.endsWith('.txt');
  if (isDocOrRsc) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(docKey).then(cached => {
          const net = fetch(req).then(res => {
            if (res && res.ok && res.type === 'basic') cache.put(docKey, res.clone());
            return res;
          }).catch(() => cached || Response.error());
          if (cached) {
            event.waitUntil(net);
            return cached;
          }
          return net;
        })
      )
    );
  }
});
