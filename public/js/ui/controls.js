// Multi-touch controls: floating joystick + action buttons. Pointer events, so several
// fingers work at once (e.g. JUMP + SPIKE, JUMP + BLOCK).
const ICONS = {
  jump: '<path d="M12 3l6 7h-4v6h-4v-6H6z"/><rect x="5" y="19" width="14" height="2" rx="1"/>',
  spike: '<path d="M13 2L5 13h5l-1 9 8-12h-5z"/>',
  block: '<path d="M7 11V5a1.5 1.5 0 013 0v5V3.5a1.5 1.5 0 013 0V10V4.5a1.5 1.5 0 013 0V12l1-2a1.5 1.5 0 012.6 1.5L17 18a5 5 0 01-4.5 3H11a5 5 0 01-5-5v-5a1.5 1.5 0 013 0z"/>',
  set: '<circle cx="12" cy="6" r="4"/><path d="M5 20c0-4 3-7 7-7s7 3 7 7" fill="none" stroke="currentColor" stroke-width="2.4"/>',
  pass: '<circle cx="12" cy="7" r="4"/><path d="M4 21l8-8 8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>',
  serve: '<circle cx="9" cy="8" r="4"/><path d="M14 13l6 7M12 15l7-2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  throw: '<circle cx="12" cy="5" r="3.5"/><path d="M12 10v4M8 20c1-3 2-5 4-6 2 1 3 3 4 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
};
const LAYOUTS = {
  // [right, bottom, size] in px at scale 1, measured from the bottom-right corner
  arc: {
    jump: [20, 20, 96], spike: [128, 20, 84], block: [20, 128, 78], pass: [118, 118, 74],
    set: [208, 84, 70], serve: [22, 220, 62], throw: [104, 214, 62],
  },
  grid: {
    jump: [20, 20, 176, 70], spike: [20, 100, 84], pass: [112, 100, 84], block: [20, 192, 84],
    set: [112, 192, 84], serve: [20, 284, 84, 52], throw: [112, 284, 84, 52],
  },
};

export class TouchControls {
  constructor(root, settings, h) {
    this.root = root; this.s = settings; this.h = h;
    this.stick = { x: 0, y: 0 };
    this.buttons = {};
    this.pressed = new Set();
    this.build();
  }

  build() {
    const r = this.root;
    r.innerHTML = '';
    const left = !this.s.swapSides;
    r.classList.toggle('swapped', !left);
    // joystick zone
    const zone = this.zone = document.createElement('div');
    zone.className = 'joy-zone';
    const js = this.s.joystickSize;
    zone.innerHTML = `<div class="joy-base" style="width:${130 * js}px;height:${130 * js}px"><div class="joy-ring"></div><div class="joy-knob" style="width:${58 * js}px;height:${58 * js}px"></div></div>`;
    r.appendChild(zone);
    this.base = zone.querySelector('.joy-base'); this.knob = zone.querySelector('.joy-knob');
    this.restBase();
    let pid = null, ox = 0, oy = 0;
    const R = 52 * js;
    const move = (e) => {
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      let x = dx / R, y = -dy / R;
      const m = Math.hypot(x, y);
      if (m < 0.12) { x = 0; y = 0; } else {
        const curved = Math.pow((m - 0.12) / 0.88, 1 / Math.max(0.4, this.s.sensitivity)) ; // sensitivity curve
        x = (x / m) * Math.min(1, curved); y = (y / m) * Math.min(1, curved);
      }
      this.stick.x = x; this.stick.y = y; this.h.onMove(x, y);
    };
    zone.addEventListener('pointerdown', (e) => {
      if (pid !== null) return;
      e.preventDefault(); pid = e.pointerId; zone.setPointerCapture(pid);
      const zr = zone.getBoundingClientRect();
      ox = Math.min(Math.max(e.clientX, zr.left + R + 10), zr.right - R - 10);
      oy = Math.min(Math.max(e.clientY, zr.top + R + 10), zr.bottom - R - 10);
      this.base.style.left = ox - zr.left + 'px'; this.base.style.top = oy - zr.top + 'px';
      this.base.classList.add('active');
      move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === pid) { e.preventDefault(); move(e); } });
    const end = (e) => {
      if (e.pointerId !== pid) return;
      pid = null; this.stick.x = this.stick.y = 0; this.h.onMove(0, 0);
      this.knob.style.transform = 'translate(-50%, -50%)'; this.base.classList.remove('active'); this.restBase();
    };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);

    // buttons
    const pad = document.createElement('div'); pad.className = 'btn-pad'; r.appendChild(pad);
    const L = LAYOUTS[this.s.buttonLayout] || LAYOUTS.arc;
    const sc = this.s.buttonSize;
    for (const [id, spec] of Object.entries(L)) {
      const [rr, bb, w, hh] = spec;
      const b = document.createElement('div');
      b.className = `abtn abtn-${id}`; b.dataset.action = id;
      b.style.width = w * sc + 'px'; b.style.height = (hh || w) * sc + 'px';
      b.style[left ? 'right' : 'left'] = `calc(${rr * sc}px + env(safe-area-inset-${left ? 'right' : 'left'}))`;
      b.style.bottom = `calc(${bb * sc}px + env(safe-area-inset-bottom))`;
      if (hh) b.style.borderRadius = '22px';
      b.innerHTML = `<div class="abtn-meter"></div><svg viewBox="0 0 24 24" fill="currentColor">${ICONS[id]}</svg><span>${id.toUpperCase()}</span>`;
      const down = (e) => {
        e.preventDefault(); e.stopPropagation();
        try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
        if (b._pid != null) return;
        b._pid = e.pointerId; b.classList.add('down'); this.pressed.add(id); this.h.onPress(id);
      };
      const up = (e) => {
        if (b._pid !== e.pointerId) return;
        b._pid = null; b.classList.remove('down'); this.pressed.delete(id); this.h.onRelease(id);
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      pad.appendChild(b); this.buttons[id] = b;
    }
  }

  restBase() {
    const js = this.s.joystickSize;
    this.base.style.left = 30 + 65 * js + 'px';
    this.base.style.top = `calc(100% - ${30 + 65 * js}px)`;
  }

  highlight(set) { for (const [id, b] of Object.entries(this.buttons)) b.classList.toggle('hint', set.has(id)); }
  setServePower(p) {
    const m = this.buttons.serve?.querySelector('.abtn-meter'); if (!m) return;
    m.style.opacity = p > 0 ? 1 : 0;
    m.style.background = `conic-gradient(#ffd21f ${p * 360}deg, transparent 0)`;
  }
  reset() { for (const b of Object.values(this.buttons)) { b._pid = null; b.classList.remove('down'); } this.pressed.clear(); this.stick.x = this.stick.y = 0; }
}
