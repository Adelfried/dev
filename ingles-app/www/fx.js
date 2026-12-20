// Efectos: sonidos (sintetizados, sin archivos), vibración, confeti y animaciones.
// Uso: FX.correct(), FX.wrong(), FX.tap(), FX.win(), FX.confetti(), FX.floatText(el, "+1")
window.FX = (() => {
  "use strict";

  const prefs = () => {
    try { return Object.assign({ sound: true, haptics: true }, JSON.parse(localStorage.getItem("habla-ingles-prefs")) || {}); }
    catch { return { sound: true, haptics: true }; }
  };
  const setPref = (k, v) => { const p = prefs(); p[k] = v; localStorage.setItem("habla-ingles-prefs", JSON.stringify(p)); };

  // ---------- Vibración ----------
  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const Haptics = isNative ? (cap.Plugins.Haptics || cap.registerPlugin("Haptics")) : null;

  function haptic(kind) {
    if (!prefs().haptics) return;
    if (Haptics) {
      const run = {
        light: () => Haptics.impact({ style: "LIGHT" }),
        medium: () => Haptics.impact({ style: "MEDIUM" }),
        heavy: () => Haptics.impact({ style: "HEAVY" }),
        success: () => Haptics.notification({ type: "SUCCESS" }),
        error: () => Haptics.notification({ type: "ERROR" }),
        warning: () => Haptics.notification({ type: "WARNING" })
      }[kind];
      if (run) run().catch(() => {});
      return;
    }
    if (navigator.vibrate) {
      const pattern = { light: 10, medium: 25, heavy: 50, success: [20, 60, 30], error: [60, 40, 60], warning: 40 }[kind];
      navigator.vibrate(pattern || 15);
    }
  }

  // ---------- Sonidos ----------
  let ctx = null;
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // Toca una nota simple. type: sine | triangle | square | sawtooth
  function tone(freq, start, dur, { type = "sine", vol = 0.18, slideTo = null } = {}) {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime + start;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  const sound = fn => () => { if (prefs().sound) fn(); };

  const sfx = {
    tap: sound(() => tone(660, 0, 0.06, { type: "triangle", vol: 0.08 })),
    pick: sound(() => tone(520, 0, 0.08, { type: "triangle", vol: 0.1 })),
    correct: sound(() => { tone(784, 0, 0.12, { type: "triangle" }); tone(1175, 0.09, 0.22, { type: "triangle" }); }),
    wrong: sound(() => { tone(220, 0, 0.18, { type: "sawtooth", vol: 0.08, slideTo: 150 }); tone(160, 0.15, 0.25, { type: "sawtooth", vol: 0.07, slideTo: 110 }); }),
    combo: sound(() => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, i * 0.06, 0.14, { type: "triangle", vol: 0.12 }))),
    win: sound(() => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, { type: "triangle", vol: 0.16 }));
      tone(1319, 0.5, 0.5, { type: "sine", vol: 0.14 });
      tone(1568, 0.5, 0.6, { type: "sine", vol: 0.1 });
    }),
    unlock: sound(() => { tone(400, 0, 0.3, { slideTo: 1200, vol: 0.12 }); tone(1200, 0.28, 0.3, { type: "triangle", vol: 0.12 }); }),
    micOn: sound(() => tone(880, 0, 0.1, { vol: 0.12 })),
    micOff: sound(() => tone(587, 0, 0.1, { vol: 0.12 })),
    message: sound(() => { tone(988, 0, 0.07, { vol: 0.08 }); tone(1319, 0.06, 0.1, { vol: 0.07 }); })
  };

  // ---------- Confeti ----------
  function confetti(amount = 140) {
    const canvas = document.createElement("canvas");
    canvas.className = "fx-confetti";
    document.body.appendChild(canvas);
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.width = innerWidth * dpr;
    const H = canvas.height = innerHeight * dpr;
    const c = canvas.getContext("2d");
    const colors = ["#22c55e", "#facc15", "#60a5fa", "#f472b6", "#fb923c", "#a78bfa"];
    const parts = Array.from({ length: amount }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.3,
      y: H * 0.45,
      vx: (Math.random() - 0.5) * 22 * dpr,
      vy: (-Math.random() * 22 - 8) * dpr,
      s: (6 + Math.random() * 7) * dpr,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      color: colors[(Math.random() * colors.length) | 0]
    }));
    const start = performance.now();
    (function frame(t) {
      const el = t - start;
      c.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.6 * dpr; p.vx *= 0.99;
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        c.save();
        c.globalAlpha = Math.max(0, 1 - el / 2600);
        c.translate(p.x, p.y); c.rotate(p.r);
        c.fillStyle = p.color;
        c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        c.restore();
      }
      if (el < 2600) requestAnimationFrame(frame); else canvas.remove();
    })(start);
  }

  // Texto que sube y se desvanece desde un elemento ("+1 XP")
  function floatText(el, text, color = "#facc15") {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement("div");
    f.className = "fx-float";
    f.textContent = text;
    f.style.left = r.left + r.width / 2 + "px";
    f.style.top = r.top + "px";
    f.style.color = color;
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1200);
  }

  // Aviso grande en el centro ("🔥 ¡3 seguidas!")
  function toast(text) {
    const t = document.createElement("div");
    t.className = "fx-toast";
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1600);
  }

  // Reinicia una animación CSS en un elemento
  function animate(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  return {
    prefs, setPref, haptic, confetti, floatText, toast, animate,
    tap() { sfx.tap(); haptic("light"); },
    pick() { sfx.pick(); haptic("light"); },
    correct() { sfx.correct(); haptic("success"); },
    wrong() { sfx.wrong(); haptic("error"); },
    combo(n) { sfx.combo(); haptic("heavy"); toast(`🔥 ¡${n} seguidas!`); },
    win() { sfx.win(); haptic("success"); confetti(); },
    unlock() { sfx.unlock(); haptic("heavy"); },
    micOn() { sfx.micOn(); haptic("medium"); },
    micOff() { sfx.micOff(); haptic("light"); },
    message() { sfx.message(); haptic("light"); }
  };
})();
