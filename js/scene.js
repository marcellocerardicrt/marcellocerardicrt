/* Scena 3D: grafico a candele in cui la camera vola come in un film */
(function () {
  var cv = document.getElementById('bg3d');
  if (!cv) return;
  function fallback2D() {
    cv.style.display = 'block';
    var ctx = cv.getContext('2d'); if (!ctx) return;
    var RMf = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sd = 21; function r() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
    var C = [], p = 0, i;
    for (i = 0; i < 600; i++) {
      var ph = i % 24, o = p, c;
      if (ph === 0) c = o + (r() > .5 ? 2.4 : -2.4); else if (ph === 2) c = o - 1.2; else if (ph > 2 && ph < 8) c = o + .9 + r() * .5; else c = o + (r() - .48) * 1.4;
      var h = Math.max(o, c) + r() * .9 + .1, l = Math.min(o, c) - r() * .9 - .1; if (ph === 2) l -= 1.4;
      C.push({ o: o, c: c, h: h, l: l, k: ph }); p = c * .985;
    }
    var rowsZ = [0, -9, -20], W2, H2, dpr = Math.min(1.5, devicePixelRatio || 1);
    function rs() { W2 = innerWidth; H2 = innerHeight; cv.width = W2 * dpr; cv.height = H2 * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    rs(); addEventListener('resize', rs);
    var mx2 = 0, tx2 = 0; addEventListener('pointermove', function (e) { tx2 = e.clientX / W2 - .5; }, { passive: true });
    var t1 = performance.now(), sy = 0;
    function priceAt(x) { var k = C[Math.max(0, Math.min(C.length - 1, Math.round(x / 1.15)))]; return (k.o + k.c) / 2; }
    function draw(now) {
      var t = RMf ? 4 : (now - t1) / 1000; mx2 += (tx2 - mx2) * .05;
      var camX = 6 + ((t * 1.6 + scrollY * .035) % 600), f = Math.min(W2, H2) * 1.6;
      sy += (priceAt(camX + 10) - sy) * .05;
      var cy = sy + 1.6, cz = 6.2, ox = W2 > 900 ? W2 * .78 : W2 * .62, oy = W2 > 900 ? H2 * .55 : H2 * .32;
      function P(x, y, z) { var dx = x - (camX - 3 + mx2 * 3), dz = cz - z, d = dx; return d < .5 ? null : [ox + (-(dz) / d) * f * .9 + (dx - 14) * 0, oy - (y - cy) / d * f]; }
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W2, H2);
      var items = [];
      rowsZ.forEach(function (z, ri) {
        for (var j = Math.floor(camX / 1.15); j < Math.floor(camX / 1.15) + 70; j++) {
          if (j < 0 || j >= C.length) continue;
          var x = j * 1.15, k = C[(j + ri * 97) % C.length], d = x - (camX - 3);
          if (d < 1) continue;
          items.push({ x: x, z: z, k: k, d: d + ri * 6, a: [1, .7, .45][ri] });
        }
      });
      items.sort(function (a, b) { return b.d - a.d; });
      items.forEach(function (it) {
        var k = it.k, x = it.x, z = it.z, fog = Math.min(1, Math.exp(-it.d * .022) * it.a * 1.25);
        var sig = k.k === 0 || k.k === 2 || (k.k > 2 && k.k < 8), up = k.c >= k.o;
        var col = k.k === 0 ? '255,255,255' : k.k === 2 ? '255,59,74' : sig ? '61,220,151' : up ? '190,196,194' : '70,70,70';
        var top = Math.max(k.o, k.c), bot = Math.min(k.o, k.c); if (top - bot < .08) top = bot + .08;
        var a = P(x - .31, top, z + .31), b = P(x + .31, top, z + .31), c = P(x + .31, bot, z + .31), d = P(x - .31, bot, z + .31);
        var a2 = P(x - .31, top, z - .31), b2 = P(x + .31, top, z - .31), c2 = P(x + .31, bot, z - .31);
        if (!a || !b || !c || !d || !a2 || !b2 || !c2) return;
        var wh = P(x, k.h, z), wl = P(x, k.l, z);
        if (wh && wl) { ctx.strokeStyle = 'rgba(255,255,255,' + (.35 * fog) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wh[0], wh[1]); ctx.lineTo(wl[0], wl[1]); ctx.stroke(); }
        if (sig) { ctx.shadowColor = 'rgba(' + col + ',' + (.8 * fog) + ')'; ctx.shadowBlur = 24; }
        ctx.fillStyle = 'rgba(' + col + ',' + (.55 * fog) + ')'; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(c[0], c[1]); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (.75 * fog) + ')'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(b[0], b[1]); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (.9 * fog) + ')'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill();
        ctx.shadowBlur = 0;
      });
      if (!RMf) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
    document.documentElement.classList.add('has3d');
  }
  if (!window.THREE) { fallback2D(); return; }
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { renderer = null; }
  if (!renderer || !renderer.getContext()) { var nc = cv.cloneNode(); cv.parentNode.replaceChild(nc, cv); cv = nc; fallback2D(); return; }
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 1);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.03);
  var cam = new THREE.PerspectiveCamera(48, 1, 0.1, 200);

  // luci
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  var rim = new THREE.DirectionalLight(0x9fffd5, 1.6); rim.position.set(20, 6, -30); scene.add(rim);
  var key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-6, 12, 10); scene.add(key);
  var glow = new THREE.PointLight(0x3ddc97, 2.4, 40, 2); scene.add(glow);
  var warm = new THREE.PointLight(0xffc93c, 1.2, 30, 2); scene.add(warm);

  // serie di prezzi pseudo-casuale con range e sweep
  var seed = 21; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function series(n, drift) {
    var out = [], p = 0, i;
    for (i = 0; i < n; i++) {
      var phase = i % 24, o = p, c;
      if (phase === 0) c = o + (rnd() > .5 ? 2.4 : -2.4);          // candela di range
      else if (phase === 2) c = o - 1.2;                           // sweep
      else if (phase > 2 && phase < 8) c = o + 0.9 + rnd() * .5;  // distribuzione
      else c = o + (rnd() - .5 + drift) * 1.4;
      var h = Math.max(o, c) + rnd() * .9 + .1, l = Math.min(o, c) - rnd() * .9 - .1;
      if (phase === 2) l -= 1.4;
      out.push({ o: o, c: c, h: h, l: l, k: phase });
      p = c * .985;
    }
    return out;
  }
  var N = 420, GAP = 1.15;
  var rows = [{ z: 0, s: series(N, .02), a: 1 }, { z: -9, s: series(N, -.01), a: .75 }, { z: -20, s: series(N, .0), a: .5 }, { z: 16, s: series(N, .01), a: .4 }];

  var box = new THREE.BoxGeometry(1, 1, 1);
  var green = new THREE.Color(0x3ddc97), white = new THREE.Color(0xffffff), grey = new THREE.Color(0x3a3a3a), red = new THREE.Color(0xff3b4a), soft = new THREE.Color(0xbfc4c2);
  var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  // texture morbida per il bagliore
  var gc = document.createElement('canvas'); gc.width = gc.height = 64; var gx = gc.getContext('2d');
  var gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64); var glowTex = new THREE.CanvasTexture(gc);
  rows.forEach(function (r) {
    var lit = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ metalness: .55, roughness: .22 }), N);
    var neon = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ toneMapped: false }), N);
    var wicks = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45 * r.a }), N);
    var nl = 0, nn = 0, hide = new THREE.Matrix4().makeScale(0, 0, 0);
    r.s.forEach(function (k, i) {
      var x = i * GAP, up = k.c >= k.o, hgt = Math.max(.08, Math.abs(k.c - k.o));
      v.set(x, (k.o + k.c) / 2, r.z); sc.set(.62, hgt, .62); m4.compose(v, q, sc);
      var signal = k.k === 0 || k.k === 2 || (k.k > 2 && k.k < 8);
      if (signal) {
        var col = k.k === 0 ? white : (k.k === 2 ? red : green);
        neon.setMatrixAt(nn, m4); neon.setColorAt(nn, col.clone().multiplyScalar(r.a)); nn++;
        if (r.a > .7 && (k.k === 0 || k.k === 2 || (k.k > 2 && k.k < 8))) {
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: k.k === 0 ? .22 : .42, blending: THREE.AdditiveBlending, depthWrite: false }));
          sp.position.set(x, (k.o + k.c) / 2, r.z); sp.scale.set(3.2, hgt + 3, 1); scene.add(sp);
        }
      } else {
        lit.setMatrixAt(nl, m4); lit.setColorAt(nl, (up ? soft : grey).clone().multiplyScalar(r.a)); nl++;
      }
      v.set(x, (k.h + k.l) / 2, r.z); sc.set(.05, k.h - k.l, .05); m4.compose(v, q, sc); wicks.setMatrixAt(i, m4);
    });
    lit.count = nl; neon.count = nn;
    lit.instanceColor.needsUpdate = true; neon.instanceColor.needsUpdate = true;
    scene.add(lit); scene.add(neon); scene.add(wicks);
  });

  // piani di range trasparenti sulla fila principale
  var front = rows[0].s, planeMat = new THREE.MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false });
  var lineMat = new THREE.LineDashedMaterial({ color: 0x3ddc97, dashSize: .35, gapSize: .25, transparent: true, opacity: .8 });
  for (var i = 0; i < N; i += 24) {
    var k = front[i], hi = k.h, lo = k.l, w = GAP * 9;
    var pl = new THREE.Mesh(new THREE.PlaneGeometry(w, hi - lo), planeMat); pl.position.set(i * GAP + w / 2 - .4, (hi + lo) / 2, -.01); scene.add(pl);
    [hi, lo].forEach(function (y) {
      var g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(i * GAP - .4, y, 0), new THREE.Vector3(i * GAP - .4 + w, y, 0)]);
      var ln = new THREE.Line(g, lineMat); ln.computeLineDistances(); scene.add(ln);
    });
  }

  // pavimento a griglia
  var grid = new THREE.GridHelper(N * GAP * 1.2, 260, 0x134a33, 0x0b2a1d);
  grid.position.set(N * GAP / 2, -9, -6); scene.add(grid);

  // polvere luminosa
  var P = 1400, pos = new Float32Array(P * 3);
  for (i = 0; i < P; i++) { pos[i * 3] = rnd() * N * GAP; pos[i * 3 + 1] = rnd() * 26 - 10; pos[i * 3 + 2] = rnd() * 50 - 34; }
  var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  var dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x9fffd5, size: .06, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // altezza della fila principale per seguire il prezzo
  function priceAt(x) { var i = Math.max(0, Math.min(N - 1, Math.round(x / GAP))); var k = front[i]; return (k.o + k.c) / 2; }

  var W = 0, H = 0;
  function size() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < 700 ? 62 : 48; if (W > 900) cam.setViewOffset(W, H, -W * .22, 0, W, H); else cam.setViewOffset(W, H, -W * .05, H * .2, W, H); cam.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);

  var mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', function (e) { tx = e.clientX / W - .5; ty = e.clientY / H - .5; }, { passive: true });
  var scrollT = 0; addEventListener('scroll', function () { scrollT = scrollY; }, { passive: true });

  var t0 = performance.now(), smoothY = priceAt(10), run = true, camX = 0;
  document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) requestAnimationFrame(frame); });
  var L = N * GAP - 40;
  function frame(now) {
    var t = RM ? 4 : (now - t0) / 1000;
    mx += (tx - mx) * .04; my += (ty - my) * .04;
    var target = 6 + t * 1.6 + scrollT * .035;
    camX += (target - camX) * .08;
    var x = 6 + ((camX - 6) % L);
    smoothY += (priceAt(x + 10) - smoothY) * .03;
    var intro = RM ? 1 : Math.min(1, t / 3.2), ease = 1 - Math.pow(1 - intro, 3);
    cam.position.set(x - 3 + mx * 3, smoothY + 1.4 + (1 - ease) * 10 - my * 2 + Math.sin(t * .3) * .4, 6.2 + (1 - ease) * 14 + mx * 1.5);
    cam.lookAt(x + 14, smoothY + 1 + Math.sin(t * .2) * .5, -2.5);
    cam.rotation.z += Math.sin(t * .25) * .015;
    glow.position.set(x + 8, smoothY + 4, 3);
    warm.position.set(x + 20, smoothY + 6, -12);
    dust.rotation.x = Math.sin(t * .05) * .02;
    renderer.render(scene, cam);
    if (!RM && run) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.documentElement.classList.add('has3d');
})();
