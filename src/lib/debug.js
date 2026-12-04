// ============================================================================
//  Chế độ gỡ lỗi: thêm ?debug vào địa chỉ trang.
//  • Bảng đo FPS / số lệnh vẽ / tam giác / bộ nhớ GPU (renderer.info)
//  • Bảng tinh chỉnh lil-gui cho các tham số truyền vào (chỉ tải khi cần)
//  • window.IMPACTOR = các đối tượng nội bộ để soi trong DevTools
// ============================================================================
export const DEBUG = new URLSearchParams(location.search).has('debug');

/**
 * @param {{ renderer: import('three').WebGLRenderer, expose?: object,
 *           controls?: (gui: import('lil-gui').default) => void }} opts
 */
export async function initDebug({ renderer, expose = {}, controls } = {}) {
  if (!DEBUG) return null;
  window.IMPACTOR = expose;

  const hud = document.createElement('pre');
  hud.style.cssText = 'position:fixed;z-index:200;left:8px;bottom:40px;margin:0;padding:6px 9px;border-radius:8px;font:11px/1.45 ui-monospace,monospace;color:#9fffb0;background:rgba(0,0,0,.75);pointer-events:none;white-space:pre';
  document.body.appendChild(hud);
  let frames = 0, last = performance.now();
  const tick = now => {
    frames++;
    if (now - last >= 500) {
      const fps = (frames * 1000) / (now - last), i = renderer.info;
      hud.textContent = `FPS     ${fps.toFixed(0)}\nvẽ      ${i.render.calls}\ntam giác ${i.render.triangles.toLocaleString('vi-VN')}\nhình học ${i.memory.geometries}\nkết cấu  ${i.memory.textures}\npixel   ×${renderer.getPixelRatio().toFixed(2)}`;
      frames = 0; last = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const { default: GUI } = await import('lil-gui');
  const gui = new GUI({ title: 'IMPACTOR · debug' });
  gui.domElement.style.zIndex = 200;
  controls?.(gui);
  return gui;
}
