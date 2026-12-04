// Bảng xếp hạng Defender lưu trong trình duyệt (localStorage).
// Xếp theo Δv dùng ít nhất, rồi số tàu dùng ít nhất.
const KEY = 'impactor.leaderboard';
const MAX = 10;

export function loadBoard() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}

/** Thêm một lượt thắng; trả về { board, rank } (rank từ 1, null nếu không lọt top) */
export function addWin(entry) {
  const e = { ...entry, at: Date.now() };
  const board = [...loadBoard(), e]
    .sort((a, b) => a.dv - b.dv || a.used - b.used || a.at - b.at)
    .slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(board)); } catch { /* bỏ qua */ }
  const i = board.indexOf(e);
  return { board, rank: i < 0 ? null : i + 1 };
}

export function boardHtml(board, highlight = null) {
  if (!board.length) return '<div class="muted">Chưa có lượt thắng nào — hãy là người đầu tiên!</div>';
  return `<ol class="lb">${board.map((b, i) => `<li class="${i + 1 === highlight ? 'me' : ''}">
    <span class="lb-dv">${b.dv < 10 ? b.dv.toFixed(2) : Math.round(b.dv)} mm/s</span>
    <span class="lb-meta">${b.used}/${b.n} tàu · ${b.label}</span></li>`).join('')}</ol>`;
}
