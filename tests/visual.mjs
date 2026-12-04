// Kiểm thử hình ảnh (visual regression) cho vết tàn phá trên Destroyer.
//   1) npm run dev
//   2) npm run visual            → so với ảnh mẫu trong tests/visual-baseline/
//      npm run visual -- --update → chụp lại ảnh mẫu (sau khi sửa shader có chủ đích)
// So sánh bằng canvas ngay trong trình duyệt nên không cần thêm thư viện.
// Có ngưỡng chênh lệch vì mây trôi và vị trí Mặt Trời thay đổi theo giờ.
import puppeteer from 'puppeteer-core';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.UAT_URL || 'http://localhost:5173';
const UPDATE = process.argv.includes('--update');
const THRESHOLD = Number(process.env.VISUAL_THRESHOLD || 0.08); // tỉ lệ điểm ảnh khác biệt cho phép
const BROWSER = process.env.BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(p => existsSync(p));
const DIR = new URL('./visual-baseline/', import.meta.url);
const OUT = new URL('./uat-shots/', import.meta.url);
mkdirSync(DIR, { recursive: true }); mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const CASES = [
  { name: 'scar-land', q: 'd=15000&rho=3000&v=20&angle=45&lat=38&lng=-100&target=sedimentary', alt: 0.35 },
  { name: 'scar-water', q: 'd=2000&rho=3000&v=20&angle=45&lat=20&lng=-150&target=water', alt: 0.35 },
  { name: 'scar-small', q: 'd=200&rho=3000&v=20&angle=45&lat=48&lng=10&target=crystalline', alt: 0.12 },
];

const browser = await puppeteer.launch({
  executablePath: BROWSER, headless: 'new', userDataDir: join(tmpdir(), 'impactor-visual-profile'),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=900,700'],
});
let failed = 0;
try {
  for (const c of CASES) {
    const page = await browser.newPage();
    await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 });
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem('impactor.about.v1', '1'); localStorage.setItem('impactor.dog.mute', '1'); localStorage.setItem('impactor.sound', 'off'); } catch {} });
    await page.goto(`${BASE}/impact.html?debug&${c.q}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.getElementById('loader') && window.IMPACTOR, { timeout: 60000 });
    await page.click('#launch');
    await page.waitForFunction(() => window.IMPACTOR.state.result && window.IMPACTOR.scars.length, { timeout: 30000 });
    // đưa vết về trạng thái cuối, ẩn vòng/lục giác/giao diện, nhìn thẳng vào hố
    await page.evaluate(alt => {
      const { world, state, scars } = window.IMPACTOR;
      scars.forEach(s => { s.t0 -= 600000; });
      world.polygonsData([]); world.hexBinPointsData([]);
      const p = state.result.p;
      world.pointOfView({ lat: p.lat, lng: p.lng, altitude: alt }, 0);
      const st = document.createElement('style');
      st.textContent = 'body > *:not(#globe):not(canvas):not([class*=globe]) { visibility: hidden !important } #globe, #globe * { visibility: visible !important }';
      document.head.appendChild(st);
    }, c.alt);
    await sleep(2500);
    const clip = { x: 250, y: 150, width: 400, height: 400 };
    const png = await page.screenshot({ clip, encoding: 'base64' });
    writeFileSync(fileURLToPath(new URL(`visual-${c.name}.png`, OUT)), Buffer.from(png, 'base64'));
    const basePath = fileURLToPath(new URL(`${c.name}.png`, DIR));
    if (UPDATE || !existsSync(basePath)) {
      writeFileSync(basePath, Buffer.from(png, 'base64'));
      console.log(`📸 ${c.name}: đã lưu ảnh mẫu`);
    } else {
      const base = readFileSync(basePath).toString('base64');
      const diff = await page.evaluate(async (a, b) => {
        const load = async s => createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        const px = img => { const cv = new OffscreenCanvas(img.width, img.height), x = cv.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
        const da = px(ia), db = px(ib);
        if (da.length !== db.length) return 1;
        let bad = 0;
        for (let i = 0; i < da.length; i += 4) {
          const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
          if (d > 60) bad++;
        }
        return bad / (da.length / 4);
      }, png, base);
      const ok = diff <= THRESHOLD;
      if (!ok) failed++;
      console.log(`${ok ? '✔' : '✖'} ${c.name}: khác ${(diff * 100).toFixed(1)}% điểm ảnh (ngưỡng ${(THRESHOLD * 100).toFixed(0)}%)`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
