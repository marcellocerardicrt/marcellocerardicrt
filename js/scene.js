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
    var rowsZ = [0, -8, -18], RA = [1, .62, .38], W2, H2, dpr = Math.min(1.5, devicePixelRatio || 1);
    function rs() { W2 = innerWidth; H2 = innerHeight; cv.width = W2 * dpr; cv.height = H2 * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    rs(); addEventListener('resize', rs);
    var mx2 = 0, tx2 = 0; addEventListener('pointermove', function (e) { tx2 = e.clientX / W2 - .5; }, { passive: true });
    var glowC = {}; ['255,255,255', '255,59,74', '61,220,151'].forEach(function (c) { var g = document.createElement('canvas'); g.width = g.height = 128; var x = g.getContext('2d'), rg = x.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(' + c + ',.9)'); rg.addColorStop(.4, 'rgba(' + c + ',.3)'); rg.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = rg; x.fillRect(0, 0, 128, 128); glowC[c] = g; });
    var t1 = performance.now(), sy = null, NC = C.length, SPAN = NC * 1.15;
    function kAt(j, ri) { j = ((j % NC) + NC) % NC; return C[(j + ri * 97) % NC]; }
    function priceAt(x) { var k = kAt(Math.round(x / 1.15), 0); return (k.o + k.c) / 2; }
    function draw(now) {
      var t = (now - t1) / 1000; mx2 += (tx2 - mx2) * .05;
      var camX = 6 + t * (RMf ? 1.4 : 3.2) + scrollY * .02;
      var tgt = priceAt(camX + 4); if (sy === null) sy = tgt; sy += (tgt - sy) * .03;
      var mob = W2 < 900, f = (mob ? H2 * .9 : Math.min(W2, H2) * 1.25);
      var cx = camX - 5 + mx2 * 2, cy = sy + 2.4 + Math.sin(t * .4) * .5, cz = 13 + Math.sin(t * .15) * 1.2;
      var th = .32 + Math.sin(t * .1) * .05, ct = Math.cos(th), st = Math.sin(th);
      var ox = mob ? W2 * .5 : W2 * .5, oy = mob ? H2 * .42 : H2 * .52;
      function P(x, y, z) {
        var dx = x - cx, D = cz - z, dep = D * ct + dx * st; if (dep < .6) return null;
        var xr = dx * ct - D * st; return [ox + xr / dep * f, oy - (y - cy) / dep * f, dep];
      }
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W2, H2);
      // griglia del pavimento che scorre
      ctx.lineWidth = 1;
      var gy = sy - 7;
      for (var gx = Math.floor((camX - 20) / 3) * 3; gx < camX + 60; gx += 3) {
        var g1 = P(gx, gy, 10), g2 = P(gx, gy, -40); if (!g1 || !g2) continue;
        ctx.strokeStyle = 'rgba(61,220,151,.10)'; ctx.beginPath(); ctx.moveTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]); ctx.stroke();
      }
      for (var gz = 10; gz > -40; gz -= 3) {
        var h1 = P(camX - 20, gy, gz), h2 = P(camX + 60, gy, gz); if (!h1 || !h2) continue;
        ctx.strokeStyle = 'rgba(61,220,151,' + (.10 * Math.max(0, 1 - (10 - gz) / 50)) + ')'; ctx.beginPath(); ctx.moveTo(h1[0], h1[1]); ctx.lineTo(h2[0], h2[1]); ctx.stroke();
      }
      var items = [], j0 = Math.floor((camX - 26) / 1.15), edge = camX + 36;
      rowsZ.forEach(function (z, ri) {
        for (var j = j0; j < j0 + 80; j++) {
          var x = j * 1.15, k = kAt(j, ri), pp = P(x, 0, z); if (!pp) continue;
          items.push({ x: x, z: z, k: k, d: pp[2], a: RA[ri], g: Math.max(0, Math.min(1, (edge - x) / 5)) });
        }
      });
      items.sort(function (a, b) { return b.d - a.d; });
      items.forEach(function (it) {
        var k = it.k, x = it.x, z = it.z, fog = Math.min(1, Math.exp(-it.d * .028) * it.a * 1.5) * it.g;
        if (fog < .02) return;
        var sig = k.k === 0 || k.k === 2 || (k.k > 2 && k.k < 8), up = k.c >= k.o;
        var col = k.k === 0 ? '255,255,255' : k.k === 2 ? '255,59,74' : sig ? '61,220,151' : up ? '190,196,194' : '90,90,90';
        var mid = (k.o + k.c) / 2, gs = it.g;
        var top = mid + (Math.max(k.o, k.c) - mid) * gs, bot = mid - (mid - Math.min(k.o, k.c)) * gs; if (top - bot < .08) top = bot + .08;
        var w = .31, a = P(x - w, top, z + w), b = P(x + w, top, z + w), c = P(x + w, bot, z + w), d = P(x - w, bot, z + w);
        var a2 = P(x - w, top, z - w), b2 = P(x + w, top, z - w), d2 = P(x - w, bot, z - w);
        if (!a || !b || !c || !d || !a2 || !b2 || !d2) return;
        var wh = P(x, mid + (k.h - mid) * gs, z), wl = P(x, mid - (mid - k.l) * gs, z);
        if (wh && wl) { ctx.strokeStyle = 'rgba(255,255,255,' + (.4 * fog) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(wh[0], wh[1]); ctx.lineTo(wl[0], wl[1]); ctx.stroke(); }
        if (sig && glowC[col]) { var gc0 = P(x, mid, z); if (gc0) { var gsz = Math.max(30, (Math.abs(a[1] - d[1]) + 40) * 1.4); ctx.globalAlpha = .55 * fog; ctx.drawImage(glowC[col], gc0[0] - gsz * .6, gc0[1] - gsz * .5, gsz * 1.2, gsz); ctx.globalAlpha = 1; } }
        ctx.fillStyle = 'rgba(' + col + ',' + (.45 * fog) + ')'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(d2[0], d2[1]); ctx.lineTo(d[0], d[1]); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (.7 * fog) + ')'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(b[0], b[1]); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (.92 * fog) + ')'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill();
        // linee tratteggiate del range sulla fila principale
        if (k.k === 0 && z === 0) {
          ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(61,220,151,' + (.75 * fog) + ')'; ctx.lineWidth = 1.2;
          [k.h, k.l].forEach(function (yy) { var l1 = P(x - .4, yy, z), l2 = P(x - .4 + 10.3, yy, z); if (l1 && l2) { ctx.beginPath(); ctx.moveTo(l1[0], l1[1]); ctx.lineTo(l2[0], l2[1]); ctx.stroke(); } });
          ctx.setLineDash([]);
        }
      });
      requestAnimationFrame(draw);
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
  var PR = Math.min(2, Math.max(1.5, devicePixelRatio || 1)), PRmin = Math.min(1, devicePixelRatio || 1);
  PR = Math.max(PRmin, Math.min(PR, Math.sqrt(4.7e6 / (innerWidth * innerHeight))));
  renderer.setPixelRatio(PR);
  renderer.setClearColor(0x000000, 1);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.026);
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
  var N = 900, GAP = 1.15;
  var rows = [{ z: 0, s: series(N, .02), a: 1 }, { z: -9, s: series(N, -.01), a: .75 }, { z: -20, s: series(N, .0), a: .5 }, { z: -34, s: series(N, .01), a: .35 }];

  var box = new THREE.BoxGeometry(1, 1, 1);
  var green = new THREE.Color(0x3ddc97), white = new THREE.Color(0xffffff), grey = new THREE.Color(0x3a3a3a), red = new THREE.Color(0xff3b4a), soft = new THREE.Color(0xbfc4c2);
  var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  // texture morbida per il bagliore
  var gc = document.createElement('canvas'); gc.width = gc.height = 256; var gx = gc.getContext('2d');
  var gr = gx.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  gx.fillStyle = gr; gx.fillRect(0, 0, 256, 256); var glowTex = new THREE.CanvasTexture(gc); glowTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  var GL_MAX = 2000, glowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), GL_MAX), ng = 0;
  glowMesh.frustumCulled = false;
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
          if (ng < GL_MAX) { v.set(x, (k.o + k.c) / 2, r.z + .4); sc.set(3.2, hgt + 3, 1); m4.compose(v, q, sc); glowMesh.setMatrixAt(ng, m4); glowMesh.setColorAt(ng, col.clone().multiplyScalar(k.k === 0 ? .22 : .42)); ng++; }
        }
      } else {
        lit.setMatrixAt(nl, m4); lit.setColorAt(nl, (up ? soft : grey).clone().multiplyScalar(r.a)); nl++;
      }
      v.set(x, (k.h + k.l) / 2, r.z); sc.set(.05, k.h - k.l, .05); m4.compose(v, q, sc); wicks.setMatrixAt(i, m4);
    });
    lit.count = nl; neon.count = nn; lit.frustumCulled = neon.frustumCulled = wicks.frustumCulled = false;
    lit.instanceColor.needsUpdate = true; neon.instanceColor.needsUpdate = true;
    scene.add(lit); scene.add(neon); scene.add(wicks);
  });
  glowMesh.count = ng; glowMesh.instanceColor.needsUpdate = true; scene.add(glowMesh);

  // piani di range trasparenti sulla fila principale
  var front = rows[0].s, planeMat = new THREE.MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false });
  var lineMat = new THREE.LineDashedMaterial({ color: 0x3ddc97, dashSize: .35, gapSize: .25, transparent: true, opacity: .8 });
  var NR = Math.ceil(N / 24), planes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), planeMat, NR), lpts = [];
  planes.frustumCulled = false;
  for (var i = 0, pi = 0; i < N; i += 24, pi++) {
    var k = front[i], hi = k.h, lo = k.l, w = GAP * 9;
    v.set(i * GAP + w / 2 - .4, (hi + lo) / 2, -.01); sc.set(w, hi - lo, 1); m4.compose(v, q, sc); planes.setMatrixAt(pi, m4);
    [hi, lo].forEach(function (y) { lpts.push(new THREE.Vector3(i * GAP - .4, y, 0), new THREE.Vector3(i * GAP - .4 + w, y, 0)); });
  }
  scene.add(planes);
  var lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lpts), lineMat); lines.computeLineDistances(); lines.frustumCulled = false; scene.add(lines);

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
  function size() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < 700 ? 62 : 48; if (W > 900) cam.setViewOffset(W, H, -W * .06, 0, W, H); else cam.setViewOffset(W, H, 0, H * .1, W, H); cam.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);

  var mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', function (e) { tx = e.clientX / W - .5; ty = e.clientY / H - .5; }, { passive: true });
  var scrollT = 0; addEventListener('scroll', function () { scrollT = scrollY; }, { passive: true });

  var t0 = performance.now(), smoothY = priceAt(10), run = true;
  document.addEventListener('visibilitychange', function () { run = !document.hidden; lastNow = 0; fpsT = 0; fpsN = 0; if (run) requestAnimationFrame(frame); });
  var L = N * GAP - 40;
  var fpsN = 0, fpsT = 0, lastNow = 0;
  function frame(now) {
    var t = (now - t0) / 1000;
    if (lastNow) { fpsT += now - lastNow; fpsN++; if (fpsT > 1500) { if (fpsN / fpsT * 1000 < 52 && PR > PRmin) { PR = Math.max(PRmin, PR - .25); renderer.setPixelRatio(PR); size(); } fpsT = 0; fpsN = 0; } }
    lastNow = now;
    mx += (tx - mx) * .04; my += (ty - my) * .04;
    var x = 6 + ((6 + t * (RM ? 1.4 : 3.2) + scrollT * .02 - 6) % L);
    smoothY += (priceAt(x + 4) - smoothY) * .03;
    var intro = Math.min(1, t / 3.2), ease = 1 - Math.pow(1 - intro, 3);
    cam.position.set(x - 6 + mx * 2, smoothY + 2.4 + (1 - ease) * 8 - my * 1.5 + Math.sin(t * .4) * .5, 13 + (1 - ease) * 10 + Math.sin(t * .15) * 1.2);
    cam.lookAt(x + 2 + Math.sin(t * .1) * 1.5, smoothY + .3, -3);
    cam.rotation.z += Math.sin(t * .25) * .012;
    glow.position.set(x + 4, smoothY + 4, 4);
    warm.position.set(x + 16, smoothY + 6, -10);
    dust.rotation.x = Math.sin(t * .05) * .02;
    renderer.render(scene, cam);
    if (run) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.documentElement.classList.add('has3d');
})();
