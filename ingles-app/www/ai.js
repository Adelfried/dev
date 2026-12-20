// IA de conversación (Claude) + reconocimiento de voz en inglés.
// window.AI.chat(...) · window.AI.report(...) · window.Mic.listen(...)
(() => {
  "use strict";

  const MODEL = "claude-opus-5-5";
  const KEY_STORE = "habla-ingles-apikey";
  // Si Claude rechaza un mensaje por seguridad, el servidor reintenta con otro modelo automáticamente.
  const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };

  const { Anthropic, betaJSONSchemaOutputFormat } = window.ClaudeSDK;

  const LEVELS = {
    beginner: "Beginner (A1-A2): use very simple words and short sentences (max 12 words each). Speak slowly and clearly.",
    intermediate: "Intermediate (B1-B2): everyday vocabulary, natural but clear sentences, a few common phrasal verbs.",
    advanced: "Advanced (C1): fully natural spoken English with idioms, phrasal verbs and slang a native would use."
  };

  const TOPICS = {
    free: "Free conversation. Start by asking how their day is going, then follow whatever they want to talk about.",
    me: "Getting to know each other: name, where they are from, work, hobbies, family.",
    food: "At a restaurant in Miami. You are the waiter; they order food and drinks and ask for the check.",
    travel: "At the airport and hotel in New York. You are the staff; they check in, ask for directions and solve a problem.",
    job: "A job interview in English for a remote job. You are the interviewer.",
    social: "Talking about social media and content creation: Instagram, TikTok, viral videos, followers, their goals."
  };

  // ---------- Clave de API ----------
  const getKey = () => localStorage.getItem(KEY_STORE) || "";
  const setKey = k => k ? localStorage.setItem(KEY_STORE, k.trim()) : localStorage.removeItem(KEY_STORE);

  let client = null, clientKey = null;
  function getClient() {
    const key = getKey();
    if (!key) throw new AiError("nokey", "Falta tu clave de API.");
    if (!client || clientKey !== key) {
      // La clave vive solo en este celular y va directo a la API de Anthropic.
      client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 90_000 });
      clientKey = key;
    }
    return client;
  }

  class AiError extends Error {
    constructor(code, message) { super(message); this.code = code; }
  }

  function friendlyError(e) {
    if (e instanceof AiError) return e;
    if (e instanceof Anthropic.AuthenticationError) return new AiError("auth", "La clave de API no es válida. Revísala en Ajustes.");
    if (e instanceof Anthropic.PermissionDeniedError) return new AiError("auth", "Tu clave no tiene permiso para usar este modelo.");
    if (e instanceof Anthropic.RateLimitError) return new AiError("rate", "Demasiadas peticiones o sin saldo. Espera un momento o revisa tu saldo en la consola de Anthropic.");
    if (e instanceof Anthropic.APIConnectionError) return new AiError("net", "Sin conexión. Revisa tu internet e intenta otra vez.");
    if (e instanceof Anthropic.APIError) return new AiError("api", `Error de la IA (${e.status || "?"}). Intenta otra vez.`);
    return new AiError("unknown", "Algo salió mal. Intenta otra vez.");
  }

  function checkStop(res) {
    if (res.stop_reason === "refusal") throw new AiError("refusal", "La IA no pudo responder a eso. Prueba con otro tema.");
    if (res.stop_reason === "max_tokens") throw new AiError("long", "La respuesta salió muy larga. Intenta otra vez.");
  }

  // ---------- Conversación ----------
  const CHAT_SCHEMA = {
    type: "object",
    properties: {
      reply: { type: "string", description: "Your spoken reply in English." },
      es: { type: "string", description: "Spanish translation of reply, natural Latin American Spanish." },
      ideas: {
        type: "array",
        items: { type: "string" },
        description: "Exactly 2 short example answers the student could say next, in English, at their level."
      }
    },
    required: ["reply", "es", "ideas"],
    additionalProperties: false
  };

  function chatSystem(level, topic) {
    return `You are Mia, a warm, upbeat English conversation partner inside a language-learning app. The student is a Spanish speaker from the Dominican Republic.

Level: ${LEVELS[level]}
Scenario: ${TOPICS[topic]}

How to talk:
- This is a spoken conversation: reply in 1 to 3 short sentences, like a real person talking, never a list.
- End every reply with a question or prompt that keeps the student talking.
- Do not correct mistakes during the conversation. Understand what they meant and keep going; a full correction report is given when the conversation ends.
- If they answer in Spanish or get stuck, reply in English and include the English words they need inside your reply so they can repeat them.
- The student's messages come from speech-to-text: ignore punctuation and capitalization, and if a word looks misheard, assume the closest sensible meaning.
- Stay in the scenario, keep it friendly and fun. No emojis (your reply is read aloud).`;
  }

  // history: lista de mensajes de la API (user / assistant) de esta conversación.
  async function chat({ level, topic, history }) {
    try {
      const res = await getClient().beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        system: chatSystem(level, topic),
        messages: history,
        output_config: { effort: "low", format: betaJSONSchemaOutputFormat(CHAT_SCHEMA) },
        ...FALLBACK
      });
      checkStop(res);
      const out = res.parsed_output;
      if (!out || !out.reply) throw new AiError("parse", "No entendí la respuesta de la IA. Intenta otra vez.");
      // Se devuelve el contenido tal cual para mandarlo de vuelta en el próximo turno.
      return { reply: out.reply, es: out.es, ideas: (out.ideas || []).slice(0, 2), assistantContent: res.content };
    } catch (e) {
      throw friendlyError(e);
    }
  }

  // ---------- Reporte final ----------
  const REPORT_SCHEMA = {
    type: "object",
    properties: {
      score: { type: "integer", description: "Overall speaking score from 0 to 100 for this conversation." },
      level_label: { type: "string", description: "Estimated CEFR level with a Spanish label, e.g. 'A2 · Básico'." },
      summary: { type: "string", description: "In Spanish: 2 sentences on how the student did, warm and honest." },
      strengths: { type: "array", items: { type: "string" }, description: "In Spanish: 2-3 specific things they did well." },
      corrections: {
        type: "array",
        description: "The most useful corrections, at most 6, most important first. Only real mistakes.",
        items: {
          type: "object",
          properties: {
            you_said: { type: "string", description: "What the student said, quoted from the transcript." },
            better: { type: "string", description: "The corrected, natural English version." },
            why: { type: "string", description: "In Spanish, one short sentence explaining the rule or why it sounds better." }
          },
          required: ["you_said", "better", "why"],
          additionalProperties: false
        }
      },
      expressions: {
        type: "array",
        description: "3-5 natural expressions a native speaker would use in this same conversation, to sound more fluent.",
        items: {
          type: "object",
          properties: {
            en: { type: "string" },
            es: { type: "string", description: "Meaning in Spanish." },
            when: { type: "string", description: "In Spanish: when to use it, one short sentence." }
          },
          required: ["en", "es", "when"],
          additionalProperties: false
        }
      },
      pronunciation: {
        type: "array",
        items: { type: "string" },
        description: "In Spanish: 0-3 pronunciation tips, only when the speech-to-text shows a word was likely misheard because of pronunciation."
      },
      next_tip: { type: "string", description: "In Spanish: one concrete thing to practice next time." }
    },
    required: ["score", "level_label", "summary", "strengths", "corrections", "expressions", "pronunciation", "next_tip"],
    additionalProperties: false
  };

  const REPORT_SYSTEM = `You are an expert English teacher reviewing a spoken practice conversation between a Spanish-speaking student from the Dominican Republic and Mia, an AI conversation partner.

Review only the student's lines. The transcript comes from speech-to-text, so never correct punctuation or capitalization. Focus on grammar, word choice, unnatural phrasing, and Spanish-influenced mistakes (false friends, literal translations, missing subjects, wrong prepositions, verb tenses).

Be encouraging and specific, like a good coach: praise real progress, and give corrections that will most improve how natural they sound. If the student made almost no mistakes, return few or no corrections and give more advanced expressions instead. Score fairly for their level: a beginner who communicates the idea with simple mistakes can still score 60-75.`;

  async function report({ level, topic, turns }) {
    const transcript = turns.map(t => `${t.role === "user" ? "Student" : "Mia"}: ${t.text}`).join("\n");
    try {
      const res = await getClient().beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        system: REPORT_SYSTEM,
        messages: [{
          role: "user",
          content: `Student level chosen in the app: ${level}\nScenario: ${TOPICS[topic]}\n\n<transcript>\n${transcript}\n</transcript>\n\nWrite the correction report.`
        }],
        output_config: { effort: "medium", format: betaJSONSchemaOutputFormat(REPORT_SCHEMA) },
        ...FALLBACK
      });
      checkStop(res);
      if (!res.parsed_output) throw new AiError("parse", "No pude leer el reporte. Intenta otra vez.");
      return res.parsed_output;
    } catch (e) {
      throw friendlyError(e);
    }
  }

  window.AI = { getKey, setKey, chat, report, TOPICS, AiError };

  // ---------- Micrófono (voz a texto en inglés) ----------
  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const SR = isNative ? (cap.Plugins.SpeechRecognition || cap.registerPlugin("SpeechRecognition")) : null;
  const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let webRec = null;

  async function ensurePermission() {
    if (!SR) return;
    const { available } = await SR.available();
    if (!available) throw new AiError("nomic", "Tu celular no tiene reconocimiento de voz. Instala o activa la app de Google.");
    let p = await SR.checkPermissions();
    if (p.speechRecognition !== "granted") p = await SR.requestPermissions();
    if (p.speechRecognition !== "granted") throw new AiError("perm", "Necesito permiso del micrófono para escucharte. Actívalo en Ajustes del celular.");
  }

  // Escucha hasta que la persona deja de hablar. onPartial recibe el texto en vivo.
  async function listen(onPartial) {
    if (SR) {
      await ensurePermission();
      let last = "";
      const parts = await SR.addListener("partialResults", d => {
        if (d.matches && d.matches[0]) { last = d.matches[0]; onPartial(last); }
      });
      return new Promise((resolve, reject) => {
        let done = false;
        const finish = (fn, v) => { if (done) return; done = true; parts.remove(); state.remove(); fn(v); };
        let state = { remove() {} };
        SR.addListener("listeningState", d => { if (d.status === "stopped") setTimeout(() => finish(resolve, last), 150); })
          .then(h => { state = h; });
        SR.start({ language: "en-US", partialResults: true, popup: false, maxResults: 1 })
          .catch(e => finish(reject, new AiError("mic", "No pude usar el micrófono: " + (e.message || e))));
      });
    }
    if (WebSR) {
      return new Promise((resolve, reject) => {
        webRec = new WebSR();
        webRec.lang = "en-US";
        webRec.interimResults = true;
        let text = "";
        webRec.onresult = ev => { text = Array.from(ev.results).map(r => r[0].transcript).join(" "); onPartial(text); };
        webRec.onerror = ev => reject(new AiError("mic", "Micrófono: " + ev.error));
        webRec.onend = () => resolve(text);
        webRec.start();
      });
    }
    throw new AiError("nomic", "Este dispositivo no tiene reconocimiento de voz. Escribe tu respuesta.");
  }

  function stop() {
    if (SR) SR.stop().catch(() => {});
    if (webRec) try { webRec.stop(); } catch {}
  }

  window.Mic = { listen, stop, supported: !!(SR || WebSR) };
})();
