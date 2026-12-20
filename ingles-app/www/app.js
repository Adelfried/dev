(() => {
  "use strict";

  const UNITS = window.UNITS;
  const FX = window.FX;
  const DAILY_GOAL = 30;
  const PASS = 60; // % mínimo para desbloquear la siguiente unidad
  const KEY = "habla-ingles-v1";
  const $app = document.getElementById("app");

  // ---------- Estado guardado ----------
  const today = () => new Date().toISOString().slice(0, 10);
  const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  const state = Object.assign({
    xp: 0, streak: 0, lastDay: null, todayXp: 0, todayDate: today(), done: {},
    goalCelebrated: null, interviews: []
  }, load());
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  function refreshDay() {
    if (state.todayDate !== today()) { state.todayDate = today(); state.todayXp = 0; }
    if (state.lastDay && dayDiff(state.lastDay, today()) > 1) state.streak = 0;
    save();
  }

  // Suma XP y devuelve qué logros se desbloquearon.
  function addXp(n) {
    refreshDay();
    const wins = [];
    state.xp += n;
    state.todayXp += n;
    if (state.lastDay !== today()) {
      state.streak = state.lastDay && dayDiff(state.lastDay, today()) === 1 ? state.streak + 1 : 1;
      state.lastDay = today();
      wins.push("streak");
    }
    if (state.todayXp >= DAILY_GOAL && state.goalCelebrated !== today()) {
      state.goalCelebrated = today();
      wins.push("goal");
    }
    save();
    return wins;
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
      return nativeTts.speak({ text, lang: "en-US", rate, pitch: 1, volume: 1, category: "playback" }).catch(() => {});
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
    return Promise.resolve();
  }
  function stopSpeaking() {
    if (nativeTts) nativeTts.stop().catch(() => {});
    else if ("speechSynthesis" in window) speechSynthesis.cancel();
  }

  // ---------- Utilidades ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const norm = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim();
  const words = s => norm(s).split(" ");
  const $ = id => document.getElementById(id);

  // Cambia de pantalla con animación de entrada.
  let screenName = "";
  function show(name, html) {
    screenName = name;
    $app.innerHTML = html;
    FX.animate($app, "enter");
    window.scrollTo(0, 0);
  }

  // Sonido + vibración en cualquier botón principal.
  document.addEventListener("click", e => {
    if (e.target.closest(".btn, .close, .chip, .icon-btn, .unit, .ai-card, .prep-btn, .q-item")) FX.tap();
  }, true);

  function celebrate(wins) {
    if (wins.includes("goal")) setTimeout(() => { FX.toast("🎯 ¡Meta de hoy cumplida!"); FX.confetti(90); }, 900);
    else if (wins.includes("streak") && state.streak > 1) setTimeout(() => FX.toast(`🔥 ¡${state.streak} días seguidos!`), 900);
  }

  // Cuenta animada de 0 a n en un elemento.
  function countUp(el, to, prefix = "", suffix = "") {
    if (!el) return;
    const start = performance.now(), dur = 900;
    (function step(t) {
      const k = Math.min(1, (t - start) / dur);
      el.textContent = prefix + Math.round(to * (1 - Math.pow(1 - k, 3))) + suffix;
      if (k < 1) requestAnimationFrame(step);
    })(start);
  }

  // ---------- Inicio ----------
  function isUnlocked(i) { return i === 0 || (state.done[UNITS[i - 1].id] || 0) >= PASS; }

  function renderHome() {
    stopSpeaking();
    refreshDay();
    const pct = Math.min(100, Math.round((state.todayXp / DAILY_GOAL) * 100));
    const last = (state.interviews || [])[0];
    show("home", `
      <header class="top">
        <div class="logo">Habla <span>Inglés</span></div>
        <div class="stats">
          <div class="stat" title="Racha">🔥 ${state.streak}</div>
          <div class="stat" title="Puntos">⭐ ${state.xp}</div>
          <button class="icon-btn" id="settings" aria-label="Ajustes">⚙️</button>
        </div>
      </header>
      <section class="goal">
        <div class="goal-head">Meta de hoy <small>${state.todayXp}/${DAILY_GOAL} XP</small></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </section>
      <button class="ai-card" id="interview">
        <div class="ai-avatar">🎧</div>
        <div class="ai-text">
          <div class="ai-title">Entrevista de call center <span class="badge">IA</span></div>
          <div class="ai-sub">${last
            ? `Última: <b>${last.score.toFixed(1)}/10</b> · ${esc(last.level || "")}. ¡Supérala!`
            : "Simula la entrevista real en inglés. Mia te dice qué respuestas mejorar."}</div>
        </div>
        <div class="ai-go">›</div>
      </button>
      <div class="prep">
        <button class="prep-btn" id="study"><span>📚</span>Preguntas y respuestas modelo</button>
        <button class="prep-btn" id="call"><span>📞</span>Llamada de prueba</button>
      </div>
      <div class="section-title">Lecciones</div>
      <section class="units">
        ${UNITS.map((u, i) => {
          const best = state.done[u.id];
          const open = isUnlocked(i);
          const cls = !open ? "locked" : best != null ? "done" : "";
          const tag = !open ? "🔒" : best != null ? `✅ ${best}%` : "Empezar";
          return `
            <button class="unit ${cls}" data-i="${i}" style="animation-delay:${i * 50}ms">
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
      <p class="foot">Todo funciona sin internet · tu progreso se guarda en el celular</p>`);

    $("settings").onclick = renderSettings;
    $("interview").onclick = () => Interview.openMenu();
    $("study").onclick = () => Interview.openStudy();
    $("call").onclick = () => Interview.openCalls();
    $app.querySelectorAll(".unit").forEach(b => b.addEventListener("click", () => {
      const i = +b.dataset.i;
      if (!isUnlocked(i)) {
        FX.animate(b, "shake"); FX.haptic("warning");
        FX.toast(`🔒 Saca ${PASS}% en "${UNITS[i - 1].title}"`);
        return;
      }
      startLesson(UNITS[i]);
    }));
  }

  // ---------- Ajustes ----------
  function renderSettings() {
    const p = FX.prefs();
    const inst = LLM.getInstalled();
    const engine = localStorage.getItem("habla-ingles-backend") || "auto";
    show("settings", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Ajustes</h2></div>
      <div class="screen">
        <label class="row"><span>🔊 Efectos de sonido</span><input type="checkbox" class="switch" id="p-sound" ${p.sound ? "checked" : ""}></label>
        <label class="row"><span>📳 Vibración</span><input type="checkbox" class="switch" id="p-haptics" ${p.haptics ? "checked" : ""}></label>
        <div class="row col">
          <span>🧠 Cerebro de Mia (IA en el celular)</span>
          <small class="muted">${inst ? `${esc(LLM.MODELS[inst.id].name)} · ${esc(LLM.MODELS[inst.id].detail)}` : "No descargado"}</small>
          <div class="inline">
            <button class="btn small ghost" id="m-change">${inst ? "Cambiar modelo" : "Descargar"}</button>
            ${inst ? '<button class="btn small danger" id="m-del">Borrar</button>' : ""}
          </div>
        </div>
        <div class="row col">
          <span>⚡ Motor de la IA</span>
          <small class="muted">Auto prueba GPU y si falla usa CPU. Si Mia se traba o se cierra, elige CPU.</small>
          <div class="chips" id="engine">${["auto", "gpu", "cpu"].map(k =>
            `<button class="chip ${engine === k ? "on" : ""}" data-k="${k}">${k.toUpperCase()}</button>`).join("")}</div>
        </div>
        <div class="spacer"></div>
        <button class="btn ghost" id="reset">Borrar mi progreso</button>
      </div>`);
    $("back").onclick = renderHome;
    $("p-sound").onchange = e => { FX.setPref("sound", e.target.checked); FX.tap(); };
    $("p-haptics").onchange = e => { FX.setPref("haptics", e.target.checked); FX.tap(); };
    $("m-change").onclick = () => Interview.openModelSetup(renderSettings);
    if ($("m-del")) $("m-del").onclick = async () => {
      if (!confirm("¿Borrar el modelo? Tendrás que descargarlo otra vez para usar a Mia.")) return;
      await LLM.remove(); renderSettings();
    };
    $("engine").querySelectorAll(".chip").forEach(c => c.onclick = () => {
      localStorage.setItem("habla-ingles-backend", c.dataset.k);
      FX.toast("Se aplica al abrir la app de nuevo");
      renderSettings();
    });
    $("reset").onclick = () => {
      if (!confirm("¿Seguro? Se borran tus XP, racha, lecciones y entrevistas.")) return;
      localStorage.removeItem(KEY);
      location.reload();
    };
  }

  // ---------- Lección ----------
  let L = null; // lección en curso

  function startLesson(unit) {
    L = { unit, step: 0, cards: unit.items, queue: buildQuestions(unit), qi: 0, firstTry: 0, combo: 0, retried: new Set(), fails: new Map(), total: unit.items.length };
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
        <div class="bar big"><i style="width:${progress}%"></i></div>
        ${L.combo >= 2 ? `<div class="combo">🔥${L.combo}</div>` : ""}
      </div>
      <div class="phase">${phase}</div>`;
  }

  function bindQuit() {
    $("quit").addEventListener("click", () => {
      if (confirm("¿Salir de la lección? Perderás el progreso de esta lección.")) renderHome();
    });
  }

  // Fase 1: aprender
  function renderCard() {
    const item = L.cards[L.step];
    const progress = Math.round((L.step / (L.cards.length * 2)) * 100);
    show("lesson", `
      ${lessonHeader(progress, `Aprende · ${L.step + 1} de ${L.cards.length}`)}
      <div class="screen">
        <div class="card flip-in">
          <div class="en">${esc(item.en)}</div>
          <div class="say">🗣️ ${esc(item.say)}</div>
          <div class="es">${esc(item.es)}</div>
          <button class="speak" id="sp">🔊 Escuchar</button><button class="speak slow" id="sps">🐢 Lento</button>
        </div>
        <div class="spacer"></div>
        <button class="btn" id="next">${L.step === L.cards.length - 1 ? "A practicar" : "Siguiente"}</button>
      </div>`);
    bindQuit();
    $("sp").onclick = () => speak(item.en);
    $("sps").onclick = () => speak(item.en, true);
    $("next").onclick = () => {
      L.step++;
      if (L.step < L.cards.length) renderCard();
      else { FX.toast("💪 ¡A practicar!"); renderQuestion(); }
    };
    speak(item.en);
  }

  // Fase 2: practicar
  function renderQuestion() {
    const q = L.queue[L.qi];
    const progress = Math.round(((L.cards.length + Math.min(L.qi, L.total)) / (L.cards.length * 2)) * 100);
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

    show("lesson", `
      ${lessonHeader(progress, "Practica")}
      <div class="screen">
        ${body}
        <div class="spacer"></div>
        <div id="fb"></div>
        <button class="btn" id="check" disabled>Comprobar</button>
      </div>`);
    bindQuit();

    const sp = $("sp");
    if (sp) sp.onclick = () => speak(q.item.en);
    if (q.type === "listen") setTimeout(() => speak(q.item.en), 250);

    const $check = $("check");
    let getAnswer;

    if (q.type === "build") {
      const $built = $("built");
      const picked = [];
      document.querySelectorAll("#bank .tile").forEach(t => t.addEventListener("click", () => {
        if (t.classList.contains("used") || $check.dataset.state) return;
        FX.pick();
        t.classList.add("used");
        const b = document.createElement("button");
        b.className = "tile pop";
        b.textContent = t.textContent;
        b.onclick = () => {
          if ($check.dataset.state) return;
          FX.tap();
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
        FX.pick();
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
          if (norm(o.dataset.v) === norm(correct)) o.classList.add("right", "pop");
          else if (o.classList.contains("picked")) o.classList.add("wrong", "shake");
        });
      } else {
        FX.animate($("built"), ok ? "pop" : "shake");
      }

      const fb = $("fb");
      if (ok) {
        if (!L.retried.has(q.item)) L.firstTry++;
        L.combo++;
        fb.innerHTML = `<div class="feedback ok slide-up">${pick(["¡Correcto! 🎉", "¡Excelente! ⭐", "¡Eso es! 💪", "¡Perfecto! 🙌"])}<small>${esc(q.item.en)} = ${esc(q.item.es)}</small></div>`;
        FX.correct();
        FX.floatText($check, "+1 XP");
        if (L.combo === 3 || L.combo === 5 || L.combo === 8) setTimeout(() => FX.combo(L.combo), 350);
      } else {
        L.combo = 0;
        L.retried.add(q.item);
        const f = (L.fails.get(q.item) || 0) + 1;
        L.fails.set(q.item, f);
        if (f <= 2) L.queue.push({ item: q.item, type: q.type === "build" ? "es2en" : q.type });
        fb.innerHTML = `<div class="feedback ko slide-up">Respuesta correcta:<small>${esc(correct)}</small></div>`;
        FX.wrong();
      }
      $check.classList.add(ok ? "ok" : "ko");
      speak(q.item.en);
      $check.textContent = "Continuar";
    };
  }

  const pick = a => a[(Math.random() * a.length) | 0];

  function optionsHtml(list) {
    return `<div class="options">${list.map((v, i) => `<button class="opt" style="animation-delay:${i * 60}ms" data-v="${esc(v)}">${esc(v)}</button>`).join("")}</div>`;
  }

  function next() {
    L.qi++;
    if (L.qi < L.queue.length) renderQuestion(); else finishLesson();
  }

  // ---------- Resultado ----------
  function finishLesson() {
    const score = Math.round((L.firstTry / L.total) * 100);
    const xp = 10 + L.firstTry;
    const idx = UNITS.indexOf(L.unit);
    const wasUnlocked = idx + 1 < UNITS.length && isUnlocked(idx + 1);
    const prev = state.done[L.unit.id];
    state.done[L.unit.id] = Math.max(prev || 0, score);
    const wins = addXp(xp);
    const nowUnlocked = idx + 1 < UNITS.length && isUnlocked(idx + 1);

    const emoji = score === 100 ? "🏆" : score >= 70 ? "🎉" : score >= PASS ? "👏" : "💪";
    const title = score === 100 ? "¡Perfecto!" : score >= 70 ? "¡Bien hecho!" : score >= PASS ? "¡Pasaste!" : `Necesitas ${PASS}% para desbloquear la siguiente`;
    show("result", `
      <div class="screen result">
        <div class="emoji bounce">${emoji}</div>
        <h2>${title}</h2>
        ${!wasUnlocked && nowUnlocked ? `<div class="unlock-banner">🔓 Desbloqueaste: ${UNITS[idx + 1].icon} ${esc(UNITS[idx + 1].title)}</div>` : ""}
        <div class="result-grid">
          <div class="result-box"><b id="r-xp">+0</b><span>XP ganados</span></div>
          <div class="result-box"><b id="r-score">0%</b><span>Aciertos al primer intento</span></div>
          <div class="result-box"><b>🔥 ${state.streak}</b><span>Días seguidos</span></div>
          <div class="result-box"><b>${Math.min(state.todayXp, DAILY_GOAL)}/${DAILY_GOAL}</b><span>Meta de hoy</span></div>
        </div>
        <div class="spacer"></div>
        <button class="btn ghost" id="again" style="margin-bottom:12px">Repetir lección</button>
        <button class="btn" id="home">Continuar</button>
      </div>`);
    countUp($("r-xp"), xp, "+");
    countUp($("r-score"), score, "", "%");
    if (score >= PASS) FX.win(); else FX.correct();
    if (!wasUnlocked && nowUnlocked) setTimeout(() => FX.unlock(), 1100);
    celebrate(wins);
    const unit = L.unit;
    $("again").onclick = () => startLesson(unit);
    $("home").onclick = renderHome;
  }

  // Botón atrás de Android
  if (cap && cap.Plugins && cap.Plugins.App) {
    cap.Plugins.App.addListener("backButton", () => {
      if (screenName === "home") cap.Plugins.App.exitApp();
      else { Mic.stop(); Interview.leave(); renderHome(); }
    });
  }
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  // Herramientas compartidas con interview.js
  window.App = { state, save, addXp, celebrate, countUp, show, esc, speak, stopSpeaking, renderHome, $, shuffle, get screen() { return screenName; } };
  document.addEventListener("DOMContentLoaded", renderHome);
})();
