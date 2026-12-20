(() => {
  "use strict";

  const UNITS = window.UNITS;
  const DAILY_GOAL = 30;
  const KEY = "habla-ingles-v1";
  const $app = document.getElementById("app");

  // ---------- Estado guardado ----------
  const today = () => new Date().toISOString().slice(0, 10);
  const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  const state = Object.assign({ xp: 0, streak: 0, lastDay: null, todayXp: 0, todayDate: today(), done: {} }, load());
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  function refreshDay() {
    if (state.todayDate !== today()) { state.todayDate = today(); state.todayXp = 0; }
    if (state.lastDay && dayDiff(state.lastDay, today()) > 1) state.streak = 0;
    save();
  }

  function addXp(n) {
    refreshDay();
    state.xp += n;
    state.todayXp += n;
    if (state.lastDay !== today()) {
      state.streak = state.lastDay && dayDiff(state.lastDay, today()) === 1 ? state.streak + 1 : 1;
      state.lastDay = today();
    }
    save();
  }

  // ---------- Voz en inglés ----------
  const cap = window.Capacitor;
  const nativeTts = cap && cap.isNativePlatform && cap.isNativePlatform()
    ? (cap.Plugins.TextToSpeech || cap.registerPlugin("TextToSpeech"))
    : null;

  function speak(text, slow) {
    const rate = slow ? 0.6 : 0.9;
    if (nativeTts) {
      nativeTts.stop().catch(() => {});
      nativeTts.speak({ text, lang: "en-US", rate, pitch: 1, volume: 1, category: "playback" }).catch(() => {});
      return;
    }
    if ("speechSynthesis" in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = rate;
      const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith("en"));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    }
  }

  // ---------- Utilidades ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const norm = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim();
  const words = s => norm(s).split(" ");

  function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  // ---------- Inicio ----------
  const PASS = 60; // % mínimo para desbloquear la siguiente unidad
  function isUnlocked(i) { return i === 0 || (state.done[UNITS[i - 1].id] || 0) >= PASS; }

  let onHome = false;

  function renderHome() {
    onHome = true;
    refreshDay();
    const pct = Math.min(100, Math.round((state.todayXp / DAILY_GOAL) * 100));
    $app.innerHTML = `
      <header class="top">
        <div class="logo">Habla <span>Inglés</span></div>
        <div class="stats">
          <div class="stat" title="Racha">🔥 ${state.streak}</div>
          <div class="stat" title="Puntos">⭐ ${state.xp}</div>
        </div>
      </header>
      <section class="goal">
        <div class="goal-head">Meta de hoy <small>${state.todayXp}/${DAILY_GOAL} XP</small></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </section>
      <section class="units">
        ${UNITS.map((u, i) => {
          const best = state.done[u.id];
          const open = isUnlocked(i);
          const cls = !open ? "locked" : best != null ? "done" : "";
          const tag = !open ? "🔒" : best != null ? `✅ ${best}%` : "Empezar";
          return `
            <button class="unit ${cls}" data-i="${i}">
              <div class="unit-icon">${u.icon}</div>
              <div class="unit-body">
                <div class="unit-title">${esc(u.title)}</div>
                <div class="unit-sub">${esc(u.sub)}</div>
                <div class="bar"><i style="width:${best || 0}%"></i></div>
              </div>
              <div class="unit-tag">${tag}</div>
            </button>`;
        }).join("")}
      </section>
      <p class="foot">Unidades nuevas cada semana · tu progreso se guarda en el celular</p>`;

    $app.querySelectorAll(".unit").forEach(b => b.addEventListener("click", () => {
      const i = +b.dataset.i;
      if (!isUnlocked(i)) { vibrate(40); return; }
      startLesson(UNITS[i]);
    }));
  }

  // ---------- Lección ----------
  let L = null; // lección en curso

  function startLesson(unit) {
    onHome = false;
    L = { unit, step: 0, cards: unit.items, queue: buildQuestions(unit), qi: 0, firstTry: 0, retried: new Set(), fails: new Map(), total: unit.items.length };
    renderCard();
  }

  function buildQuestions(unit) {
    const types = ["en2es", "es2en", "listen"];
    return shuffle(unit.items.map((item, i) => {
      const multi = words(item.en).length >= 3;
      const type = multi && i % 2 === 0 ? "build" : types[i % types.length];
      return { item, type };
    }));
  }

  function lessonHeader(progress, phase) {
    return `
      <div class="lesson-top">
        <button class="close" id="quit" aria-label="Salir">✕</button>
        <div class="bar"><i style="width:${progress}%"></i></div>
      </div>
      <div class="phase">${phase}</div>`;
  }

  function bindQuit() {
    document.getElementById("quit").addEventListener("click", () => {
      if (confirm("¿Salir de la lección? Perderás el progreso de esta lección.")) renderHome();
    });
  }

  // Fase 1: aprender
  function renderCard() {
    const item = L.cards[L.step];
    const progress = Math.round((L.step / (L.cards.length * 2)) * 100);
    $app.innerHTML = `
      ${lessonHeader(progress, `Aprende · ${L.step + 1} de ${L.cards.length}`)}
      <div class="screen">
        <div class="card">
          <div class="en">${esc(item.en)}</div>
          <div class="say">🗣️ ${esc(item.say)}</div>
          <div class="es">${esc(item.es)}</div>
          <button class="speak" id="sp">🔊 Escuchar</button><button class="speak slow" id="sps">🐢 Lento</button>
        </div>
        <div class="spacer"></div>
        <button class="btn" id="next">${L.step === L.cards.length - 1 ? "A practicar" : "Siguiente"}</button>
      </div>`;
    bindQuit();
    document.getElementById("sp").onclick = () => speak(item.en);
    document.getElementById("sps").onclick = () => speak(item.en, true);
    document.getElementById("next").onclick = () => {
      L.step++;
      if (L.step < L.cards.length) renderCard(); else renderQuestion();
    };
    speak(item.en);
  }

  // Fase 2: practicar
  function renderQuestion() {
    const q = L.queue[L.qi];
    const answered = L.qi;
    const progress = Math.round(((L.cards.length + Math.min(answered, L.total)) / (L.cards.length * 2)) * 100);
    const others = shuffle(L.unit.items.filter(x => x !== q.item)).slice(0, 3);
    let body = "";
    let correct;

    if (q.type === "en2es") {
      correct = q.item.es;
      body = `<div class="question"><span class="hint">¿Qué significa?</span>${esc(q.item.en)} <button class="speak" id="sp" style="margin:0 0 0 6px;padding:4px 12px">🔊</button></div>
        ${optionsHtml(shuffle([q.item, ...others]).map(x => x.es))}`;
    } else if (q.type === "es2en") {
      correct = q.item.en;
      body = `<div class="question"><span class="hint">¿Cómo se dice en inglés?</span>${esc(q.item.es)}</div>
        ${optionsHtml(shuffle([q.item, ...others]).map(x => x.en))}`;
    } else if (q.type === "listen") {
      correct = q.item.en;
      body = `<div class="question"><span class="hint">Escucha y elige lo que oíste</span></div>
        <button class="big-speak" id="sp">🔊</button>
        ${optionsHtml(shuffle([q.item, ...others]).map(x => x.en))}`;
    } else {
      correct = q.item.en;
      const extra = shuffle(others.flatMap(o => words(o.en)).filter(w => !words(q.item.en).includes(w))).slice(0, 2);
      body = `<div class="question"><span class="hint">Arma la frase en inglés</span>${esc(q.item.es)}</div>
        <div class="built" id="built"></div>
        <div class="bank" id="bank">${shuffle([...words(q.item.en), ...extra]).map((w, i) => `<button class="tile" data-k="${i}">${esc(w)}</button>`).join("")}</div>`;
    }

    $app.innerHTML = `
      ${lessonHeader(progress, "Practica")}
      <div class="screen">
        ${body}
        <div class="spacer"></div>
        <div id="fb"></div>
        <button class="btn" id="check" disabled>Comprobar</button>
      </div>`;
    bindQuit();

    const sp = document.getElementById("sp");
    if (sp) sp.onclick = () => speak(q.item.en);
    if (q.type === "listen") setTimeout(() => speak(q.item.en), 250);

    const $check = document.getElementById("check");
    let getAnswer;

    if (q.type === "build") {
      const $built = document.getElementById("built");
      const picked = [];
      document.querySelectorAll("#bank .tile").forEach(t => t.addEventListener("click", () => {
        if (t.classList.contains("used") || $check.dataset.state) return;
        t.classList.add("used");
        const b = document.createElement("button");
        b.className = "tile";
        b.textContent = t.textContent;
        b.onclick = () => {
          if ($check.dataset.state) return;
          b.remove(); t.classList.remove("used");
          picked.splice(picked.indexOf(t.textContent), 1);
          $check.disabled = picked.length === 0;
        };
        $built.appendChild(b);
        picked.push(t.textContent);
        $check.disabled = false;
      }));
      getAnswer = () => Array.from($built.children).map(b => b.textContent).join(" ");
    } else {
      let choice = null;
      document.querySelectorAll(".opt").forEach(o => o.addEventListener("click", () => {
        if ($check.dataset.state) return;
        document.querySelectorAll(".opt").forEach(x => x.classList.remove("picked"));
        o.classList.add("picked");
        choice = o.dataset.v;
        $check.disabled = false;
      }));
      getAnswer = () => choice;
    }

    $check.onclick = () => {
      if ($check.dataset.state) { next(); return; }
      const ans = getAnswer();
      const ok = norm(ans) === norm(correct);
      $check.dataset.state = "done";

      if (q.type !== "build") {
        document.querySelectorAll(".opt").forEach(o => {
          if (norm(o.dataset.v) === norm(correct)) o.classList.add("right");
          else if (o.classList.contains("picked")) o.classList.add("wrong");
        });
      }

      const fb = document.getElementById("fb");
      if (ok) {
        if (!L.retried.has(q.item)) L.firstTry++;
        fb.innerHTML = `<div class="feedback ok">¡Correcto! 🎉<small>${esc(q.item.en)} = ${esc(q.item.es)}</small></div>`;
        vibrate(20);
      } else {
        L.retried.add(q.item);
        const f = (L.fails.get(q.item) || 0) + 1;
        L.fails.set(q.item, f);
        if (f <= 2) L.queue.push({ item: q.item, type: q.type === "build" ? "es2en" : q.type });
        fb.innerHTML = `<div class="feedback ko">Respuesta correcta:<small>${esc(correct)}</small></div>`;
        vibrate([60, 40, 60]);
      }
      speak(q.item.en);
      $check.textContent = "Continuar";
    };
  }

  function optionsHtml(list) {
    return `<div class="options">${list.map(v => `<button class="opt" data-v="${esc(v)}">${esc(v)}</button>`).join("")}</div>`;
  }

  function next() {
    L.qi++;
    if (L.qi < L.queue.length) renderQuestion(); else finishLesson();
  }

  // ---------- Resultado ----------
  function finishLesson() {
    onHome = false;
    const score = Math.round((L.firstTry / L.total) * 100);
    const xp = 10 + L.firstTry;
    const prev = state.done[L.unit.id];
    state.done[L.unit.id] = Math.max(prev || 0, score);
    addXp(xp);

    const emoji = score === 100 ? "🏆" : score >= 70 ? "🎉" : "💪";
    const title = score === 100 ? "¡Perfecto!" : score >= 70 ? "¡Bien hecho!" : score >= PASS ? "¡Pasaste!" : `Necesitas ${PASS}% para desbloquear la siguiente`;
    $app.innerHTML = `
      <div class="screen result">
        <div class="emoji">${emoji}</div>
        <h2>${title}</h2>
        <div class="result-grid">
          <div class="result-box"><b>+${xp}</b><span>XP ganados</span></div>
          <div class="result-box"><b>${score}%</b><span>Aciertos al primer intento</span></div>
          <div class="result-box"><b>🔥 ${state.streak}</b><span>Días seguidos</span></div>
          <div class="result-box"><b>${state.todayXp}/${DAILY_GOAL}</b><span>Meta de hoy</span></div>
        </div>
        <div class="spacer"></div>
        <button class="btn" id="again" style="background:var(--card);color:var(--text);box-shadow:0 5px 0 var(--line);margin-bottom:12px">Repetir lección</button>
        <button class="btn" id="home">Continuar</button>
      </div>`;
    const unit = L.unit;
    document.getElementById("again").onclick = () => startLesson(unit);
    document.getElementById("home").onclick = renderHome;
  }

  // Botón atrás de Android: volver al inicio
  if (cap && cap.Plugins && cap.Plugins.App) {
    cap.Plugins.App.addListener("backButton", () => {
      if (onHome) cap.Plugins.App.exitApp(); else renderHome();
    });
  }
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  renderHome();
})();
