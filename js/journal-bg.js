/* Sfondi animati del journal: viola, money, oro, night drive, foto personale */
(function () {
  'use strict';
  var KEY = 'mcj_bg', PKEY = 'mcj_bgphoto';
  var THEMES = [
    { id: 'viola', name: 'Viola', sw: 'radial-gradient(circle at 30% 30%,#a855f7,#2a0d55 70%)' },
    { id: 'money', name: 'Money', sw: 'linear-gradient(135deg,#0b2a17,#2f7a47 55%,#d4af37)' },
    { id: 'oro', name: 'Oro', sw: 'radial-gradient(circle at 40% 35%,#ffe29a,#b8862b 45%,#1a1206 80%)' },
    { id: 'notte', name: 'Night drive', sw: 'linear-gradient(180deg,#1a0633,#ff2d55 70%,#ffb199)' },
    { id: 'p-soldi', name: 'Soldi', img: 'soldi' },
    { id: 'p-contanti', name: 'Contanti', img: 'contanti' },
    { id: 'p-ufficio', name: 'Ufficio', img: 'ufficio' },
    { id: 'p-jet', name: 'Jet e 911', img: 'jet' },
    { id: 'p-lambo', name: 'Lambo', img: 'lambo' },
    { id: 'p-porsche', name: 'Porsche', img: 'porsche' },
    { id: 'foto', name: 'La tua foto', sw: '' }
  ];
  var IMGDIR = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/js\/journal-bg\.js.*$/, '') : '../') + 'img/bg/';
  function themeOf(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return null; }
  var store; try { localStorage.setItem('mcj_t', '1'); store = localStorage; } catch (e) { var M = {}; store = { getItem: function (k) { return M[k] || null; }, setItem: function (k, v) { M[k] = v; }, removeItem: function (k) { delete M[k]; } }; }
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = document.createElement('canvas'), ctx = cv.getContext('2d'), raf = 0, theme = null, W = 0, H = 0, dpr = Math.min(1.5, devicePixelRatio || 1), items = [];
  cv.className = 'bgc'; cv.setAttribute('aria-hidden', 'true');
  var photo = document.createElement('div'); photo.className = 'bgphoto'; photo.setAttribute('aria-hidden', 'true'); photo.innerHTML = '<div class="bgimg"></div>';
  document.body.prepend(photo); document.body.prepend(cv);
  function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  addEventListener('resize', function () { size(); if (theme) seed(theme); });
  size();
  var R = function (a, b) { return a + Math.random() * (b - a); };

  function seed(t) {
    items = [];
    var n, i;
    if (t === 'money') {
      n = Math.round(Math.min(46, W * H / 32000));
      for (i = 0; i < n; i++) items.push({ k: Math.random() < .62 ? 'bill' : 'coin', x: R(0, W), y: R(-H, H), s: R(.55, 1.15), vy: R(28, 70), vx: R(-12, 12), a: R(0, 6.28), va: R(-1.2, 1.2), f: R(0, 6.28), vf: R(1, 3) });
    } else if (t === 'oro') {
      n = Math.round(Math.min(140, W * H / 9000));
      for (i = 0; i < n; i++) items.push({ x: R(0, W), y: R(0, H), r: R(.6, 2.6), vy: R(-18, -4), vx: R(-6, 6), tw: R(0, 6.28) });
    } else if (t === 'notte') {
      for (i = 0; i < 60; i++) items.push({ k: 'trail', side: Math.random() < .5 ? -1 : 1, z: R(0, 1), v: R(.25, .6), red: Math.random() < .5 });
      items.bld = []; var x = 0; while (x < W) { var w = R(30, 90); items.bld.push({ x: x, w: w, h: R(.08, .32) * H, win: Math.random() }); x += w + R(2, 10); }
    }
  }
  function bill(x, y, s, a, f) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(Math.max(.08, Math.abs(Math.cos(f))) * s, s);
    var w = 150, h = 64;
    var g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#1f5a35'); g.addColorStop(.5, '#4f9a63'); g.addColorStop(1, '#2b6e43');
    ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(220,255,225,.55)'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
    ctx.fillStyle = 'rgba(15,55,30,.65)'; ctx.beginPath(); ctx.ellipse(0, 0, 20, 24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9ffe2'; ctx.font = '700 24px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1);
    ctx.font = '700 13px Inter, sans-serif'; ctx.fillText('100', -w / 2 + 22, -h / 2 + 16); ctx.fillText('100', w / 2 - 22, h / 2 - 15);
    ctx.restore();
  }
  function coin(x, y, s, f) {
    ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(.1, Math.abs(Math.cos(f))) * s, s);
    var g = ctx.createRadialGradient(-8, -8, 2, 0, 0, 26); g.addColorStop(0, '#fff3c4'); g.addColorStop(.45, '#e9b949'); g.addColorStop(1, '#8a5a12');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,190,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.stroke();
    ctx.fillStyle = '#7a4d0c'; ctx.font = '800 20px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1);
    ctx.restore();
  }
  var last = 0;
  function frame(now) {
    var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; if (RM) dt *= .35;
    var t = now / 1000;
    if (theme === 'money') {
      var g = ctx.createRadialGradient(W * .7, H * .2, 0, W * .5, H * .5, Math.max(W, H)); g.addColorStop(0, '#0f3d22'); g.addColorStop(.5, '#06180d'); g.addColorStop(1, '#020804');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var gl = ctx.createRadialGradient(W * .8, H * .1, 0, W * .8, H * .1, H * .8); gl.addColorStop(0, 'rgba(212,175,55,.28)'); gl.addColorStop(1, 'rgba(212,175,55,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      items.sort(function (a, b) { return a.s - b.s; });
      items.forEach(function (p) {
        p.y += p.vy * dt * p.s; p.x += (p.vx + Math.sin(t + p.f) * 18) * dt; p.a += p.va * dt * .4; p.f += p.vf * dt;
        if (p.y > H + 90) { p.y = -90; p.x = R(0, W); }
        ctx.globalAlpha = .35 + p.s * .45;
        p.k === 'bill' ? bill(p.x, p.y, p.s, p.a, p.f) : coin(p.x, p.y, p.s * .9, p.f);
      });
      ctx.globalAlpha = 1;
    } else if (theme === 'oro') {
      var g2 = ctx.createRadialGradient(W * .5, H * .35, 0, W * .5, H * .5, Math.max(W, H) * .8); g2.addColorStop(0, '#3a2a0c'); g2.addColorStop(.45, '#140d04'); g2.addColorStop(1, '#050301');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      for (var k = 0; k < 3; k++) {
        var cx = W * (.25 + .25 * k) + Math.sin(t * .2 + k * 2) * W * .12, cy = H * (.3 + .2 * Math.cos(t * .15 + k));
        var gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .35); gg.addColorStop(0, 'rgba(255,200,90,.22)'); gg.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
      }
      ctx.save(); ctx.globalAlpha = .18; ctx.strokeStyle = '#ffd77a'; ctx.lineWidth = 1;
      for (var w = 0; w < 5; w++) { ctx.beginPath(); for (var x = 0; x <= W; x += 20) { var y = H * (.55 + w * .08) + Math.sin(x / 180 + t * .6 + w) * 30; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      ctx.restore();
      items.forEach(function (p) {
        p.y += p.vy * dt; p.x += p.vx * dt; p.tw += dt * 3; if (p.y < -5) { p.y = H + 5; p.x = R(0, W); }
        var a = .4 + Math.sin(p.tw) * .4; ctx.fillStyle = 'rgba(255,220,130,' + a + ')'; ctx.shadowColor = '#ffcc66'; ctx.shadowBlur = p.r * 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      });
      ctx.shadowBlur = 0;
    } else if (theme === 'notte') {
      var hz = H * .55, sky = ctx.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#05010d'); sky.addColorStop(.7, '#2a0a45'); sky.addColorStop(1, '#ff2d6f');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz);
      var sun = ctx.createRadialGradient(W / 2, hz, 0, W / 2, hz, H * .45); sun.addColorStop(0, 'rgba(255,120,90,.85)'); sun.addColorStop(.3, 'rgba(255,45,111,.35)'); sun.addColorStop(1, 'rgba(255,45,111,0)'); ctx.fillStyle = sun; ctx.fillRect(0, 0, W, hz);
      items.bld.forEach(function (b, i) {
        ctx.fillStyle = '#0a0314'; ctx.fillRect(b.x, hz - b.h, b.w, b.h);
        ctx.fillStyle = 'rgba(255,190,120,.55)';
        for (var yy = hz - b.h + 8; yy < hz - 6; yy += 10) for (var xx = b.x + 5; xx < b.x + b.w - 5; xx += 9) if (((xx * 7 + yy * 13 + i) % 11) / 11 < b.win * .5) ctx.fillRect(xx, yy, 3, 4);
      });
      var gr = ctx.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, '#12051f'); gr.addColorStop(1, '#030008'); ctx.fillStyle = gr; ctx.fillRect(0, hz, W, H - hz);
      ctx.strokeStyle = 'rgba(255,60,140,.35)'; ctx.lineWidth = 1;
      for (var gx = -12; gx <= 12; gx++) { ctx.beginPath(); ctx.moveTo(W / 2 + gx * 8, hz); ctx.lineTo(W / 2 + gx * W * .16, H); ctx.stroke(); }
      var off = (t * .9) % 1;
      for (var gz = 0; gz < 14; gz++) { var zz = (gz + off) / 14, yl = hz + (H - hz) * zz * zz; ctx.globalAlpha = zz; ctx.beginPath(); ctx.moveTo(0, yl); ctx.lineTo(W, yl); ctx.stroke(); }
      ctx.globalAlpha = 1;
      items.forEach(function (p) {
        if (p.k !== 'trail') return;
        p.z += p.v * dt; if (p.z > 1) { p.z = 0; p.red = Math.random() < .5; }
        var z1 = p.z, z0 = Math.max(0, p.z - .08), y0 = hz + (H - hz) * z0 * z0, y1 = hz + (H - hz) * z1 * z1, xo = p.side * (W * .02 + z1 * W * .35), xo0 = p.side * (W * .02 + z0 * W * .35);
        ctx.strokeStyle = p.red ? 'rgba(255,50,80,' + (z1 * .9) + ')' : 'rgba(255,240,220,' + (z1 * .9) + ')'; ctx.lineWidth = 1 + z1 * 4; ctx.shadowColor = p.red ? '#ff2d55' : '#fff'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(W / 2 + xo0, y0); ctx.lineTo(W / 2 + xo, y1); ctx.stroke();
      });
      ctx.shadowBlur = 0;
    }
    raf = requestAnimationFrame(frame);
  }
  function apply(id) {
    if (!THEMES.some(function (t) { return t.id === id; })) id = 'viola';
    if (id === 'foto' && !store.getItem(PKEY)) id = 'viola';
    theme = id; store.setItem(KEY, id);
    cancelAnimationFrame(raf); last = 0;
    document.body.dataset.bg = id.indexOf('p-') === 0 ? 'foto' : id;
    cv.style.display = (id === 'money' || id === 'oro' || id === 'notte') ? 'block' : 'none';
    var T = themeOf(id), src = id === 'foto' ? store.getItem(PKEY) : (T.img ? IMGDIR + T.img + '.jpg' : '');
    photo.style.display = src ? 'block' : 'none';
    if (src) {
      photo.style.setProperty('--img', 'url("' + src + '")'); photo.classList.remove('tall');
      var probe = new Image(); probe.onload = function () { photo.classList.toggle('tall', probe.height > probe.width * 1.1); }; probe.src = src;
    }
    if (cv.style.display === 'block') { seed(id); raf = requestAnimationFrame(frame); }
    document.querySelectorAll('.bgpick button[data-bg]').forEach(function (b) { b.classList.toggle('on', b.dataset.bg === id); });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) cancelAnimationFrame(raf); else if (cv.style.display === 'block') { last = 0; raf = requestAnimationFrame(frame); } });

  function shrink(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, 1920 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .82)); };
      img.onerror = function () { rej(new Error('Immagine non valida')); }; img.src = u;
    });
  }
  /* pannello di scelta */
  function picker(btn) {
    var pop = document.createElement('div'); pop.className = 'bgpick'; pop.hidden = true;
    pop.innerHTML = '<div class="bgpick-h">Scegli lo sfondo</div><div class="bgpick-g">' + THEMES.map(function (t) {
      return '<button type="button" data-bg="' + t.id + '"><i style="' + (t.img ? 'background:url(' + IMGDIR + t.img + '-t.jpg) center/cover' : t.sw ? 'background:' + t.sw : '') + '"' + (t.id === 'foto' ? ' class="ph"' : '') + '></i><span>' + t.name + '</span></button>';
    }).join('') + '</div><label class="btn btn-o btn-s bgpick-up"><input type="file" accept="image/*" hidden>Carica una tua foto</label><p class="bgpick-n">La foto resta salvata su questo dispositivo.</p>';
    document.body.appendChild(pop);
    function place() { var r = btn.getBoundingClientRect(); pop.style.top = (r.bottom + 10) + 'px'; pop.style.right = Math.max(10, innerWidth - r.right) + 'px'; }
    btn.addEventListener('click', function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; if (!pop.hidden) { place(); paintPhoto(); } });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target)) pop.hidden = true; });
    addEventListener('resize', function () { if (!pop.hidden) place(); });
    pop.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-bg]'); if (!b) return;
      if (b.dataset.bg === 'foto' && !store.getItem(PKEY)) { pop.querySelector('input[type=file]').click(); return; }
      apply(b.dataset.bg);
    });
    pop.querySelector('input[type=file]').addEventListener('change', async function (e) {
      var f = e.target.files[0]; if (!f) return;
      try { var d = await shrink(f); store.setItem(PKEY, d); apply('foto'); paintPhoto(); }
      catch (err) { alert(/quota/i.test(err.name + err.message) ? 'La foto è troppo grande per essere salvata su questo dispositivo.' : err.message); }
      e.target.value = '';
    });
    function paintPhoto() { var i = pop.querySelector('i.ph'), p = store.getItem(PKEY); if (i) { i.style.backgroundImage = p ? 'url("' + p + '")' : ''; i.style.backgroundSize = 'cover'; i.innerHTML = p ? '' : '+'; } }
    apply(theme);
  }
  apply(store.getItem(KEY) || 'viola');
  window.JournalBG = { apply: apply, picker: picker };
})();
