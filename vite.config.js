import { defineConfig } from 'vite';
import { resolve } from 'path';

// ---------------------------------------------------------------------------
//  SEO: địa chỉ chuẩn (canonical), bản tiếng Anh (hreflang, ?lang=en) và sitemap.xml
//  Thêm trang mới: thêm vào PAGES (và rollupOptions.input bên dưới).
// ---------------------------------------------------------------------------
const SITE = 'https://astroimpactorlab.clbtvusac.com';
const PAGES = { 'index.html': '/', 'impact.html': '/impact.html', 'defense.html': '/defense.html', 'advanced.html': '/advanced.html' };
const en = path => `${SITE}${path}?lang=en`;

function seo() {
  return {
    name: 'impactor-seo',
    transformIndexHtml(html, ctx) {
      const file = ctx.filename.replace(/\\/g, '/').split('/').pop();
      const path = PAGES[file];
      if (!path) return html;
      return {
        html,
        tags: [
          { tag: 'link', attrs: { rel: 'canonical', href: SITE + path }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'alternate', hreflang: 'vi', href: SITE + path }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'alternate', hreflang: 'en', href: en(path) }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'alternate', hreflang: 'x-default', href: SITE + path }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:url', content: SITE + path }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:locale', content: 'vi_VN' }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:locale:alternate', content: 'en_US' }, injectTo: 'head' },
        ],
      };
    },
    generateBundle() {
      const lastmod = new Date().toISOString().slice(0, 10); // trang tự làm mới dữ liệu NASA/JPL mỗi lần build
      const alt = p => `
    <xhtml:link rel="alternate" hreflang="vi" href="${SITE}${p}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${en(p)}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${p}"/>`;
      const urls = Object.values(PAGES).flatMap(p => [SITE + p, en(p)].map(loc => `  <url>
    <loc>${loc.replace(/&/g, '&amp;')}</loc>
    <lastmod>${lastmod}</lastmod>${alt(p)}
  </url>`));
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`,
      });
    },
  };
}

// Cấu trúc:
//   index.html    — Hệ Mặt Trời & NEO
//   impact.html   — Mô phỏng va chạm (Kẻ hủy diệt)
//   defense.html  — Phòng thủ Trái Đất
//   advanced.html — Bản đồ 3D nâng cao (MapLibre, chỉ tải khi người chơi bấm vào)
//   public/       — dữ liệu & mô hình 3D phục vụ nguyên trạng (data/, models/)
export default defineConfig({
  plugins: [seo()],
  root: '.',
  base: './',
  publicDir: 'public',
  server: { host: true, open: '/index.html' },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        impact: resolve(__dirname, 'impact.html'),
        defense: resolve(__dirname, 'defense.html'),
        advanced: resolve(__dirname, 'advanced.html'),
      },
    },
  },
  assetsInclude: ['**/*.glb'],
});
