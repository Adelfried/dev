// Micrófono: voz a texto en inglés (reconocimiento de voz de Android).
// window.Mic.listen(onPartial) · window.Mic.stop()
(() => {
  "use strict";

  // ---------- Micrófono (voz a texto en inglés) ----------
  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const SR = isNative ? (cap.Plugins.SpeechRecognition || cap.registerPlugin("SpeechRecognition")) : null;
  const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let webRec = null;

  async function ensurePermission() {
    if (!SR) return;
    const { available } = await SR.available();
    if (!available) throw new Error( "Tu celular no tiene reconocimiento de voz. Instala o activa la app de Google.");
    let p = await SR.checkPermissions();
    if (p.speechRecognition !== "granted") p = await SR.requestPermissions();
    if (p.speechRecognition !== "granted") throw new Error( "Necesito permiso del micrófono para escucharte. Actívalo en Ajustes del celular.");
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
          .catch(e => finish(reject, new Error( "No pude usar el micrófono: " + (e.message || e))));
      });
    }
    if (WebSR) {
      return new Promise((resolve, reject) => {
        webRec = new WebSR();
        webRec.lang = "en-US";
        webRec.interimResults = true;
        let text = "";
        webRec.onresult = ev => { text = Array.from(ev.results).map(r => r[0].transcript).join(" "); onPartial(text); };
        webRec.onerror = ev => reject(new Error( "Micrófono: " + ev.error));
        webRec.onend = () => resolve(text);
        webRec.start();
      });
    }
    throw new Error( "Este dispositivo no tiene reconocimiento de voz. Escribe tu respuesta.");
  }

  function stop() {
    if (SR) SR.stop().catch(() => {});
    if (webRec) try { webRec.stop(); } catch {}
  }

  window.Mic = { listen, stop, supported: !!(SR || WebSR) };
})();
