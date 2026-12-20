// Entrevista de call center con IA local: simulación, análisis de cada respuesta y reporte.
window.Interview = (() => {
  "use strict";

  const D = window.INTERVIEW;
  const A = () => window.App;
  const $ = id => document.getElementById(id);
  const esc = s => A().esc(s);
  const speak = (t, slow) => A().speak(t, slow);

  const STAGES = {
    screening: "📋 Reclutador · Filtro",
    ops: "🎯 Supervisor · Operaciones",
    call: "📞 Llamada de prueba",
    close: "🤝 Cierre"
  };

  // ================= Instrucciones para el modelo =================
  const RULES = `You are Mia, a friendly but professional recruiter at a large international call center company. You are interviewing a Spanish-speaking candidate from the Dominican Republic for a bilingual customer service agent job. You are also their English coach.

For EVERY candidate answer I send, reply in EXACTLY this format and nothing else:
REACTION: <one short natural spoken sentence reacting to the answer, as the recruiter. Do not ask a question.>
SCORE: <a number from 1 to 10: how good this answer is for a real call center interview, content and English together>
GOOD: <in Spanish, one sentence: what was good>
IMPROVE: <in Spanish, one or two sentences: the most important English mistakes (quote the wrong words and give the correct ones) and what content is missing>
BETTER: <an improved version of the candidate's own answer in natural, professional English, 2 to 4 sentences, keeping their ideas and personal facts>

Rules:
- The answer comes from speech-to-text: ignore punctuation and capitalization.
- Be honest and strict like a real recruiter: very short, vague or off-topic answers get 4 or less. A complete, clear answer with small mistakes gets 7 or 8.
- Do not invent personal facts. If they need an example, keep it generic.
- Never write anything outside the five lines.`;

  function questionPrompt(n, item, answer) {
    return `Question ${n}: "${item.q}"
What recruiters look for (in Spanish): ${item.tip}
Candidate's answer: "${answer}"`;
  }

  function callPrompt(call, answer, first) {
    const start = first
      ? `MOCK CALL starts now. From now on you play the CUSTOMER, not the recruiter. The candidate is the call center agent.
Customer profile: ${call.setup}
You (the customer) opened the call saying: "${call.opening}"
Keep the same five-line format. REACTION is what the customer says next: 1 or 2 natural sentences, stay in character, become calmer if the agent shows empathy. If the agent has fully solved the problem, thank them and say goodbye.
SCORE, GOOD, IMPROVE and BETTER evaluate the agent's line: greeting, empathy, polite phrases, asking for the account details, taking ownership and clear English.\n\n`
      : "MOCK CALL continues.\n";
    return `${start}Agent said: "${answer}"`;
  }

  const FINAL_PROMPT = `FINAL REPORT. The interview is over. Look at all the candidate's answers and reply in EXACTLY this format and nothing else:
LEVEL: <estimated CEFR level with a Spanish label, for example "B1 · Intermedio">
SCORE: <overall score from 1 to 10>
SUMMARY: <in Spanish, two sentences: overall impression and whether they would pass this interview>
TIP: <in Spanish, the most important thing to improve>
TIP: <in Spanish, second tip>
TIP: <in Spanish, third tip>`;

  // Lee "CLAVE: valor" línea por línea. Tolera texto extra y negritas.
  function parse(text) {
    const out = { TIP: [] };
    let key = null;
    for (const raw of text.replace(/\*\*/g, "").split("\n")) {
      const m = raw.match(/^\s*[-*]?\s*(REACTION|SCORE|GOOD|IMPROVE|BETTER|LEVEL|SUMMARY|TIP)\s*[:：]\s*(.*)$/i);
      if (m) {
        key = m[1].toUpperCase();
        if (key === "TIP") out.TIP.push(m[2].trim());
        else out[key] = m[2].trim();
      } else if (key && raw.trim()) {
        if (key === "TIP") out.TIP[out.TIP.length - 1] += " " + raw.trim();
        else out[key] += " " + raw.trim();
      }
    }
    if (out.SCORE != null) {
      const n = parseFloat(String(out.SCORE).replace(",", "."));
      out.SCORE = isNaN(n) ? null : Math.max(1, Math.min(10, n));
    }
    return out;
  }

  // ================= Menú de entrevista =================
  function openMenu() {
    if (!needModel(openMenu)) return;
    A().show("int-menu", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Entrevista</h2></div>
      <div class="screen">
        <div class="mia-hero"><div class="mia-face">👩🏽‍💼</div><p>Hi! I'm Mia. Voy a entrevistarte como en un call center de verdad. Responde en inglés con tu voz.</p></div>
        <button class="mode" id="full"><b>🏢 Entrevista completa</b><span>8 preguntas + llamada de prueba · ~20 min</span></button>
        <button class="mode" id="quick"><b>⚡ Entrevista rápida</b><span>3 preguntas clave · ~5 min</span></button>
        <button class="mode" id="calls"><b>📞 Solo llamada de prueba</b><span>Atiende a un cliente molesto</span></button>
        <p class="muted center">Después de cada respuesta Mia la analiza en silencio. Toca la nota en tu mensaje para ver cómo mejorarla.</p>
      </div>`);
    $("back").onclick = A().renderHome;
    $("full").onclick = () => start("full");
    $("quick").onclick = () => start("quick");
    $("calls").onclick = openCalls;
  }

  function openCalls() {
    if (!needModel(openCalls)) return;
    A().show("int-calls", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Llamada de prueba</h2></div>
      <div class="screen">
        <p class="muted">Tú eres el agente. Mia es el cliente. Usa las frases de agente: saluda, muestra empatía, pide los datos y resuelve.</p>
        ${D.calls.map(c => `<button class="mode" data-id="${c.id}"><b>📞 ${esc(c.title)}</b><span>${esc(c.opening)}</span></button>`).join("")}
        <div class="section-title">Frases de agente</div>
        <div class="rep-card">${D.agentPhrases.map(p => `
          <div class="expr"><div class="expr-en">${esc(p.en)} <button class="mini" data-say="${esc(p.en)}">🔊</button></div><div class="fix-why">${esc(p.es)}</div></div>`).join("")}
        </div>
      </div>`);
    $("back").onclick = A().renderHome;
    document.querySelectorAll(".mode[data-id]").forEach(b => b.onclick = () => start("call", { call: D.calls.find(c => c.id === b.dataset.id) }));
    document.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
  }

  // ================= Estudio: preguntas y respuestas modelo =================
  function openStudy() {
    A().show("study", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Preguntas de entrevista</h2></div>
      <div class="screen">
        <p class="muted">Las preguntas que más se repiten en entrevistas de call center. Toca una para ver la respuesta modelo y practicarla.</p>
        ${["screening", "ops", "close"].map(st => `
          <div class="section-title">${STAGES[st]}</div>
          ${D.questions.filter(q => q.stage === st).map(q => `
            <button class="q-item" data-id="${q.id}">
              <div><b>${esc(q.q)}</b><small>${esc(q.es)}</small></div>
              <span>${bestBadge(q.id)}</span>
            </button>`).join("")}`).join("")}
      </div>`);
    $("back").onclick = A().renderHome;
    document.querySelectorAll(".q-item").forEach(b => b.onclick = () => openQuestion(b.dataset.id));
  }

  function bestBadge(id) {
    const b = (A().state.best || {})[id];
    return b ? `<i class="score-chip ${scoreClass(b)}">${b.toFixed(0)}/10</i>` : "›";
  }

  function openQuestion(id) {
    const q = D.questions.find(x => x.id === id);
    A().show("study-q", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Pregunta</h2></div>
      <div class="screen">
        <div class="card left">
          <div class="expr-en" style="font-size:22px">${esc(q.q)} <button class="mini" data-say="${esc(q.q)}">🔊</button></div>
          <div class="expr-es">${esc(q.es)}</div>
        </div>
        <div class="rep-card"><h3>🤔 Por qué la preguntan</h3><p>${esc(q.why)}</p></div>
        <div class="rep-card tip"><h3>💡 Cómo responder</h3><p>${esc(q.tip)}</p></div>
        <div class="rep-card good"><h3>⭐ Respuesta modelo</h3>
          <p class="model-answer">${esc(q.model)}</p>
          <div class="inline" style="margin-top:10px"><button class="mini" data-say="${esc(q.model)}">🔊 Escuchar</button><button class="mini" data-slow="${esc(q.model)}">🐢 Lento</button></div>
          <p class="muted" style="margin-top:10px">Cambia los datos por los tuyos (nombre, trabajo, experiencia). No la memorices palabra por palabra.</p>
        </div>
        <div class="rep-card"><h3>🔑 Frases clave</h3>
          <div class="chips">${q.keys.map(k => `<button class="chip idea" data-say="${esc(k)}">${esc(k)}</button>`).join("")}</div>
        </div>
        <button class="btn" id="practice">🎙️ Practicar esta pregunta con Mia</button>
      </div>`);
    $("back").onclick = openStudy;
    document.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
    document.querySelectorAll("[data-slow]").forEach(b => b.onclick = () => speak(b.dataset.slow, true));
    $("practice").onclick = () => { if (needModel(() => openQuestion(id))) start("single", { q }); };
  }

  // ================= Descarga del modelo =================
  function needModel(back) {
    if (LLM.getInstalled()) return true;
    openModelSetup(back);
    return false;
  }

  function openModelSetup(onDone) {
    const cur = LLM.getInstalled();
    let choice = cur ? cur.id : "pro";
    A().show("model", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">‹</button><h2 class="screen-title">Descarga el cerebro de Mia</h2></div>
      <div class="screen">
        <div class="card left">
          <p>Mia es una IA que corre <b>dentro de tu celular</b>: sin internet, sin pagar y sin enviar tu voz a ningún lado.</p>
          <p class="muted">Se descarga una sola vez. Usa Wi-Fi y deja la app abierta mientras baja.</p>
        </div>
        ${Object.values(LLM.MODELS).map(m => `
          <button class="mode pick ${choice === m.id ? "on" : ""}" data-id="${m.id}">
            <b>${m.id === "pro" ? "🧠" : "⚡"} ${esc(m.name)} ${m.id === "pro" ? '<span class="badge">Recomendado S24</span>' : ""}</b>
            <span>${esc(m.detail)} · unos ${m.approxGB} GB</span>
          </button>`).join("")}
        <div id="dl" class="dl"></div>
        <div class="spacer"></div>
        <button class="btn" id="go">Descargar</button>
      </div>`);
    $("back").onclick = onDone || A().renderHome;
    document.querySelectorAll(".pick").forEach(b => b.onclick = () => {
      document.querySelectorAll(".pick").forEach(x => x.classList.remove("on"));
      b.classList.add("on"); choice = b.dataset.id;
    });
    $("go").onclick = async () => {
      const go = $("go");
      go.disabled = true; go.textContent = "Descargando...";
      document.querySelectorAll(".pick").forEach(x => x.disabled = true);
      const t0 = Date.now();
      const m = LLM.MODELS[choice];
      const dl = $("dl");
      const paint = bytes => {
        if (!$("dl")) return;
        const gb = bytes / 1e9;
        const pct = Math.min(99, (gb / m.approxGB) * 100);
        const min = Math.floor((Date.now() - t0) / 60000);
        dl.innerHTML = `<div class="bar big"><i style="width:${pct}%"></i></div><p class="muted center">${gb.toFixed(2)} GB descargados · ${min} min</p>`;
      };
      paint(0);
      try {
        if (cur && cur.id !== choice) await LLM.remove();
        await LLM.download(choice, paint);
        FX.unlock(); FX.confetti(80); FX.toast("✅ ¡Mia está lista!");
        setTimeout(() => (onDone || openMenu)(), 900);
      } catch (e) {
        FX.haptic("error");
        dl.innerHTML = `<div class="msg error">${e.message === "notfound"
          ? `No encontré ${esc(m.name)} en el servidor. Prueba con ${choice === "pro" ? "Mia Lite" : "Mia Pro"}.`
          : "Se cortó la descarga. Revisa tu Wi-Fi y vuelve a intentarlo."}</div>`;
        go.disabled = false; go.textContent = "Reintentar";
        document.querySelectorAll(".pick").forEach(x => x.disabled = false);
      }
    };
  }

  // ================= Simulación =================
  let I = null; // entrevista en curso

  function buildPlan(mode, opts) {
    const Q = id => D.questions.find(q => q.id === id);
    const shuffle = A().shuffle;
    if (mode === "quick") return [Q("about"), Q("angry"), Q("hire")].map(q => ({ type: "q", q }));
    if (mode === "single") return [{ type: "q", q: opts.q }];
    if (mode === "call") return [{ type: "call", call: opts.call }];
    const ops = ["angry", ...shuffle(["pressure", "dont_know", "good_service", "strength", "five_years"]).slice(0, 2)];
    return [
      ...["about", "why_cc", shuffle(["experience", "shifts"])[0]].map(id => ({ type: "q", q: Q(id) })),
      ...ops.map(id => ({ type: "q", q: Q(id) })),
      { type: "call", call: shuffle(D.calls)[0] },
      ...["hire", "questions"].map(id => ({ type: "q", q: Q(id) }))
    ];
  }

  async function start(mode, opts = {}) {
    leave();
    I = { mode, plan: buildPlan(mode, opts), idx: 0, answers: [], pending: 0, callTurns: 0, firstMsg: true, chat: null, over: false, id: Date.now() };
    const myId = I.id;
    A().show("int-load", `
      <div class="screen center-all">
        <div class="loader"></div>
        <h2 id="load-msg">Despertando a Mia...</h2>
        <p class="muted">La primera vez puede tardar hasta un minuto</p>
      </div>`);
    try {
      await LLM.load(msg => { const el = $("load-msg"); if (el) el.textContent = msg; });
      if (!I || I.id !== myId) return;
      I.chat = await LLM.session();
    } catch (e) {
      if (!I || I.id !== myId) return;
      const nomodel = e.message === "nomodel";
      A().show("int-load", `
        <div class="screen center-all">
          <div class="emoji">😕</div>
          <h2>${nomodel ? "Falta descargar el modelo" : "Mia no pudo encender"}</h2>
          <p class="muted">${nomodel ? "" : "Cierra otras apps y prueba otra vez. Si sigue fallando, en Ajustes cambia el motor a CPU o usa Mia Lite."}</p>
          <div class="spacer"></div>
          <button class="btn" id="retry">${nomodel ? "Descargar" : "Reintentar"}</button>
          <button class="btn ghost" id="home" style="margin-top:12px">Ir al inicio</button>
        </div>`);
      $("retry").onclick = () => nomodel ? openModelSetup(() => start(mode, opts)) : start(mode, opts);
      $("home").onclick = A().renderHome;
      return;
    }
    renderRoom();
    const intro = mode === "call" ? "" : (mode === "single" ? "Let's practice this question." : D.greeting);
    if (intro) addMia(intro);
    askCurrent(intro);
  }

  function leave() {
    if (I) { I.over = true; I = null; }
    Mic.stop();
  }

  function renderRoom() {
    A().show("interview", `
      <div class="talk-top">
        <button class="close" id="quit" aria-label="Salir">✕</button>
        <div class="talk-title"><span class="dot"></span> <span id="stage"></span></div>
        <button class="btn small" id="end">Terminar</button>
      </div>
      <div class="bar int-progress"><i id="prog" style="width:0%"></i></div>
      <div class="chat" id="chat"></div>
      <div class="live" id="live"></div>
      <div class="talk-bar">
        <input class="input" id="txt" placeholder="O escribe en inglés..." autocomplete="off">
        <button class="mic" id="mic" aria-label="Hablar">🎙️</button>
      </div>`);
    $("quit").onclick = () => { if (!I.answers.length || confirm("¿Salir sin ver tu reporte?")) { leave(); A().renderHome(); } };
    $("end").onclick = () => { if (I.answers.length) finish(); else { leave(); A().renderHome(); } };
    $("mic").onclick = toggleMic;
    if (!Mic.supported) $("mic").classList.add("off");
    $("txt").onkeydown = e => { if (e.key === "Enter" && e.target.value.trim()) { answer(e.target.value.trim()); e.target.value = ""; } };
  }

  function current() { return I.plan[I.idx]; }

  function setHeader() {
    const it = current();
    const st = $("stage");
    if (!st || !it) return;
    st.textContent = `${STAGES[it.type === "call" ? "call" : it.q.stage]} · ${I.idx + 1}/${I.plan.length}`;
    $("prog").style.width = `${(I.idx / I.plan.length) * 100}%`;
  }

  // Mia hace la pregunta actual (o el cliente abre la llamada).
  function askCurrent(prefixSpoken = "") {
    const it = current();
    setHeader();
    if (it.type === "call") {
      addNote(`📞 Llamada de prueba: "${it.call.title}". Tú eres el agente. Empieza saludando como en un call center.`);
      const b = addMia(it.call.opening, { customer: true });
      FX.animate(b, "pop");
      speak((prefixSpoken ? prefixSpoken + " " : "") + it.call.opening);
      return;
    }
    const b = addMia(it.q.q, { es: it.q.es, tip: it.q.tip, question: true });
    FX.animate(b, "pop");
    FX.message();
    speak((prefixSpoken ? prefixSpoken + " " : "") + it.q.q);
  }

  // ---------- Burbujas ----------
  function scrollChat() { const c = $("chat"); if (c) c.scrollTop = c.scrollHeight; }

  function addMia(text, o = {}) {
    const chat = $("chat");
    if (!chat) return null;
    const b = document.createElement("div");
    b.className = `msg mia${o.customer ? " customer" : ""}`;
    b.innerHTML = `
      ${o.customer ? '<div class="who">📞 Cliente</div>' : ""}
      <div class="msg-text">${esc(text)}</div>
      ${o.es ? `<div class="msg-es">${esc(o.es)}</div>` : ""}
      ${o.tip ? `<div class="msg-tip">💡 ${esc(o.tip)}</div>` : ""}
      <div class="msg-tools">
        <button class="mini" data-a="say">🔊</button>
        ${o.es ? '<button class="mini" data-a="es">🇪🇸</button>' : ""}
        ${o.tip ? '<button class="mini" data-a="tip">💡 Pista</button>' : ""}
      </div>`;
    b.querySelector('[data-a="say"]').onclick = () => speak(b.querySelector(".msg-text").textContent);
    const es = b.querySelector('[data-a="es"]'); if (es) es.onclick = () => { b.classList.toggle("show-es"); FX.pick(); };
    const tp = b.querySelector('[data-a="tip"]'); if (tp) tp.onclick = () => { b.classList.toggle("show-tip"); FX.pick(); };
    chat.appendChild(b);
    scrollChat();
    return b;
  }

  function addNote(text) {
    const chat = $("chat");
    if (!chat) return;
    const d = document.createElement("div");
    d.className = "note";
    d.textContent = text;
    chat.appendChild(d);
    scrollChat();
  }

  function addYou(rec) {
    const chat = $("chat");
    const b = document.createElement("div");
    b.className = "msg you";
    b.innerHTML = `<div class="msg-text">${esc(rec.text)}</div><button class="eval pending">⏳ Mia está analizando...</button><div class="eval-box"></div>`;
    chat.appendChild(b);
    FX.animate(b, "pop");
    scrollChat();
    rec.el = b;
    return b;
  }

  function paintEval(rec) {
    const b = rec.el;
    if (!b || !b.isConnected) return;
    const btn = b.querySelector(".eval"), box = b.querySelector(".eval-box");
    if (rec.error) { btn.className = "eval bad"; btn.textContent = "⚠️ No se pudo analizar"; return; }
    const e = rec.eval;
    btn.className = `eval ${scoreClass(e.SCORE)}`;
    btn.innerHTML = `${e.SCORE != null ? e.SCORE.toFixed(0) + "/10" : "✓"} · Ver cómo mejorar ▾`;
    box.innerHTML = feedbackHtml(e, rec);
    btn.onclick = () => { b.classList.toggle("open"); FX.pick(); scrollChat(); };
    box.querySelectorAll("[data-say]").forEach(x => x.onclick = () => speak(x.dataset.say));
    const again = box.querySelector("[data-again]");
    if (again) again.onclick = () => retryQuestion(rec);
    FX.animate(btn, "pop");
    FX.haptic("light");
  }

  function feedbackHtml(e, rec) {
    return `
      ${e.GOOD ? `<div class="fb-line good">💪 ${esc(e.GOOD)}</div>` : ""}
      ${e.IMPROVE ? `<div class="fb-line">✏️ ${esc(e.IMPROVE)}</div>` : ""}
      ${e.BETTER ? `<div class="fb-better"><small>Mejor así:</small>${esc(e.BETTER)} <button class="mini" data-say="${esc(e.BETTER)}">🔊</button></div>` : ""}
      ${rec && rec.type === "q" && I && !I.over ? `<button class="mini" data-again>🔁 Responder esta otra vez</button>` : ""}`;
  }

  const scoreClass = s => s == null ? "" : s >= 8 ? "great" : s >= 6 ? "ok" : "bad";

  // ---------- Respuesta del candidato ----------
  function answer(text) {
    if (!I || I.over) return;
    A().stopSpeaking();
    const it = current();
    if (!it) return;
    const rec = { type: it.type, q: it.q, call: it.call, text, eval: null, n: I.answers.length + 1 };
    I.answers.push(rec);
    addYou(rec);

    const prompt = it.type === "call"
      ? callPrompt(it.call, text, I.callTurns === 0)
      : questionPrompt(rec.n, it.q, text);
    const withRules = I.firstMsg ? RULES + "\n\n" + prompt : prompt;
    I.firstMsg = false;

    // Qué sigue en la entrevista
    let moveOn = true;
    if (it.type === "call") { I.callTurns++; moveOn = I.callTurns >= 4; }
    const myI = I;
    let reacted = false;
    I.pending++;

    const onReaction = reaction => {
      if (reacted || myI.over) return;
      reacted = true;
      if (it.type === "call") {
        const ended = /\b(bye|goodbye|have a (great|nice|good) day)\b/i.test(reaction);
        const b = addMia(reaction, { customer: true }); FX.animate(b, "pop"); FX.message();
        if (ended) moveOn = true;
        if (moveOn) { speak(reaction); next(true); }
        else speak(reaction);
      } else {
        const b = addMia(reaction); FX.animate(b, "pop");
        next(false, reaction);
      }
    };

    myI.chat.send(withRules, partial => {
      // La reacción se muestra apenas llega, sin esperar el análisis completo.
      const m = partial.match(/REACTION\s*[:：]\s*(.+?)\s*\n/i);
      if (m) onReaction(m[1].replace(/\*\*/g, "").trim());
    }).then(full => {
      if (myI.over) return;
      const e = parse(full);
      if (!reacted) onReaction(e.REACTION || (it.type === "call" ? "Okay." : "Thank you."));
      rec.eval = e;
      if (e.SCORE != null && rec.type === "q") {
        const best = A().state.best || (A().state.best = {});
        best[rec.q.id] = Math.max(best[rec.q.id] || 0, e.SCORE); A().save();
      }
      paintEval(rec);
    }).catch(() => {
      if (myI.over) return;
      rec.error = true;
      if (!reacted) onReaction(it.type === "call" ? "Okay, go on." : "Okay, thank you.");
      paintEval(rec);
    }).finally(() => { myI.pending--; });
  }

  // Avanza a la siguiente pregunta (o termina).
  function next(fromCall, spokenReaction = "") {
    I.idx++;
    if (I.idx >= I.plan.length) {
      $("prog").style.width = "100%";
      const closing = I.mode === "single" || I.mode === "call" ? "Great job. Let's see your feedback." : D.closing;
      setTimeout(() => {
        if (!I || I.over) return;
        addMia(closing);
        speak((spokenReaction ? spokenReaction + " " : "") + closing);
        const chat = $("chat");
        const btn = document.createElement("button");
        btn.className = "btn"; btn.textContent = "Ver mi reporte"; btn.style.margin = "10px 0";
        btn.onclick = finish;
        chat.appendChild(btn); scrollChat();
        FX.correct();
      }, 500);
      return;
    }
    setTimeout(() => { if (I && !I.over) askCurrent(fromCall ? "" : spokenReaction); }, 400);
  }

  function retryQuestion(rec) {
    if (!I || I.over) return;
    I.plan.splice(I.idx, 0, { type: "q", q: rec.q });
    addNote("🔁 Vamos otra vez con esa pregunta.");
    askCurrent();
  }

  async function toggleMic() {
    if (!I) return;
    if (I.listening) { Mic.stop(); return; }
    if (!Mic.supported) { FX.toast("⌨️ Escribe tu respuesta abajo"); return; }
    A().stopSpeaking();
    I.listening = true;
    const m = $("mic"), live = $("live"), myI = I;
    m.classList.add("on"); live.textContent = "Te escucho..."; live.classList.add("show");
    FX.micOn();
    try {
      const text = await Mic.listen(t => { live.textContent = t; });
      FX.micOff();
      if (myI.over) return;
      if (text && text.trim()) answer(text.trim());
      else FX.toast("🤔 No te escuché. Intenta otra vez");
    } catch (e) {
      FX.toast(e.message || "No pude usar el micrófono");
    } finally {
      myI.listening = false;
      if (A().screen === "interview") { m.classList.remove("on"); live.classList.remove("show"); }
    }
  }

  // ================= Reporte =================
  async function finish() {
    if (!I) return;
    const myI = I;
    Mic.stop(); A().stopSpeaking();
    A().show("int-report", `
      <div class="screen center-all">
        <div class="loader"></div>
        <h2>Mia está preparando tu reporte...</h2>
        <p class="muted" id="rep-msg">Revisando cada respuesta</p>
      </div>`);
    // Espera a que terminen los análisis pendientes.
    while (myI.pending > 0 && !myI.over) await new Promise(r => setTimeout(r, 300));
    let summary = {};
    if (myI.mode === "full" || myI.mode === "quick") {
      try {
        const el = $("rep-msg"); if (el) el.textContent = "Calculando tu nivel";
        summary = parse(await myI.chat.send(FINAL_PROMPT));
      } catch { summary = {}; }
    }
    if (myI.over && I !== myI) return;
    myI.over = true;
    renderReport(myI, summary);
  }

  function renderReport(it, summary) {
    const scored = it.answers.filter(a => a.eval && a.eval.SCORE != null);
    const avg = scored.length ? scored.reduce((s, a) => s + a.eval.SCORE, 0) / scored.length : 0;
    const score = summary.SCORE != null ? (summary.SCORE + avg) / 2 : avg;
    const level = summary.LEVEL || "";
    const xp = 10 + it.answers.length * 3 + (score >= 8 ? 10 : 0);
    const wins = A().addXp(xp);
    if (it.mode === "full" || it.mode === "quick") {
      const st = A().state;
      st.interviews = [{ date: new Date().toISOString().slice(0, 10), score, level, mode: it.mode }, ...(st.interviews || [])].slice(0, 20);
      A().save();
    }
    const prev = (A().state.interviews || [])[1];
    const sorted = it.answers.slice().sort((a, b) => (a.eval?.SCORE ?? 99) - (b.eval?.SCORE ?? 99));
    const verdict = score >= 8 ? "¡Pasarías la entrevista! 🎉" : score >= 6.5 ? "Vas cerca. Pule las respuestas en rojo." : "Todavía no. Practica las respuestas de abajo.";

    A().show("int-report", `
      <div class="lesson-top"><button class="close" id="back" aria-label="Volver">✕</button><h2 class="screen-title">Tu reporte</h2></div>
      <div class="screen">
        <div class="score-card">
          <div class="ring" style="--p:${score * 10}"><b id="score">0</b><small>de 10</small></div>
          <div>
            ${level ? `<div class="level-label">${esc(level)}</div>` : ""}
            <p><b>${verdict}</b>${summary.SUMMARY ? "<br>" + esc(summary.SUMMARY) : ""}</p>
            <div class="xp-pill">+${xp} XP</div>
            ${prev ? `<div class="muted" style="margin-top:6px">Anterior: ${prev.score.toFixed(1)}/10 ${score > prev.score ? "📈" : ""}</div>` : ""}
          </div>
        </div>
        ${summary.TIP && summary.TIP.length ? `<div class="rep-card tip"><h3>🎯 Lo que más debes mejorar</h3><ul>${summary.TIP.slice(0, 3).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        <div class="section-title">Respuesta por respuesta · de la más floja a la mejor</div>
        ${sorted.map(a => `
          <div class="rep-card answer ${scoreClass(a.eval?.SCORE)}">
            <div class="ans-head">
              <b>${esc(a.type === "call" ? "📞 " + a.call.title : a.q.q)}</b>
              <i class="score-chip ${scoreClass(a.eval?.SCORE)}">${a.eval?.SCORE != null ? a.eval.SCORE.toFixed(0) + "/10" : "—"}</i>
            </div>
            <div class="fix-bad nostrike">🗣️ ${esc(a.text)}</div>
            ${a.eval ? feedbackHtml(a.eval, null) : `<p class="muted">No se pudo analizar esta respuesta.</p>`}
            ${a.type === "q" ? `<button class="mini" data-study="${a.q.id}">📚 Ver respuesta modelo</button>` : ""}
          </div>`).join("")}
        <button class="btn" id="again">Entrevistarme otra vez</button>
        <button class="btn ghost" id="home" style="margin-top:12px">Ir al inicio</button>
      </div>`);
    animateScore($("score"), score);
    $("back").onclick = A().renderHome;
    $("home").onclick = A().renderHome;
    $("again").onclick = () => start(it.mode === "single" ? "quick" : it.mode, it.mode === "call" ? { call: it.plan[0].call } : {});
    document.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speak(b.dataset.say));
    document.querySelectorAll("[data-study]").forEach(b => b.onclick = () => openQuestion(b.dataset.study));
    document.querySelectorAll(".rep-card").forEach((c, i) => c.style.animationDelay = `${200 + i * 100}ms`);
    if (score >= 7) FX.win(); else FX.correct();
    A().celebrate(wins);
  }

  function animateScore(el, to) {
    const t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, (t - t0) / 900);
      el.textContent = (to * (1 - Math.pow(1 - k, 3))).toFixed(1);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  return { openMenu, openCalls, openStudy, openModelSetup, leave, _parse: parse };
})();
