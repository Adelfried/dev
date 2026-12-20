# Habla Inglés

App Android para aprender inglés desde español. Hecha con HTML/JS + Capacitor.

## Novedades v0.3 · Entrevista de call center con IA en el celular
- **Sin API ni internet:** Mia corre dentro del celular con Gemma 4 (LiteRT-LM, plugin `@capgo/capacitor-llm`). Se descarga una vez: Mia Pro (E4B, ~4 GB, recomendado para S24) o Mia Lite (E2B, ~2.5 GB).
- **Entrevista completa:** reclutador (filtro) → supervisor (operaciones) → llamada de prueba con cliente molesto → cierre. También hay modo rápido (3 preguntas) y solo llamada.
- **Análisis de cada respuesta:** nota del 1 al 10, qué hiciste bien, errores de inglés y de contenido, y una versión mejorada de TU respuesta con audio. Puedes repetir cualquier pregunta.
- **Reporte final:** nivel estimado, veredicto (¿pasarías?), 3 cosas para mejorar y tus respuestas ordenadas de la más floja a la mejor.
- **Preguntas y respuestas modelo:** 12 preguntas típicas de entrevista de BPO con por qué las preguntan, cómo responder, respuesta modelo con audio y frases clave.
- **Lección nueva:** Frases de call center.
- Se quitó la conexión con la API de Claude.

## Qué trae (v0.1)
- 6 unidades, 48 frases: saludos, preséntate, números, comida, redes sociales, viajar.
- Cada lección: 8 tarjetas con audio en inglés (normal y lento) + pronunciación escrita en español.
- Práctica con 4 tipos de ejercicio: qué significa, cómo se dice, escucha y elige, arma la frase.
- XP, racha de días, meta diaria de 30 XP. La siguiente unidad se abre con 60% o más.
- Funciona sin internet. El progreso se guarda en el celular.

## Sacar el APK
Cada push a `ingles-app/` corre el workflow **Habla Inglés · APK** en GitHub Actions.
Al terminar: pestaña Actions → la corrida → Artifacts → `habla-ingles-apk`.

## Probar en la compu
```
npm run serve   # abre http://localhost:8080
```

## Agregar lecciones
Edita `www/data.js`. Cada frase: `{ en, es, say }`.
