// IA local: Gemma 4 corriendo dentro del celular con LiteRT-LM (plugin @capgo/capacitor-llm).
// Sin internet y sin clave de API. En el navegador usa respuestas simuladas para probar la interfaz.
window.LLM = (() => {
  "use strict";

  const MODELS = {
    pro: {
      id: "pro", name: "Mia Pro", detail: "Gemma 4 E4B · mejor calidad", approxGB: 4,
      url: "https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/main/gemma-4-E4B-it.litertlm?download=true",
      file: "gemma-4-E4B-it.litertlm"
    },
    lite: {
      id: "lite", name: "Mia Lite", detail: "Gemma 4 E2B · más rápida", approxGB: 2.5,
      url: "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm?download=true",
      file: "gemma-4-E2B-it.litertlm"
    }
  };

  const STORE = "habla-ingles-model";
  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const Plugin = isNative ? (cap.Plugins.CapgoLLM || cap.registerPlugin("CapgoLLM")) : null;
  const FS = isNative ? (cap.Plugins.Filesystem || cap.registerPlugin("Filesystem")) : null;

  const getInstalled = () => { try { return JSON.parse(localStorage.getItem(STORE)) || null; } catch { return null; } };
  const setInstalled = v => v ? localStorage.setItem(STORE, JSON.stringify(v)) : localStorage.removeItem(STORE);

  let ready = false;
  let loading = null;

  // ---------- Descarga ----------
  async function download(id, onProgress) {
    const m = MODELS[id];
    if (!isNative) { // simulación en navegador
      for (let i = 1; i <= 10; i++) { await sleep(120); onProgress(m.approxGB * 1e9 * i / 10); }
      setInstalled({ id, path: "mock/" + m.file });
      return;
    }
    // El plugin no da porcentaje en archivos de más de 2 GB: medimos el tamaño del archivo mientras baja.
    const timer = setInterval(async () => {
      try { const s = await FS.stat({ path: m.file, directory: "DATA" }); onProgress(s.size); } catch {}
    }, 1000);
    try {
      const res = await Plugin.downloadModel({ url: m.url, filename: m.file });
      setInstalled({ id, path: res.path });
    } catch (e) {
      try { await FS.deleteFile({ path: m.file, directory: "DATA" }); } catch {}
      throw new Error(/404|FileNotFound/i.test(String(e && (e.message || e))) ? "notfound" : "net");
    } finally {
      clearInterval(timer);
    }
  }

  async function remove() {
    const inst = getInstalled();
    if (inst && FS) { try { await FS.deleteFile({ path: MODELS[inst.id].file, directory: "DATA" }); } catch {} }
    setInstalled(null);
    ready = false;
  }

  // ---------- Cargar en memoria ----------
  // Intenta GPU (más rápido) y si falla usa CPU; si falta memoria, reduce el contexto.
  async function load(onStatus) {
    if (ready) return;
    if (loading) return loading;
    const inst = getInstalled();
    if (!inst) throw new Error("nomodel");
    loading = (async () => {
      if (!isNative) { await sleep(600); ready = true; return; }
      try { await FS.stat({ path: MODELS[inst.id].file, directory: "DATA" }); }
      catch { setInstalled(null); throw new Error("nomodel"); }
      const saved = localStorage.getItem("habla-ingles-backend");
      const tries = [
        { backend: "gpu", maxTokens: 8192 },
        { backend: "cpu", maxTokens: 8192 },
        { backend: "cpu", maxTokens: 4096 }
      ].filter(t => !saved || t.backend === saved || saved === "auto");
      let lastErr;
      for (const t of tries) {
        try {
          onStatus && onStatus(t.backend === "gpu" ? "Encendiendo la IA (GPU)..." : "Encendiendo la IA (CPU)...");
          await Plugin.setModel({ path: inst.path, modelType: "litertlm", maxTokens: t.maxTokens, topk: 40, temperature: 0.7, backend: t.backend });
          ready = true;
          return;
        } catch (e) { lastErr = e; }
      }
      throw new Error("load: " + (lastErr && (lastErr.message || lastErr)));
    })();
    try { await loading; } finally { loading = null; }
  }

  // ---------- Mensajes ----------
  const handlers = new Map(); // chatId -> { onChunk, resolve, reject, text }
  if (Plugin) {
    Plugin.addListener("textFromAi", e => {
      const h = handlers.get(e.chatId);
      if (h) { h.text += e.text; h.onChunk && h.onChunk(h.text); }
    });
    Plugin.addListener("aiFinished", e => {
      const h = handlers.get(e.chatId);
      if (h) { handlers.delete(e.chatId); h.resolve(h.text); }
    });
    Plugin.addListener("generationError", e => {
      const h = e.chatId ? handlers.get(e.chatId) : [...handlers.values()][0];
      if (h) { handlers.delete(e.chatId || [...handlers.keys()][0]); h.reject(new Error(e.error || "generation")); }
    });
  }

  // Una sola generación a la vez: el modelo comparte memoria.
  let queue = Promise.resolve();
  const enqueue = fn => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };

  async function createChat() {
    if (!isNative) return "mock-" + Math.random();
    try {
      return (await Plugin.createChat()).id;
    } catch {
      // Si el motor no acepta otra conversación, se recarga y se reintenta.
      ready = false;
      await load();
      return (await Plugin.createChat()).id;
    }
  }

  // Abre una conversación nueva. send(texto, onChunk) devuelve la respuesta completa.
  async function session() {
    await load();
    const chatId = await enqueue(createChat);
    return {
      send(text, onChunk) {
        return enqueue(() => new Promise((resolve, reject) => {
          if (!isNative) return mockReply(text, onChunk).then(resolve, reject);
          const h = { onChunk, text: "", resolve, reject };
          handlers.set(chatId, h);
          const t = setTimeout(() => { handlers.delete(chatId); reject(new Error("timeout")); }, 180000);
          const done = fn => v => { clearTimeout(t); fn(v); };
          h.resolve = done(resolve); h.reject = done(reject);
          Plugin.sendMessage({ chatId, message: text }).catch(e => { handlers.delete(chatId); h.reject(e); });
        }));
      }
    };
  }

  // ---------- Simulación para el navegador ----------
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function mockReply(prompt, onChunk) {
    let out;
    if (/FINAL REPORT/.test(prompt)) {
      out = "LEVEL: B1 · Intermedio\nSCORE: 6.5\nSUMMARY: Te comunicas bien y se entiende tu idea, pero tus respuestas son cortas. Da ejemplos concretos.\nTIP: Usa el método STAR en las preguntas de experiencia.\nTIP: Di \"I'm fully available\" en vez de \"yes I can\".\nTIP: Practica el pasado: went, worked, helped.";
    } else if (/MOCK CALL/.test(prompt)) {
      out = "REACTION: Okay, thank you. Can you please check why I was charged twice?\nSCORE: 6\nGOOD: Saludaste con amabilidad y pediste los datos.\nIMPROVE: Faltó mostrar empatía antes de pedir datos.\nBETTER: I'm so sorry about that, I understand how frustrating it is. May I have your account number so I can fix it right away?";
    } else {
      out = "REACTION: Thank you, that's really helpful to know.\nSCORE: 6\nGOOD: Tu respuesta tiene una idea clara y hablaste con seguridad.\nIMPROVE: Fue muy corta. Agrega un ejemplo concreto y usa \"I have experience\" en vez de \"I have experiencie\".\nBETTER: Yes, I do. For the past year I've been helping customers at my family's store, answering their questions and solving complaints.";
    }
    let acc = "";
    for (const w of out.split(/(?<= )/)) { acc += w; onChunk && onChunk(acc); await sleep(12); }
    return acc;
  }

  return { MODELS, isNative, getInstalled, download, remove, load, session, isReady: () => ready };
})();
