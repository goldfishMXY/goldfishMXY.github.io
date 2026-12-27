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
  const codeMap = new Map(); // keyboard code -> kiko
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

  // keyboard shortcuts (desktop testing): label -> KeyboardEvent.code
  const labelCodes = {
    '[7]': 'Digit7', '[8]': 'Digit8', '[9]': 'Digit9', '[4]': 'Digit4', '[5]': 'Digit5', '[6]': 'Digit6',
    '[1]': 'Digit1', '[2]': 'Digit2', '[3]': 'Digit3', '[0]': 'Digit0', '[.]': 'Period', '[+]': 'KeyP',
    '[-]': 'KeyM', '[*]': 'KeyX', '[/]': 'Slash', '[(]': 'Digit9', '[)]': 'Digit0', '[EXE]': 'Enter',
    '[AC]': 'Escape', '[DEL]': 'Backspace', '[Left]': 'ArrowLeft', '[Right]': 'ArrowRight',
    '[Up]': 'ArrowUp', '[Down]': 'ArrowDown', '[x^2]': 'KeyQ', '[^]': 'KeyE', '[Square Root]': 'KeyR',
    '[S<>D]': 'KeyS', '[d/c]': 'KeyC'
  };
  KEYS.forEach(function (k) {
    const code = labelCodes[k.label];
    if (code && !codeMap.has(code)) codeMap.set(code, k.kiko);
  });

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
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    const kiko = codeMap.get(e.code);
    if (kiko === undefined) return;
    e.preventDefault();
    const b = elByKiko.get(kiko);
    if (b) b.el.classList.add('down');
    buzz();
    if (ready) send(kiko, 1);
  });
  window.addEventListener('keyup', function (e) {
    const kiko = codeMap.get(e.code);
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
    const src = M._casioemu_core_start();
    if (src !== 0) { msg.textContent = '启动失败: ' + src; return; }
    window.__core = M;
    send = function (kiko, pressed) { window.__sent.push([kiko, pressed, Date.now()]); M._casioemu_core_button_event(kiko, pressed ? 1 : 0); };
    ready = true;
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