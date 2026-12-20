# Habla Inglés

App Android para aprender inglés desde español. Hecha con HTML/JS + Capacitor.

## Novedades v0.2
- **Habla con Mia (IA):** conversación por voz en inglés con 6 temas y 3 niveles. Mia responde en voz alta, traduce al español si tocas 🇪🇸 y te sugiere qué decir.
- **Reporte al terminar:** puntuación, nivel estimado, correcciones (lo que dijiste → cómo se dice mejor → por qué), frases para sonar natural y tips de pronunciación.
- **Efectos:** sonidos, vibración, confeti, combos de respuestas seguidas, animaciones y celebración al cumplir la meta o desbloquear unidades.
- **Ajustes:** sonido y vibración on/off, clave de API, borrar progreso.

### Cómo activar a Mia
Necesita una clave de API de Anthropic (platform.claude.com → API keys). Se pega en la app y se guarda solo en el celular.
Usa el modelo `claude-opus-5-5`. Si algún día la app se comparte con otras personas, hay que pasar la clave a un servidor propio en vez de dejarla en el celular.

Para actualizar el SDK de la IA: `npm run build:sdk` (genera `www/vendor/claude-sdk.js`).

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
