// ============================================================================
//  Âm thanh tổng hợp bằng Web Audio — không cần tệp âm thanh
//  • whistle(): tiếng rít khi thiên thạch lao qua khí quyển
//  • boom(energyMt): tiếng nổ + rền, độ trầm và độ dài theo năng lượng
//  Bật/tắt được ghi nhớ trong trình duyệt.
// ============================================================================
const KEY = 'impactor.sound';
let ctx = null, master = null, laserNodes = null;
let muted = (() => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } })();

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    // nén nhẹ để tiếng nổ lớn không bị vỡ
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.5 + last * 3; } // trắng + nâu
  return b;
}

export const sfx = {
  get muted() { return muted; },
  setMuted(m) {
    muted = m;
    if (m) this.laser(false);
    try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* bỏ qua */ }
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.05);
  },
  /** Tiếng rít khi rơi, kéo dài `dur` giây (sau `delay` giây) */
  whistle(dur = 2.3, delay = 0) {
    const c = ac(); if (!c || muted) return;
    const t0 = c.currentTime + delay, t1 = t0 + dur;
    const src = c.createBufferSource(); src.buffer = noiseBuffer(c, dur + 0.2);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
    bp.frequency.setValueAtTime(2400, t0); bp.frequency.exponentialRampToValueAtTime(500, t1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t1 - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.1);
    // âm sắc "huýt" hạ dần như vật rơi
    const osc = c.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(1500, t0); osc.frequency.exponentialRampToValueAtTime(320, t1);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.08, t1 - 0.1); og.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(bp).connect(g).connect(master);
    osc.connect(og).connect(master);
    src.start(t0); src.stop(t1 + 0.2); osc.start(t0); osc.stop(t1 + 0.05);
  },
  /** Tiếng nổ: tiếng nứt ngay + tiếng ầm trầm + rền kéo dài, theo năng lượng (Mt) */
  boom(energyMt = 1) {
    const c = ac(); if (!c || muted) return;
    const k = Math.min(1, Math.max(0, Math.log10(energyMt + 1e-3) + 3) / 11);   // 1 kt → 0, 100 Tt → 1
    const t0 = c.currentTime, len = 1.5 + 6 * k;
    // tiếng nứt
    const crack = c.createBufferSource(); crack.buffer = noiseBuffer(c, 0.4);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const cg = c.createGain(); cg.gain.setValueAtTime(0.9, t0); cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    crack.connect(hp).connect(cg).connect(master); crack.start(t0);
    // tiếng ầm + rền
    const body = c.createBufferSource(); body.buffer = noiseBuffer(c, len + 0.5);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900 - 500 * k, t0); lp.frequency.exponentialRampToValueAtTime(60, t0 + len);
    const bg = c.createGain();
    bg.gain.setValueAtTime(0.0001, t0); bg.gain.exponentialRampToValueAtTime(1.2, t0 + 0.04);
    bg.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    body.connect(lp).connect(bg).connect(master); body.start(t0); body.stop(t0 + len + 0.3);
    // sóng dưới âm trầm rơi dần
    const sub = c.createOscillator(); sub.type = 'sine';
    sub.frequency.setValueAtTime(90 - 40 * k, t0); sub.frequency.exponentialRampToValueAtTime(28, t0 + len * 0.7);
    const sg = c.createGain();
    sg.gain.setValueAtTime(0.0001, t0); sg.gain.exponentialRampToValueAtTime(0.9, t0 + 0.03); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + len * 0.7);
    sub.connect(sg).connect(master); sub.start(t0); sub.stop(t0 + len);
  },
  /** Tàu va chạm rời bệ phóng: tiếng gầm động cơ tăng rồi nhỏ dần khi bay xa */
  launch(dur = 1.6) {
    const c = ac(); if (!c || muted) return;
    const t0 = c.currentTime, t1 = t0 + dur;
    const src = c.createBufferSource(); src.buffer = noiseBuffer(c, dur + 0.2);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(300, t0); lp.frequency.exponentialRampToValueAtTime(1800, t0 + 0.35); lp.frequency.exponentialRampToValueAtTime(400, t1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.55, t0 + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(lp).connect(g).connect(master); src.start(t0); src.stop(t1 + 0.1);
  },
  /** Tàu va trúng tiểu hành tinh: tiếng "keng" kim loại + nổ ngắn */
  hit() {
    const c = ac(); if (!c || muted) return;
    const t0 = c.currentTime;
    [523, 1307, 2093].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.18 / (i + 1), t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9 - i * 0.2);
      o.connect(g).connect(master); o.start(t0); o.stop(t0 + 1);
    });
    this.boom(1e-3);
  },
  /** Laser: tiếng ù liên tục khi bắn; gọi mỗi khung hình với on = true/false */
  laser(on) {
    if (on && muted) on = false;
    if (on === !!laserNodes) return;
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    if (on) {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
      const bp = c.createBiquadFilter(), g = c.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = 220; o2.type = 'square'; o2.frequency.value = 331;
      lfo.frequency.value = 9; lg.gain.value = 18; lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.08);
      o1.connect(bp); o2.connect(bp); bp.connect(g).connect(master);
      [o1, o2, lfo].forEach(o => o.start(t));
      laserNodes = { oscs: [o1, o2, lfo], g };
    } else {
      const { oscs, g } = laserNodes;
      g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.04);
      oscs.forEach(o => o.stop(t + 0.25));
      laserNodes = null;
    }
  },
  /** Cảnh báo quá nhiệt: hai tiếng bíp */
  alarm() {
    const c = ac(); if (!c || muted) return;
    [0, 0.18].forEach(d => {
      const t = c.currentTime + d, o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.12, t); g.gain.setValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.13);
    });
  },
  /** Chiến thắng: hợp âm rải đi lên */
  win() {
    const c = ac(); if (!c || muted) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      const t = c.currentTime + i * 0.13, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 3 ? 1.2 : 0.35));
      o.connect(g).connect(master); o.start(t); o.stop(t + 1.3);
    });
  },
  /** tiếng "tách" ngắn cho nút bấm / lần bắn */
  blip(freq = 660) {
    const c = ac(); if (!c || muted) return;
    const t0 = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, t0); o.frequency.exponentialRampToValueAtTime(freq * 1.6, t0 + 0.08);
    g.gain.setValueAtTime(0.25, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + 0.13);
  },
};

/** Gắn nút bật/tắt tiếng; trả về hàm cập nhật nhãn */
export function bindSoundToggle(btn) {
  const paint = () => {
    btn.textContent = sfx.muted ? '🔇' : '🔊';
    btn.title = sfx.muted ? 'Bật âm thanh' : 'Tắt âm thanh';
    btn.setAttribute('aria-pressed', String(!sfx.muted));
  };
  btn.addEventListener('click', () => { sfx.setMuted(!sfx.muted); paint(); if (!sfx.muted) sfx.blip(); });
  paint();
  return paint;
}
