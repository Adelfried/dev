# Habla Inglés

App Android para aprender inglés desde español. Hecha con HTML/JS + Capacitor.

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
