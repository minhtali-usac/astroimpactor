// ---------------------------------------------------------------------------
//  Hướng dẫn từng bước: làm mờ màn hình, khoét sáng đúng nút đang nói tới và
//  đặt thẻ chú thích bên cạnh. Trang vẫn bấm được trong lúc xem hướng dẫn.
//  Mỗi bước: { sel?, up?, title, text, place? }
//    sel   bộ chọn phần tử cần chỉ (bỏ trống → thẻ nằm giữa màn hình)
//    up    bộ chọn khối bao quanh để khoét rộng hơn (vd. '.section')
//  Bước có phần tử bị ẩn (bảng đang thu gọn, màn hình hẹp) được bỏ qua.
// ---------------------------------------------------------------------------
const KEY = page => `impactor.tour.${page}.v1`;
const PAD = 6;
let active = null;

function targetOf(step) {
  if (!step.sel) return null;
  let el = document.querySelector(step.sel);
  if (el && step.up) el = el.closest(step.up) || el;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') return null;
  return el;
}

/** Chạy hướng dẫn. Trả về hàm dừng. */
export function startTour(page, steps) {
  active?.stop();
  const list = steps.filter(s => !s.sel || targetOf(s));
  if (!list.length) return () => {};

  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<div class="tour-hole"></div>
    <div class="tour-card" role="dialog" aria-modal="false" aria-labelledby="tourTitle">
      <button type="button" class="tour-x" aria-label="Đóng hướng dẫn">✕</button>
      <div class="tour-step"><span class="tour-n"></span> / ${list.length}</div>
      <h3 id="tourTitle"></h3>
      <p class="tour-text"></p>
      <div class="tour-dots">${list.map(() => '<i></i>').join('')}</div>
      <div class="tour-actions">
        <button type="button" class="btn tour-skip">Bỏ qua</button>
        <span class="tour-gap"></span>
        <button type="button" class="btn tour-prev">← Trước</button>
        <button type="button" class="btn btn-primary tour-next">Tiếp →</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  const hole = root.querySelector('.tour-hole');
  const card = root.querySelector('.tour-card');
  const $ = s => root.querySelector(s);
  let i = 0, el = null;

  function place() {
    const vw = innerWidth, vh = innerHeight;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    if (!el) {
      hole.style.cssText = `left:${vw / 2}px;top:${vh / 2}px;width:0;height:0`;
      card.style.left = `${(vw - cw) / 2}px`; card.style.top = `${Math.max(12, (vh - ch) / 2)}px`;
      return;
    }
    const r = el.getBoundingClientRect();
    // phần tử gần phủ kín màn hình (khung 3D, bản đồ): không làm mờ, thẻ ở giữa
    const wide = r.width * r.height > 0.6 * vw * vh;
    root.classList.toggle('wide', wide);
    if (wide) { el = null; place(); return; }
    const x = Math.max(4, r.left - PAD), y = Math.max(4, r.top - PAD);
    const w = Math.min(vw - 8, r.right + PAD) - x, h = Math.min(vh - 8, r.bottom + PAD) - y;
    hole.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    // ưu tiên: bên phải, bên trái, bên dưới, bên trên; nếu không vừa thì đè lên góc dưới
    const gap = 14;
    const opts = [
      [x + w + gap, y + h / 2 - ch / 2, vw - (x + w + gap) >= cw + 8],
      [x - gap - cw, y + h / 2 - ch / 2, x - gap >= cw + 8],
      [x + w / 2 - cw / 2, y + h + gap, vh - (y + h + gap) >= ch + 8],
      [x + w / 2 - cw / 2, y - gap - ch, y - gap >= ch + 8],
    ];
    // nút trên thanh tiêu đề hay thanh dưới đáy: đặt thẻ dưới/trên để không che cả hàng nút
    if (h < 90 && (y < 80 || y + h > vh - 140)) opts.push(...opts.splice(0, 2));
    const [lx, ly] = opts.find(o => o[2]) || [(vw - cw) / 2, vh - ch - 12];
    card.style.left = `${Math.min(vw - cw - 8, Math.max(8, lx))}px`;
    card.style.top = `${Math.min(vh - ch - 8, Math.max(8, ly))}px`;
  }

  function show(n) {
    i = Math.max(0, Math.min(list.length - 1, n));
    const s = list[i];
    el = targetOf(s);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('.tour-n').textContent = i + 1;
    $('#tourTitle').textContent = s.title;
    $('.tour-text').textContent = s.text;
    root.querySelectorAll('.tour-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    $('.tour-prev').disabled = i === 0;
    $('.tour-next').textContent = i === list.length - 1 ? 'Xong ✓' : 'Tiếp →';
    root.classList.toggle('centered', !el);
    root.classList.remove('wide');
    place();
    requestAnimationFrame(place); // chữ vừa dịch có thể đổi kích thước thẻ
    $('.tour-next').focus({ preventScroll: true });
  }

  const onKey = e => {
    if (e.target.matches?.('input, select, textarea')) return;
    const act = { Escape: stop, ArrowRight: next, ArrowLeft: () => show(i - 1) }[e.key];
    if (act) { e.preventDefault(); e.stopImmediatePropagation(); act(); }
  };
  const onResize = () => { el = targetOf(list[i]); place(); };
  function next() { if (i >= list.length - 1) stop(); else show(i + 1); }
  function stop() {
    try { localStorage.setItem(KEY(page), '1'); } catch { /* bộ nhớ bị chặn */ }
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onResize, true);
    clearInterval(tick);
    root.remove();
    active = null;
  }
  $('.tour-x').addEventListener('click', stop);
  $('.tour-skip').addEventListener('click', stop);
  $('.tour-prev').addEventListener('click', () => show(i - 1));
  $('.tour-next').addEventListener('click', next);
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  addEventListener('scroll', onResize, true);
  const tick = setInterval(onResize, 400); // bảng mở/thu, chú chó đi lại

  active = { stop };
  show(0);
  return stop;
}

/** Lần đầu vào trang: chạy sau khi hộp Giới thiệu (nếu đang mở) được đóng. */
export function autoTour(page, steps) {
  let seen = false;
  try { seen = localStorage.getItem(KEY(page)) === '1'; } catch { seen = true; }
  const q = new URLSearchParams(location.search);
  if (seen || q.has('present') || q.has('notour') || navigator.webdriver) return;
  const go = () => setTimeout(() => { if (!document.querySelector('.modal.show')) startTour(page, steps); else wait(); }, 700);
  const wait = () => {
    const mo = new MutationObserver(() => { if (!document.querySelector('.modal.show')) { mo.disconnect(); go(); } });
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  };
  // chờ màn hình tải xong
  const ready = () => { const l = document.getElementById('loader'); return !l || l.classList.contains('done'); };
  const poll = setInterval(() => { if (ready()) { clearInterval(poll); go(); } }, 300);
}
