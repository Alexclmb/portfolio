/* Snort loader v7: the loading bar is the game's black mirror tray. He HANGS from it, facing the player, hands
 * gripping its edge. He slams his face down onto it, then snorts the powder line on top of the tray left to right.
 * The powder still on the tray IS the progress (no gold fill).
 *
 *   const sn = SnortLoader.mount(document.querySelector('#sn-loader'), { base: '/sniff-assets/loader/' });
 *   sn.setProgress(p)      // 0..1, call it from the existing setProgress()
 *   await sn.complete()    // call it from hideLoader() BEFORE adding .gone: he finishes the line, takes the hit, resolves
 *
 * One canvas draws everything, back to front: his legs (hanging below the tray, straight top hidden by it) -> tray.webp
 * -> him over the far rim (his straight bottom cut rests on the glass's far edge) -> the powder ridge (drawn in code, in
 * front of his nose) -> dust haze and specks. .track only keeps its size in the layout; .fill is hidden.
 */
(function () {
  const INK = '#120E16', POWDER = '#FFFFFF';
  const READY = 450, SLAM = 110, SMASH_HOLD = 300, DAZED = 650;   // intro (ms)

  function mount(root, opts = {}) {
    const base = opts.base || '';
    const mid = root.querySelector('.mid');
    const track = root.querySelector('.track');
    const fill = root.querySelector('.fill');
    if (fill) fill.style.display = 'none';
    root.classList.add('snl-on');
    let wrap = root.querySelector('.snl-guy');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'snl-guy'; wrap.innerHTML = '<canvas></canvas>'; mid.appendChild(wrap); }
    const cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');

    let spec = null, imgs = [], tray = null, lineCv = null, legImgs = [];
    // a missing image rejects `ready`, so the caller can fall back to the plain bar instead of an empty slot
    const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('snort loader: ' + src + ' failed')); im.src = base + src; });
    const ready = fetch(base + 'sprites.json', { cache: 'no-cache' }).then(r => r.json()).then(j => {
      spec = j;
      track.style.aspectRatio = j.tray.w + ' / ' + j.tray.h;
      return Promise.all([...j.frames.map(f => load(f.src)), load(j.tray.src), ...(j.legs ? j.legs.frames : []).map(f => load(f.src))]);
    }).then(a => { legImgs = a.splice(spec.frames.length + 1); tray = a.pop(); imgs = a; t0 = performance.now(); });

    let target = 0, x = 0, vx = 0, last = performance.now(), lastMove = 0, phase = 0, t0 = 0;
    let finishing = null, hitT = -1, grains = [], puffed = false, geo = null, ang = 0, angV = 0;
    const introLen = READY + SLAM + SMASH_HOLD + DAZED;

    function measure() {
      const m = mid.getBoundingClientRect(), t = track.getBoundingClientRect(), T = spec.tray;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const headH = t.width * spec.headToTrack, Lg = spec.legs;
      // his legs hang below the tray: scaled so the shirt under the tray matches his shoulders above it
      const legS = Lg ? headH / spec.refH * Lg.matchW / Lg.topW * Lg.fit : 0, legH = Lg ? Lg.frames[0].h * legS : 0;
      const padX = headH * .8, padTop = headH * 1.5, padBot = headH * .3 + legH;
      const W = m.width + padX * 2, H = m.height + padTop + padBot;
      cv.style.left = -padX + 'px'; cv.style.top = -padTop + 'px';
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const tx = t.left - m.left + padX, ty = t.top - m.top + padTop;
      const gh = (T.glassBot - T.glassTop) * t.height;
      const edge = ty + t.height * T.glassTop + 1;       // the glass's far edge: his body's straight cut rests on it
      const lh = gh * 1.05;                              // powder ridge height: small, in proportion to him
      geo = { dpr, headH, tray: { x: tx, y: ty, w: t.width, h: t.height },
        cutY: edge, lineTop: edge - lh * .45, lineH: lh, noseY: edge - 1,   // his nose tip sinks into the ridge
        x0: tx + t.width * T.lineL, w: t.width * (T.lineR - T.lineL), th: gh,
        legS, legY: Lg ? ty + t.height * Lg.attach : 0 };          // the legs' straight top sits hidden behind the tray
      buildLine();
    }

    // the powder line, drawn once per size: a white ridge with a jagged grainy top, one flat shadow tone along its
    // base, fine flecks, loose specks around it, and a thin contact shadow on the glass. No ink outlines.
    function buildLine() {
      const { w, lineH: L, dpr } = geo, Hh = L * 1.35, base = Hh - L * .1;
      const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(Hh * dpr);
      const g = c.getContext('2d'); g.scale(dpr, dpr);
      const ph = [0, 0, 0].map(() => Math.random() * 6.3);
      const top = x => base - L * (.66 + .14 * Math.sin(x / L * 1.1 + ph[0]) + .09 * Math.sin(x / L * 3.3 + ph[1]) + .05 * Math.sin(x / L * 8.7 + ph[2]));
      g.fillStyle = 'rgba(16,10,20,.4)'; g.fillRect(0, base - L * .02, w, L * .1);
      g.beginPath(); g.moveTo(0, base);
      for (let x = 0; x <= w; x += .6) g.lineTo(x, top(x) + (Math.random() - .5) * L * .14);
      g.lineTo(w, base); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill();
      g.save(); g.clip();
      g.beginPath(); g.moveTo(0, base);
      for (let x = 0; x <= w; x += .8) g.lineTo(x, base - L * (.24 + .07 * Math.sin(x / L * 2.1 + ph[2])) + (Math.random() - .5) * L * .1);
      g.lineTo(w, base); g.closePath(); g.fillStyle = '#DAD4DF'; g.fill();
      for (let i = 0; i < w * 1.6; i++) { const x = Math.random() * w, y = top(x) + Math.random() * (base - top(x)), r = L * (.03 + Math.random() * .05);
        g.fillStyle = Math.random() < .5 ? '#ECE8EF' : '#C8C0CE'; g.fillRect(x, y, r, r); }
      g.restore();
      g.fillStyle = '#FFFFFF';
      for (let i = 0; i < w * .45; i++) { const x = Math.random() * w, r = L * (.03 + Math.random() * .07); g.fillRect(x, top(x) - Math.random() * L * .22, r, r); }
      g.fillStyle = '#EEEAF1';
      for (let i = 0; i < w * .3; i++) { const x = Math.random() * w, r = L * (.03 + Math.random() * .05); g.fillRect(x, base + Math.random() * L * .07, r, r); }
      lineCv = c; lineCv.Hh = Hh; lineCv.base = base;
    }
    const onResize = () => spec && measure(); addEventListener('resize', onResize);
    let failed = false, alive = true;

    function setProgress(p, scrub) { p = Math.max(0, Math.min(1, p)); target = scrub ? p : Math.max(target, p); }
    function reset() { target = x = vx = ang = angV = 0; finishing = null; hitT = -1; grains = []; puffed = false; t0 = performance.now(); }
    function complete() { target = 1; return new Promise(res => { finishing = res; }); }
    function fail() { failed = true; target = x; vx = 0; }                // boot failed: he freezes where he is, dazed
    function destroy() { alive = false; removeEventListener('resize', onResize); }

    const nostril = nx => [nx + geo.headH * .01, geo.cutY - geo.headH * .03];
    // powder = fine, irregular white shards (no ink outline) + a faint dust haze. Each shard keeps its own jagged shape.
    const TONES = ['#FFFFFF', '#FFFFFF', '#F3F0F5', '#E4DFE8'];
    const shard = () => { const n = 4 + (Math.random() * 3 | 0), a0 = Math.random() * 6.3, p = [];
      for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283 + (Math.random() - .5) * .9, m = .55 + Math.random() * .45; p.push(Math.cos(a) * m, Math.sin(a) * m); }
      return p; };
    function grain(nx, fast) {   // a speck torn off the powder just ahead of the nose and sucked up the nostril
      const s = geo.lineH, [tx, ty] = nostril(nx);
      grains.push({ x: nx + s * (.25 + Math.random() * (fast ? 3 : 1.8)), y: geo.lineTop + s * (.1 + Math.random() * .5), tx, ty,
        t: 0, d: .1 + Math.random() * .16, r: s * (.05 + Math.random() * Math.random() * .16), lift: s * (.05 + Math.random() * .7),
        rot: Math.random() * 6.3, spin: (Math.random() - .5) * 20, p: shard(), c: TONES[Math.random() * 4 | 0], suck: true });
      if (Math.random() < .12) grains.push({ x: nx + s * (.4 + Math.random() * 1.5), y: geo.lineTop + s * .3, tx, ty, t: 0,
        d: .22 + Math.random() * .2, r: s * (.35 + Math.random() * .35), lift: s * .3, suck: true, haze: true });
    }
    function puff(nx) {          // the slam blows powder up and out both sides of his face: a dust cloud + flying shards
      const H = geo.headH, ny = geo.noseY;
      for (let i = 0; i < 70; i++) {
        const dir = i % 2 ? 1 : -1, d = H * (.15 + Math.random() * .8);
        grains.push({ x: nx + dir * H * .1, y: ny, tx: nx + dir * d, ty: ny - H * .12 * Math.random(), t: 0, d: .35 + Math.random() * .45,
          r: H * (.003 + Math.random() * Math.random() * .012), lift: H * (.05 + Math.random() * .45),
          rot: Math.random() * 6.3, spin: (Math.random() - .5) * 14, p: shard(), c: TONES[Math.random() * 4 | 0], out: true });
      }
      for (let i = 0; i < 9; i++) {
        const dir = i % 2 ? 1 : -1, d = H * (.1 + Math.random() * .45);
        grains.push({ x: nx + dir * H * .08, y: ny, tx: nx + dir * d, ty: ny - H * (.05 + Math.random() * .15), t: 0, d: .6 + Math.random() * .4,
          r: H * (.05 + Math.random() * .06), lift: H * .08, out: true, haze: true });
      }
    }

    function tick(now) {
      if (!alive) return;
      const dt = Math.min(.05, (now - last) / 1000), real = Math.min(.5, (now - last) / 1000); last = now;
      if (spec && imgs.length) {
        if (!geo) measure();
        const since = now - t0, intro = since < introLen;
        if (!intro && !failed) {  // critically damped follow, substepped so a throttled tab keeps up
          const k = 60, c = 2 * Math.sqrt(k);
          for (let t = 0; t < real; t += 1 / 120) { const h = Math.min(1 / 120, real - t); vx += (k * (target - x) - c * vx) * h; x += vx * h; }
          if (x > target && vx > 0) { x = target; vx = 0; }
        }
        const speed = Math.abs(vx);
        const moving = !intro && (speed > .015 || (target - x) > .002);
        if (moving) lastMove = now;
        draw(now, dt, moving, speed, since);
        if (finishing && !intro && x > .999 && hitT < 0) hitT = now;
        if (hitT > 0 && now - hitT > (spec.hitHold || 700)) { const f = finishing; finishing = null; hitT = -2; f && f(); }
      }
      requestAnimationFrame(tick);
    }

    function drawLine(from) {    // the powder still on the tray: from his nose to the line's end; the powder itself stays put
      const { x0, w, lineTop, lineH } = geo, end = x0 + w;
      if (from >= end - 1) return;
      const { Hh, base } = lineCv, dpr = geo.dpr, bot = lineTop + lineH + (Hh - base);   // ridge base on the glass
      const taper = lineH * 2.2;                         // the far end thins out instead of stopping in a straight cut
      const s0 = from - lineH * .15, ramp = lineH * 2.2;  // at his nose: an eaten-away slope that starts under his nose, no wall
      for (let px = Math.max(s0, x0); px < end; px += 1.5) {
        const u = Math.min(1, (px - s0) / ramp), kn = u * u * (3 - 2 * u) * (.9 + .1 * Math.sin(px * .9));
        const k = Math.min(kn, (end - px) / taper);
        const hgt = Hh * (k <= 0 ? 0 : Math.pow(Math.min(1, k), .7));
        if (hgt < .5) continue;
        ctx.drawImage(lineCv, (px - x0) * dpr, 0, 1.6 * dpr, Hh * dpr, px, bot - hgt, 1.6, hgt);
      }
    }

    function draw(now, dt, moving, speed, since) {
      const { dpr, headH, x0, w, tray: tr, cutY } = geo;
      const nx = x0 + w * x;
      // pose: frame, squash/stretch about the cut, skew = lean, drop >= 0 only (going up would show the cut)
      let fi = spec.idle, sx = 1, sy = 1, skew = 0, drop = 0, shake = 0;
      if (failed) {                                             // boot failed: spiral eyes, a slow woozy sway, no snorting
        fi = spec.dazed; skew = .045 * Math.sin(now / 300); sy = 1 + .012 * Math.sin(now / 420);
      } else if (since < READY) {                               // looks at the player, grins, winds up
        const k = since / READY; fi = spec.ready; sy = 1 + .05 * k * k; sx = 1 - .02 * k * k;
      } else if (since < READY + SLAM) {                        // SLAM: face into the tray
        const k = (since - READY) / SLAM; fi = spec.smash; sx = 1 + .1 * k; sy = 1 - .1 * k;
        if (!puffed) { puffed = true; puff(nx); angV += 2.4; }   // the slam kicks his legs out
      } else if (since < READY + SLAM + SMASH_HOLD) {
        const k = (since - READY - SLAM) / SMASH_HOLD; fi = spec.smash; sx = 1.1 - .1 * k; sy = .9 + .1 * k;
        shake = (1 - k) * headH * .035;
      } else if (since < introLen) {                            // dazed wobble
        const k = (since - READY - SLAM - SMASH_HOLD) / DAZED; fi = spec.dazed;
        skew = .07 * Math.sin(k * 14) * (1 - k);
      } else if (hitT > 0) {                                    // the hit: head snaps up, eyes pop
        const t = (now - hitT) / 1000, e = Math.exp(-t * 6);
        fi = spec.hit; sy = 1 + .1 * e * Math.abs(Math.cos(t * 18)); sx = 1 - .04 * e; shake = headH * .015 * e;
      } else if (moving) {                                      // snorting along: inhale pulses, leans into the slide
        phase += dt * (6 + speed * 30);
        fi = spec.loop[Math.floor(phase) % spec.loop.length];
        const s = (1 + Math.sin(phase * Math.PI * 2)) / 2;
        drop = headH * .02 * s; sy = 1 - .02 * s; sx = 1 + .015 * s;
        skew = -Math.min(.1, speed * .7);
        for (let n = dt * (260 + speed * 900); n > 0; n--) if (Math.random() < n) grain(nx, speed > .2);   // a steady stream up his nose
      } else {                                                  // stalled: nose in the powder, now and then he looks up at the player
        const idle = (now - lastMove) / 1000;
        if (idle > 1.4 && (Math.floor(idle * .6) % 3 === 2)) fi = spec.ready;
        sy = 1 + .01 * Math.sin(now / 420);
        if (fi === spec.idle) for (let n = dt * 40; n > 0; n--) if (Math.random() < n) grain(nx);                            // still sniffing while he waits
      }
      const shx = shake ? (Math.random() - .5) * 2 * shake : 0, shy = shake ? (Math.random() - .5) * shake : 0;
      // legs: a loose pendulum hung from the tray; they trail behind the slide and swing back when he stops
      const Lg = spec.legs; let li = 0;
      if (Lg) {
        const slam = since >= READY && since < READY + SLAM + SMASH_HOLD;
        li = slam ? Lg.kick : hitT > 0 ? Lg.stiff : Lg.hang;
        const want = since < introLen ? (since > READY + SLAM + SMASH_HOLD ? .06 * Math.sin(since / 70) : 0) : Math.max(-.3, Math.min(.3, vx * 1.4));
        angV += (38 * (want - ang) - 2.6 * angV) * dt; ang += angV * dt;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.translate(shx, shy);

      // 0. his legs, behind the tray (the tray hides their straight top)
      if (Lg && legImgs.length) {
        const lf = Lg.frames[li], ls = geo.legS;
        ctx.save(); ctx.translate(nx, geo.legY + drop); ctx.rotate(ang + (hitT > 0 ? (Math.random() - .5) * .03 : 0));
        ctx.drawImage(legImgs[li], -lf.top[0] * ls, -lf.top[1] * ls, lf.w * ls, lf.h * ls); ctx.restore();
      }
      // 1. the tray
      ctx.drawImage(tray, tr.x, tr.y, tr.w, tr.h);
      // 2. him, leaning over the far rim: fingers hooked over it, his cut resting on the glass's far edge
      const f = spec.frames[fi], im = imgs[fi], s = headH / spec.refH;
      ctx.save();
      ctx.translate(nx, cutY + drop);
      ctx.transform(1, 0, skew, 1, 0, 0);
      ctx.scale(sx, sy);
      ctx.drawImage(im, -f.cut[0] * s, -f.cut[1] * s, f.w * s, f.h * s);
      ctx.restore();
      // 3. the powder on top of the tray, in front of his nose
      if (x < .999) drawLine(nx);
      // 4. powder in the air: haze first (faint, under), then the shards
      const [nsx, nsy] = nostril(nx);
      for (const g of grains) {
        if (g.suck) { g.tx = nsx; g.ty = nsy; }          // specks chase the nose as he slides
        g.t += dt / g.d;
        const t = Math.min(1, g.t), e = g.out ? 1 - (1 - t) * (1 - t) : t * t;
        g.gx = g.x + (g.tx - g.x) * e; g.gy = g.y + (g.ty - g.y) * e - Math.sin(t * Math.PI) * g.lift; g.k = t;
      }
      ctx.fillStyle = POWDER;
      for (const g of grains) if (g.haze) {
        const t = g.k, r = g.r * (g.out ? .6 + t * .9 : 1 - t * .7);
        ctx.globalAlpha = (g.out ? .32 : .22) * (g.out ? 1 - t : Math.min(1, t * 4) * (1 - t * .6));
        ctx.beginPath(); ctx.arc(g.gx, g.gy, r, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(g.gx + r * .55, g.gy + r * .2, r * .7, 0, 6.283); ctx.fill();
      }
      for (const g of grains) if (!g.haze) {
        const t = g.k, r = g.r * (g.out ? 1 - t * .4 : 1 - t * .8), a = g.rot + g.spin * t * g.d, c = Math.cos(a), s = Math.sin(a), p = g.p;
        ctx.globalAlpha = g.out ? Math.min(1, (1 - t) * 2.5) : 1;
        ctx.beginPath();
        for (let i = 0; i < p.length; i += 2) { const px = g.gx + (p[i] * c - p[i + 1] * s) * r, py = g.gy + (p[i] * s + p[i + 1] * c) * r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.closePath(); ctx.fillStyle = g.c; ctx.fill();
      }
      ctx.globalAlpha = 1;
      grains = grains.filter(g => g.t < 1);
    }

    requestAnimationFrame(tick);
    return { ready, setProgress, complete, fail, destroy, reset, remeasure: () => spec && measure() };
  }

  window.SnortLoader = { mount };
})();
