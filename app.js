/* fx-999CN CW (SimU8 sample ROM) front end: skin + LCD + touch keys on top of the CasioEmuCore WASM module. */
(function () {
  'use strict';
  function fxlog(m) { try { if (window.FXLOG && window.FXLOG.log) window.FXLOG.log(String(m)); } catch (e) {} }
  const _log = console.log, _err = console.error, _warn = console.warn;
  console.log = function () { _log.apply(console, arguments); fxlog('L ' + [].slice.call(arguments).join(' ')); };
  console.warn = function () { _warn.apply(console, arguments); fxlog('W ' + [].slice.call(arguments).join(' ')); };
  console.error = function () { _err.apply(console, arguments); fxlog('E ' + [].slice.call(arguments).join(' ')); };
  window.addEventListener('error', function (e) { fxlog('ERR ' + e.message + ' @' + e.filename + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', function (e) { fxlog('REJ ' + (e.reason && e.reason.message ? e.reason.message : e.reason)); });
  const FACE_W = 554, FACE_H = 1120;
  // Crop of the skin bitmap that contains the calculator body only (the face has a light grey surround);
  // the stage shows just this crop, scaled to fill the screen while keeping the aspect ratio.
  const BODY = { x: 16, y: 16, w: 522, h: 1104 };
  // Canvas placement in face coordinates: the 384x16 status strip (full resolution, antialiased) sits above
  // the 64-row LCD (192 x 64 at 2 face px per LCD pixel).
  const STRIP_RECT = { x: 86, y: 187, w: 384, h: 16 };
  const LCD_RECT = { x: 86, y: 203, w: 384, h: 128 };
  const stage = document.getElementById('stage');
  const faceEl = document.getElementById('face');
  const lcd = document.getElementById('lcd');
  const statusEl = document.getElementById('status');
  const msg = document.getElementById('msg');
  const ctx = lcd.getContext('2d');
  const img = ctx.createImageData(192, 64);
  const sctx = statusEl.getContext('2d');
  const simg = sctx.createImageData(384, 16);

  function layout() {
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const s = Math.min(vw / BODY.w, vh / BODY.h);
    stage.style.width = (BODY.w * s) + 'px';
    stage.style.height = (BODY.h * s) + 'px';
    faceEl.style.left = (-BODY.x * s) + 'px';
    faceEl.style.top = (-BODY.y * s) + 'px';
    faceEl.style.width = (FACE_W * s) + 'px';
    faceEl.style.height = (FACE_H * s) + 'px';
    lcd.style.left = ((LCD_RECT.x - BODY.x) / BODY.w * 100) + '%';
    lcd.style.top = ((LCD_RECT.y - BODY.y) / BODY.h * 100) + '%';
    lcd.style.width = (LCD_RECT.w / BODY.w * 100) + '%';
    lcd.style.height = (LCD_RECT.h / BODY.h * 100) + '%';
    statusEl.style.left = ((STRIP_RECT.x - BODY.x) / BODY.w * 100) + '%';
    statusEl.style.top = ((STRIP_RECT.y - BODY.y) / BODY.h * 100) + '%';
    statusEl.style.width = (STRIP_RECT.w / BODY.w * 100) + '%';
    statusEl.style.height = (STRIP_RECT.h / BODY.h * 100) + '%';
  }
  window.addEventListener('resize', layout);
  layout();

  // short vibration feedback on key press (Android bridge first - WebView's navigator.vibrate is unreliable)
  function buzz() {
    try {
      if (window.FXVIB && window.FXVIB.vibrate) { window.FXVIB.vibrate(12); return; }
      if (navigator.vibrate) navigator.vibrate(12);
    } catch (e) {}
  }

  // ---- buttons ----
  const buttons = []; // {kiko, repeat, el}
  KEYS.forEach(function (k) {
    const el = document.createElement('div');
    el.className = 'key' + (k.w >= 64 ? ' square' : '');
    el.style.left = ((k.x - BODY.x) / BODY.w * 100) + '%';
    el.style.top = ((k.y - BODY.y) / BODY.h * 100) + '%';
    el.style.width = (k.w / BODY.w * 100) + '%';
    el.style.height = (k.h / BODY.h * 100) + '%';
    el.dataset.kiko = k.kiko;
    stage.appendChild(el);
    buttons.push({ kiko: k.kiko, repeat: k.repeat, el: el });
  });

  // keyboard shortcuts (desktop use): KeyboardEvent.code -> calculator kiko, keyed by the physical key
  // (the skin labels in keys.js are unreliable: several keys share the placeholder label "[0]")
  const keyMap = {
    'Digit0': 100, 'Digit1': 0, 'Digit2': 16, 'Digit3': 32, 'Digit4': 1,
    'Digit5': 17, 'Digit6': 33, 'Digit7': 2, 'Digit8': 18, 'Digit9': 34,
    'Numpad0': 100, 'Numpad1': 0, 'Numpad2': 16, 'Numpad3': 32, 'Numpad4': 1,
    'Numpad5': 17, 'Numpad6': 33, 'Numpad7': 2, 'Numpad8': 18, 'Numpad9': 34,
    'Period': 99, 'NumpadDecimal': 99,
    'Equal': 48, 'NumpadAdd': 48,          // + (the unshifted = key gives '+')
    'Minus': 64, 'NumpadSubtract': 64,     // -
    'Slash': 65, 'NumpadDivide': 65,       // /
    'NumpadMultiply': 49,
    'Enter': 96, 'NumpadEnter': 96,        // EXE
    'Escape': 66,                          // AC
    'Backspace': 50, 'Delete': 50,        // DEL
    'ArrowUp': 55, 'ArrowDown': 53, 'ArrowLeft': 38, 'ArrowRight': 70,
    'BracketLeft': 67, 'BracketRight': 83, // ( )
    'KeyQ': 68,                            // x^2
    'KeyR': 36,                            // sqrt
    'KeyE': 52,                            // ^
    'KeyC': 20,                            // d/c
    'KeyS': 97,                            // S<>D
    'KeyX': 4,                             // x
    'KeyL': 84                             // log
  };
  function kikoFromEvent(e) {
    if (e.shiftKey) {
      if (e.code === 'Digit8') return 49;  // *
      if (e.code === 'Digit9') return 67;  // (
      if (e.code === 'Digit0') return 83;  // )
    }
    return keyMap[e.code];
  }

  let Module = null;
  window.__sent = [];
  let send = function () {};
  let ready = false;

  function attach(el, kiko, repeat) {
    let timer = null, delay = null;
    function start(ev) {
      ev.preventDefault();
      if (!ready) return;
      el.classList.add('down');
      try { el.setPointerCapture(ev.pointerId); } catch (e) {}
      buzz();
      send(kiko, 1);
      if (repeat) {
        delay = setTimeout(function () {
          timer = setInterval(function () { send(kiko, 1); }, 90);
        }, 500);
      }
    }
    function stop(ev) {
      if (ev) ev.preventDefault();
      el.classList.remove('down');
      if (delay) { clearTimeout(delay); delay = null; }
      if (timer) { clearInterval(timer); timer = null; }
      if (ready) send(kiko, 0);
    }
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
    el.addEventListener('lostpointercapture', function () { if (el.classList.contains('down')) stop(); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  // map keyboard codes to the matching button element so the visual feedback works
  const elByKiko = new Map();
  buttons.forEach(function (b) { attach(b.el, b.kiko, b.repeat); if (!elByKiko.has(b.kiko)) elByKiko.set(b.kiko, b); });
  const keysDown = new Map(); // KeyboardEvent.code -> kiko sent on keydown (so keyup releases the same key)
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    const kiko = kikoFromEvent(e);
    if (kiko === undefined) return;
    e.preventDefault();
    keysDown.set(e.code, kiko);
    const b = elByKiko.get(kiko);
    if (b) b.el.classList.add('down');
    buzz();
    if (ready) send(kiko, 1);
  });
  window.addEventListener('keyup', function (e) {
    let kiko = keysDown.get(e.code);
    keysDown.delete(e.code);
    if (kiko === undefined) kiko = kikoFromEvent(e);
    if (kiko === undefined) return;
    const b = elByKiko.get(kiko);
    if (b) b.el.classList.remove('down');
    if (ready) send(kiko, 0);
  });

  // ---- emulator ----
  function b64ToBytes(s) {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // The core reports the LCD as 2-bit gray levels in the alpha channel (level * 85) for a 192 x 64 frame; the
  // status strip comes separately as a full-resolution 384 x 16 ink-alpha image (drawn antialiased above the LCD).
  const LCD_LEVELS = [
    [213, 229, 218], // 0: background
    [170, 170, 170], // 1: layer A only (light gray)
    [85, 85, 85],    // 2: layer B only (dark gray)
    [0, 0, 0],       // 3: both layers (black)
  ];
  function drawFrame() {
    const M = Module;
    M._casioemu_core_update_frame();
    const ptr = M._casioemu_core_frame_ptr();
    const w = M._casioemu_core_frame_width(), h = M._casioemu_core_frame_height();
    if (!ptr || w !== 192 || h !== 64) return;
    const heap = M.HEAPU8;
    const d = img.data;
    for (let i = 0, n = 192 * 64; i < n; i++) {
      const a = heap[ptr + i * 4 + 3];
      const c = LCD_LEVELS[(a * 3 + 127) >> 8]; // a = level * 85 -> 0..3
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // status strip: 384 x 16 ink opacity (black ink over the LCD glass colour)
    const sp = M._casioemu_core_status_alpha_ptr(), sl = M._casioemu_core_status_alpha_len();
    if (sp && sl >= 384 * 16) {
      const sd = simg.data;
      for (let i = 0, n = 384 * 16; i < n; i++) {
        sd[i * 4] = 0; sd[i * 4 + 1] = 0; sd[i * 4 + 2] = 0;
        sd[i * 4 + 3] = heap[sp + i];
      }
      sctx.putImageData(simg, 0, 0);
    }
  }

  // ---- persistent RAM: calculator settings (angle unit, display format, ...) live in the battery-backed RAM;
  //      save it to localStorage and restore it on the next start so settings survive closing the app ----
  const RAM_KEY = 'fx999cw.ram.v1';
  function restoreRam(M) {
    try {
      const rlen = M._casioemu_core_persistent_ram_size();
      if (rlen <= 0) return;
      const s = localStorage.getItem(RAM_KEY);
      if (!s) return;
      const bin = atob(s);
      if (bin.length !== rlen) return;
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const p = M._malloc(rlen);
      M.HEAPU8.set(u8, p);
      M._casioemu_core_load_persistent_ram(p, rlen);
      M._free(p);
    } catch (e) { console.warn('restoreRam', e); }
  }
  let ramTimer = null;
  function saveRam() {
    const M = Module;
    if (!M || !ready) return;
    try {
      const rlen = M._casioemu_core_persistent_ram_size();
      if (rlen <= 0) return;
      const p = M._malloc(rlen);
      const rc = M._casioemu_core_save_persistent_ram(p, rlen);
      if (rc === 0) {
        const u8 = M.HEAPU8.subarray(p, p + rlen);
        let s = '';
        for (let i = 0; i < rlen; i += 0x4000) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + 0x4000, rlen)));
        localStorage.setItem(RAM_KEY, btoa(s));
      }
      M._free(p);
    } catch (e) { console.warn('saveRam', e); }
  }
  function startRamAutosave() {
    if (ramTimer) clearInterval(ramTimer);
    ramTimer = setInterval(saveRam, 2000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') saveRam(); });
    window.addEventListener('pagehide', saveRam);
    window.addEventListener('beforeunload', saveRam);
    window.addEventListener('blur', function () { setTimeout(saveRam, 50); });
  }

  function boot() {
    const M = Module;
    const rom = b64ToBytes(ROM_B64);
    const rp = M._malloc(rom.length);
    M.HEAPU8.set(rom, rp);
    const rc = M._casioemu_core_init_sim_rom(rp, rom.length, 1, 0, 14, 0);
    M._free(rp);
    if (rc !== 0) { msg.textContent = '初始化失败: ' + rc; return; }
    const name = 'fx999cw_simu8';
    const np = M._malloc(name.length + 1);
    for (let i = 0; i < name.length; i++) M.HEAPU8[np + i] = name.charCodeAt(i);
    M.HEAPU8[np + name.length] = 0;
    M._casioemu_core_set_model_id(np);
    M._free(np);
    restoreRam(M);
    const src = M._casioemu_core_start();
    if (src !== 0) { msg.textContent = '启动失败: ' + src; return; }
    window.__core = M;
    send = function (kiko, pressed) { window.__sent.push([kiko, pressed, Date.now()]); M._casioemu_core_button_event(kiko, pressed ? 1 : 0); };
    ready = true;
    startRamAutosave();
    msg.textContent = '';
    function loop() {
      try { drawFrame(); } catch (e) { console.error(e); }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function whenReady() {
    if (typeof CasioEmuCoreModule !== 'function') { msg.textContent = '核心加载失败'; return; }
    CasioEmuCoreModule({
      locateFile: function (f) { return 'assets/' + f; },
      print: function () { console.log.apply(console, ['[core]'].concat([].slice.call(arguments))); },
      printErr: function () { console.error.apply(console, ['[core]'].concat([].slice.call(arguments))); }
    }).then(function (m) {
      fxlog('module ready');
      Module = m;
      boot();
    }).catch(function (e) {
      console.error(e);
      msg.textContent = '核心加载失败: ' + e;
    });
  }
  whenReady();
})();