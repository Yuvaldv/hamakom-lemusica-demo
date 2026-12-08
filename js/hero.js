/* Six strings, then the stage. Six guitar strings run across a dark stage, with a faint fretboard behind them.
   Scrolling plucks them one at a time from the low E up (each note lights up), then strums all six. Then the strings
   bow apart like a curtain, centre first, and the gap between the G and B strings opens onto the studio's real recital photo.
   Plucks are triggered by scroll and ring out in real time, so the strings keep shimmering when the visitor stops. */
(() => {
  const hero = document.querySelector("[data-hero]");
  const cv = hero && hero.querySelector("[data-strings]");
  if (!cv) return;
  const stage = hero.querySelector(".hero__stage");
  const win = hero.querySelector(".window");
  const ctx = cv.getContext("2d");
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ramp = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const NAMES = ["מי", "סי", "סול", "רה", "לה", "מי"]; // top (high e) to bottom (low E)
  const PLUCK = [0.345, 0.3, 0.255, 0.21, 0.165, 0.12]; // low E first, then up
  const STRUM = 0.4;
  const energy = [0, 0, 0, 0, 0, 0];
  const phase = NAMES.map((_, i) => i * 1.7);
  let W = 0, H = 0, dpr = 1, p = 0, prevP = 0, last = performance.now();

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
  }

  const geo = () => {
    const mobile = W < 760;
    const gap = Math.max(13, Math.min(H * 0.034, 28));
    const yc = H * (mobile ? 0.735 : 0.69);
    return { gap, yc, mobile };
  };

  // y of string i at x (without vibration)
  function restY(i, g) { return g.yc + (i - 2.5) * g.gap; }
  function openY(i, x, g, o) {
    const r = restY(i, g);
    if (o <= 0) return r;
    const s = Math.sin(Math.PI * x / W);
    const ox = ease(clamp(o * 1.8 - (1 - s) * 0.8));
    const target = i < 3 ? -40 - (2 - i) * g.gap * 1.6 : H + 40 + (i - 3) * g.gap * 1.6;
    return r + (target - r) * ox;
  }

  function trigger(i, a) { energy[i] = Math.min(1.4, Math.max(energy[i], a)); }

  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // plucks fire when scroll crosses their mark, in either direction
    for (let i = 0; i < 6; i++) {
      const t = PLUCK[i];
      if ((prevP < t && p >= t) || (prevP > t && p <= t)) trigger(i, 1);
    }
    if ((prevP < STRUM && p >= STRUM) || (prevP > STRUM && p <= STRUM)) for (let i = 0; i < 6; i++) trigger(i, 1.25);
    prevP = p;
    for (let i = 0; i < 6; i++) energy[i] *= Math.pow(0.42, dt); // rings out over ~3s

    const g = geo();
    const o = ease(ramp(p, 0.46, 0.8));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // fretboard: frets and inlays, fading as the strings open
    const fb = (1 - ramp(p, 0.44, 0.56)) * 0.9;
    if (fb > 0.01) {
      const top = restY(0, g) - g.gap * 0.7, bot = restY(5, g) + g.gap * 0.7;
      ctx.fillStyle = `rgba(60,38,22,${0.55 * fb})`;
      ctx.fillRect(0, top, W, bot - top);
      const L = W * 1.9; // scale length: frets crowd toward the left
      ctx.strokeStyle = `rgba(214,190,150,${0.22 * fb})`; ctx.lineWidth = 2;
      for (let n = 0; n <= 22; n++) {
        const x = W - L * (1 - Math.pow(2, -n / 12)) - W * 0.04;
        if (x < 0) break;
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
        if ([3, 5, 7, 9, 12, 15].includes(n + 1)) {
          const x2 = W - L * (1 - Math.pow(2, -(n + 1) / 12)) - W * 0.04;
          ctx.fillStyle = `rgba(232,214,182,${0.25 * fb})`;
          const mx = (x + x2) / 2, r = Math.max(3, g.gap * 0.22);
          if (n + 1 === 12) { [-1, 1].forEach((k) => { ctx.beginPath(); ctx.arc(mx, g.yc + k * g.gap * 1.5, r, 0, 7); ctx.fill(); }); }
          else { ctx.beginPath(); ctx.arc(mx, g.yc, r, 0, 7); ctx.fill(); }
        }
      }
      // nut
      ctx.fillStyle = `rgba(236,224,200,${0.5 * fb})`;
      ctx.fillRect(W - W * 0.04, top, 5, bot - top);
    }

    // window between strings 2 and 3
    const N = 48, up = [], dn = [];
    for (let k = 0; k <= N; k++) {
      const x = (k / N) * W;
      up.push(`${x.toFixed(1)}px ${openY(2, x, g, o).toFixed(1)}px`);
      dn.push(`${x.toFixed(1)}px ${openY(3, x, g, o).toFixed(1)}px`);
    }
    win.style.clipPath = `polygon(${up.join(",")},${dn.reverse().join(",")})`;
    win.style.opacity = ramp(p, 0.42, 0.5).toFixed(3);

    // strings
    const t = now / 1000;
    for (let i = 0; i < 6; i++) {
      const wound = i >= 3;
      const w = 1.1 + i * 0.5;
      const e = energy[i];
      const A = e * g.gap * 0.62 * (1 - o * 0.6);
      const freq = 26 - i * 2.6;
      const osc = Math.sin(t * freq + phase[i]);
      // blur envelope of the vibration
      if (A > 0.4) {
        ctx.beginPath();
        for (let k = 0; k <= 80; k++) { const x = (k / 80) * W, y = openY(i, x, g, o) - A * Math.sin(Math.PI * x / W); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        for (let k = 80; k >= 0; k--) { const x = (k / 80) * W, y = openY(i, x, g, o) + A * Math.sin(Math.PI * x / W); ctx.lineTo(x, y); }
        ctx.closePath();
        ctx.fillStyle = `rgba(232,137,47,${Math.min(0.22, e * 0.16)})`;
        ctx.fill();
      }
      ctx.beginPath();
      for (let k = 0; k <= 120; k++) {
        const x = (k / 120) * W;
        const y = openY(i, x, g, o) + A * osc * Math.sin(Math.PI * x / W);
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      const glow = Math.min(1, e);
      ctx.shadowColor = `rgba(240,150,60,${0.85 * glow})`;
      ctx.shadowBlur = 14 * glow;
      ctx.strokeStyle = wound ? `rgb(${206 + 30 * glow},${160 + 20 * glow},${96 + 20 * glow})` : `rgb(${226 + 20 * glow},${220 + 10 * glow},${206})`;
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.shadowBlur = 0;
      // note name at the nut end
      const la = Math.min(1, e * 1.4) * (1 - o);
      if (la > 0.02) {
        ctx.font = `600 ${Math.round(Math.max(12, g.gap * 0.62))}px Assistant, sans-serif`;
        ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.fillStyle = `rgba(240,160,80,${la})`;
        ctx.fillText(NAMES[i], g.mobile ? 10 : 22, restY(i, g));
      }
    }

    hero.style.setProperty("--a", (1 - ramp(p, 0.06, 0.13)).toFixed(3));
    hero.style.setProperty("--ba", (ramp(p, 0.13, 0.17) * (1 - ramp(p, 0.33, 0.37))).toFixed(3));
    hero.style.setProperty("--bb", (ramp(p, 0.38, 0.41) * (1 - ramp(p, 0.5, 0.55))).toFixed(3));
    hero.style.setProperty("--bc", ramp(p, 0.8, 0.88).toFixed(3));
    hero.style.setProperty("--zoom", (1.14 - 0.14 * o).toFixed(4));
    hero.style.setProperty("--p", p.toFixed(4));
  }

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
  function loop(now) { if (visible) draw(now); requestAnimationFrame(loop); }

  size();
  addEventListener("resize", size);
  window.HERO = { update(v) { p = v; } };
  if (reduce) { p = 1; prevP = 1; }
  requestAnimationFrame(loop);
})();
