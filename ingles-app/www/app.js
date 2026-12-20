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
    goalCelebrated: null, talks: 0, aiLevel: "beginner", aiTopic: "free"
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
    if (e.target.closest(".btn, .close, .chip, .icon-btn, .unit, .ai-card")) FX.tap();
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
    show("home", `
      <header class="top">
        <div class="logo">Habla <span>Inglés</span></div>
        <div class="stats">
          <div class="stat" id="st-streak" title="Racha">🔥 ${state.streak}</div>
          <div class="stat" title="Puntos">⭐ ${state.xp}</div>
          <button class="icon-btn" id="settings" aria-label="Ajustes">⚙️</button>
        </div>
      </header>
      <section class="goal">
        <div class="goal-head">Meta de hoy <small>${state.todayXp}/${DAILY_GOAL} XP</small></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </section>
      <button class="ai-card" id="ai">
        <div class="ai-avatar">🎙️</div>
        <div class="ai-text">
          <div class="ai-title">Habla con Mia <span class="badge">IA</span></div>
          <div class="ai-sub">Conversa en inglés con tu voz. Al final te corrige y te enseña frases nuevas.</div>
        </div>
        <div class="ai-go">›</div>
      </button>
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
      <p class="foot">Tu progreso se guarda en el celular</p>`);

    $("settings").onclick = renderSettings;
    $("ai").onclick = () => (AI.getKey() ? renderAiStart() : renderAiSetup());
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
    const key = AI.getKey();
    show("settings", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Ajustes</h2></div>
      <div class="screen">
        <label class="row"><span>🔊 Efectos de sonido</span><input type="checkbox" class="switch" id="p-sound" ${p.sound ? "checked" : ""}></label>
        <label class="row"><span>📳 Vibración</span><input type="checkbox" class="switch" id="p-haptics" ${p.haptics ? "checked" : ""}></label>
        <div class="row col">
          <span>🤖 Clave de API de Anthropic (para Mia)</span>
          <small class="muted">${key ? "Guardada: ••••" + esc(key.slice(-4)) : "No has puesto una clave"}</small>
          <div class="inline">
            <button class="btn small ghost" id="k-edit">${key ? "Cambiar" : "Poner clave"}</button>
            ${key ? '<button class="btn small danger" id="k-del">Borrar</button>' : ""}
          </div>
        </div>
        <div class="spacer"></div>
        <button class="btn ghost" id="reset">Borrar mi progreso</button>
      </div>`);
    $("back").onclick = renderHome;
    $("p-sound").onchange = e => { FX.setPref("sound", e.target.checked); FX.tap(); };
    $("p-haptics").onchange = e => { FX.setPref("haptics", e.target.checked); FX.tap(); };
    $("k-edit").onclick = () => renderAiSetup(renderSettings);
    if ($("k-del")) $("k-del").onclick = () => { if (confirm("¿Borrar la clave de este celular?")) { AI.setKey(""); renderSettings(); } };
    $("reset").onclick = () => {
      if (!confirm("¿Seguro? Se borran tus XP, racha y lecciones.")) return;
      localStorage.removeItem(KEY);
      location.reload();
    };
  }

  // ---------- IA: configurar clave ----------
  function renderAiSetup(onDone) {
    show("ai-setup", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Activa a Mia</h2></div>
      <div class="screen">
        <div class="card left">
          <p>Mia usa la IA de Claude. Para hablar con ella necesitas tu clave de API de Anthropic.</p>
          <ol class="steps">
            <li>Entra a <b>platform.claude.com</b> y crea una cuenta.</li>
            <li>Carga saldo en <b>Billing</b> (con $5 te dan para muchas conversaciones).</li>
            <li>Ve a <b>API keys</b>, crea una clave y pégala aquí.</li>
          </ol>
          <p class="muted">La clave se guarda solo en este celular. No la compartas.</p>
        </div>
        <input class="input" id="key" type="password" placeholder="sk-ant-..." autocomplete="off" spellcheck="false">
        <div class="spacer"></div>
        <button class="btn" id="save" disabled>Guardar clave</button>
      </div>`);
    const $k = $("key"), $s = $("save");
    $k.oninput = () => { $s.disabled = !/^sk-ant-\S{10,}$/.test($k.value.trim()); };
    $("back").onclick = onDone || renderHome;
    $s.onclick = () => {
      AI.setKey($k.value);
      FX.unlock(); FX.toast("✅ Mia está lista");
      setTimeout(onDone || renderAiStart, 600);
    };
  }

  // ---------- IA: elegir tema ----------
  const TOPIC_LABELS = {
    free: "💬 Libre", me: "🙋 Conocernos", food: "🍔 Restaurante",
    travel: "✈️ Aeropuerto y hotel", job: "💼 Entrevista de trabajo", social: "📱 Redes sociales"
  };
  const LEVEL_LABELS = { beginner: "🌱 Principiante", intermediate: "🌿 Intermedio", advanced: "🌳 Avanzado" };

  function renderAiStart() {
    show("ai-start", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Habla con Mia</h2></div>
      <div class="screen">
        <div class="mia-hero"><div class="mia-face">👩🏽‍🦱</div><p>Hi! I'm Mia. ¿De qué quieres hablar hoy?</p></div>
        <div class="section-title">Tu nivel</div>
        <div class="chips" id="levels">${Object.entries(LEVEL_LABELS).map(([k, v]) =>
          `<button class="chip ${state.aiLevel === k ? "on" : ""}" data-k="${k}">${v}</button>`).join("")}</div>
        <div class="section-title">Tema</div>
        <div class="chips" id="topics">${Object.entries(TOPIC_LABELS).map(([k, v]) =>
          `<button class="chip ${state.aiTopic === k ? "on" : ""}" data-k="${k}">${v}</button>`).join("")}</div>
        <p class="muted center">Toca 🎙️, habla en inglés y suelta. Cuando termines, toca <b>Terminar</b> y Mia te corrige.</p>
        <div class="spacer"></div>
        <button class="btn" id="go">Empezar conversación</button>
      </div>`);
    $("back").onclick = renderHome;
    const pick = (id, field) => $(id).querySelectorAll(".chip").forEach(c => c.onclick = () => {
      $(id).querySelectorAll(".chip").forEach(x => x.classList.remove("on"));
      c.classList.add("on"); state[field] = c.dataset.k; save();
    });
    pick("levels", "aiLevel");
    pick("topics", "aiTopic");
    $("go").onclick = () => startTalk(state.aiLevel, state.aiTopic);
  }

  // ---------- IA: conversación ----------
  let T = null; // conversación en curso

  function startTalk(level, topic) {
    T = { level, topic, history: [], turns: [], busy: false, listening: false };
    show("talk", `
      <div class="talk-top">
        <button class="close" id="quit" aria-label="Salir">✕</button>
        <div class="talk-title"><span class="dot"></span> Mia · ${TOPIC_LABELS[topic]}</div>
        <button class="btn small" id="end" disabled>Terminar</button>
      </div>
      <div class="chat" id="chat"></div>
      <div class="ideas" id="ideas"></div>
      <div class="live" id="live"></div>
      <div class="talk-bar">
        <input class="input" id="txt" placeholder="O escribe en inglés..." autocomplete="off">
        <button class="mic" id="mic" aria-label="Hablar">🎙️</button>
      </div>`);

    $("quit").onclick = () => { if (T.turns.length < 3 || confirm("¿Salir sin ver tus correcciones?")) { Mic.stop(); renderHome(); } };
    $("end").onclick = finishTalk;
    $("mic").onclick = toggleMic;
    if (!Mic.supported) $("mic").classList.add("off");
    $("txt").onkeydown = e => { if (e.key === "Enter" && e.target.value.trim()) { send(e.target.value.trim()); e.target.value = ""; } };

    // Mia saluda primero.
    T.history.push({ role: "user", content: "(The student just opened the conversation. Greet them warmly in one short sentence and start the scenario.)" });
    askMia();
  }

  function bubble(role, text, es) {
    const chat = $("chat");
    if (!chat) return null;
    const b = document.createElement("div");
    b.className = `msg ${role}`;
    b.innerHTML = role === "mia"
      ? `<div class="msg-text">${esc(text)}</div>
         ${es ? `<div class="msg-es">${esc(es)}</div>` : ""}
         <div class="msg-tools"><button class="mini" data-a="say">🔊</button>${es ? '<button class="mini" data-a="es">🇪🇸 Traducir</button>' : ""}</div>`
      : `<div class="msg-text">${esc(text)}</div>`;
    if (role === "mia") {
      b.querySelector('[data-a="say"]').onclick = () => speak(text);
      const tr = b.querySelector('[data-a="es"]');
      if (tr) tr.onclick = () => { b.classList.toggle("show-es"); FX.pick(); };
    }
    chat.appendChild(b);
    chat.scrollTop = chat.scrollHeight;
    return b;
  }

  function typing(on) {
    const chat = $("chat");
    if (!chat) return;
    let t = $("typing");
    if (on && !t) {
      t = document.createElement("div");
      t.id = "typing"; t.className = "msg mia typing";
      t.innerHTML = "<span></span><span></span><span></span>";
      chat.appendChild(t);
      chat.scrollTop = chat.scrollHeight;
    } else if (!on && t) t.remove();
  }

  function setIdeas(list) {
    const box = $("ideas");
    if (!box) return;
    box.innerHTML = list.length ? `<span class="ideas-label">Puedes decir:</span>` +
      list.map(i => `<button class="chip idea">${esc(i)}</button>`).join("") : "";
    box.querySelectorAll(".idea").forEach(c => c.onclick = () => speak(c.textContent));
  }

  function setBusy(b) {
    T.busy = b;
    const m = $("mic"), e = $("end"), x = $("txt");
    if (m) m.disabled = b;
    if (x) x.disabled = b;
    if (e) e.disabled = b || T.turns.filter(t => t.role === "user").length < 2;
  }

  async function askMia() {
    setBusy(true);
    typing(true);
    try {
      const r = await AI.chat({ level: T.level, topic: T.topic, history: T.history });
      if (screenName !== "talk") return;
      T.history.push({ role: "assistant", content: r.assistantContent });
      T.turns.push({ role: "mia", text: r.reply });
      typing(false);
      const b = bubble("mia", r.reply, r.es);
      FX.animate(b, "pop");
      FX.message();
      setIdeas(r.ideas);
      speak(r.reply);
    } catch (e) {
      typing(false);
      if (screenName !== "talk") return;
      // El último mensaje del estudiante sigue en el historial: "Reintentar" lo vuelve a enviar.
      showError(e.message, () => { askMia(); });
      if (e.code === "auth" || e.code === "nokey") setTimeout(() => renderAiSetup(renderAiStart), 1800);
    } finally {
      if (screenName === "talk") setBusy(false);
    }
  }

  function showError(msg, retry) {
    const chat = $("chat");
    if (!chat) return;
    const d = document.createElement("div");
    d.className = "msg error";
    d.innerHTML = `${esc(msg)} <button class="mini">Reintentar</button>`;
    d.querySelector("button").onclick = () => { d.remove(); retry(); };
    chat.appendChild(d);
    chat.scrollTop = chat.scrollHeight;
    FX.haptic("error");
  }

  function send(text) {
    if (T.busy) return;
    stopSpeaking();
    setIdeas([]);
    const b = bubble("you", text);
    FX.animate(b, "pop");
    T.history.push({ role: "user", content: text });
    T.turns.push({ role: "user", text });
    askMia();
  }

  async function toggleMic() {
    if (T.busy) return;
    if (T.listening) { Mic.stop(); return; }
    if (!Mic.supported) { FX.toast("⌨️ Escribe tu respuesta abajo"); return; }
    stopSpeaking();
    T.listening = true;
    const m = $("mic"), live = $("live");
    m.classList.add("on");
    live.textContent = "Te escucho...";
    live.classList.add("show");
    FX.micOn();
    try {
      const text = await Mic.listen(t => { live.textContent = t; });
      FX.micOff();
      if (screenName !== "talk") return;
      if (text && text.trim()) send(text.trim());
      else FX.toast("🤔 No te escuché. Intenta otra vez");
    } catch (e) {
      FX.toast(e.message || "No pude usar el micrófono");
    } finally {
      T.listening = false;
      if (screenName === "talk") { m.classList.remove("on"); live.classList.remove("show"); }
    }
  }

  // ---------- IA: reporte ----------
  async function finishTalk() {
    Mic.stop(); stopSpeaking();
    const talk = T;
    show("report", `
      <div class="screen center-all">
        <div class="loader"></div>
        <h2>Mia está revisando tu conversación...</h2>
        <p class="muted">Buscando errores y frases para que suenes más natural</p>
      </div>`);
    let rep;
    try {
      rep = await AI.report({ level: talk.level, topic: talk.topic, turns: talk.turns });
    } catch (e) {
      show("report", `
        <div class="screen center-all">
          <div class="emoji">😕</div><h2>${esc(e.message)}</h2>
          <div class="spacer"></div>
          <button class="btn" id="retry">Reintentar</button>
          <button class="btn ghost" id="home" style="margin-top:12px">Ir al inicio</button>
        </div>`);
      $("retry").onclick = () => { T = talk; finishTalk(); };
      $("home").onclick = renderHome;
      return;
    }
    if (screenName !== "report") return;
    const userTurns = talk.turns.filter(t => t.role === "user").length;
    const score = Math.max(0, Math.min(100, rep.score | 0));
    const xp = 10 + userTurns * 2 + (score >= 80 ? 10 : 0);
    state.talks++;
    const wins = addXp(xp);
    renderReport(rep, score, xp, talk);
    if (score >= 70) FX.win(); else FX.correct();
    celebrate(wins);
  }

  function renderReport(rep, score, xp, talk) {
    const sayBtn = t => `<button class="mini" data-say="${esc(t)}">🔊</button>`;
    show("report", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">✕</button><h2 class="screen-title">Tu reporte</h2></div>
      <div class="screen">
        <div class="score-card">
          <div class="ring" style="--p:${score}"><b id="score">0</b><small>de 100</small></div>
          <div>
            <div class="level-label">${esc(rep.level_label)}</div>
            <p>${esc(rep.summary)}</p>
            <div class="xp-pill" id="xp">+${xp} XP</div>
          </div>
        </div>

        ${rep.strengths.length ? `<div class="rep-card good"><h3>💪 Lo hiciste bien</h3><ul>${rep.strengths.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>` : ""}

        <div class="rep-card"><h3>✏️ Correcciones</h3>
          ${rep.corrections.length ? rep.corrections.map(c => `
            <div class="fix">
              <div class="fix-bad">✗ ${esc(c.you_said)}</div>
              <div class="fix-good">✓ ${esc(c.better)} ${sayBtn(c.better)}</div>
              <div class="fix-why">${esc(c.why)}</div>
            </div>`).join("") : `<p class="muted">¡Casi sin errores! 🎉</p>`}
        </div>

        <div class="rep-card"><h3>✨ Frases para sonar más natural</h3>
          ${rep.expressions.map(x => `
            <div class="expr">
              <div class="expr-en">${esc(x.en)} ${sayBtn(x.en)}</div>
              <div class="expr-es">${esc(x.es)}</div>
              <div class="fix-why">${esc(x.when)}</div>
            </div>`).join("")}
        </div>

        ${rep.pronunciation.length ? `<div class="rep-card"><h3>🗣️ Pronunciación</h3><ul>${rep.pronunciation.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>` : ""}

        <div class="rep-card tip"><h3>🎯 Para la próxima</h3><p>${esc(rep.next_tip)}</p></div>

        <button class="btn" id="again">Hablar otra vez</button>
        <button class="btn ghost" id="home" style="margin-top:12px">Ir al inicio</button>
      </div>`);
    countUp($("score"), score);
    $("back").onclick = renderHome;
    $("home").onclick = renderHome;
    $("again").onclick = () => startTalk(talk.level, talk.topic);
    $app.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
    document.querySelectorAll(".rep-card").forEach((c, i) => c.style.animationDelay = `${200 + i * 120}ms`);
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
      else { Mic.stop(); renderHome(); }
    });
  }
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  renderHome();
})();
