# ADR-027 — CSS: navegadores objetivo, prefijos automáticos y tokens

Estado: aceptado. Fecha: 2026-12-04. Decisión del titular: misma identidad visual, pulida; navegadores de los últimos dos años; entrega en varias PR.

## Contexto

Los estilos se escribían a mano y sin prefijos, salvo algunos sueltos. Safari 16.4–17 necesita `-webkit-backdrop-filter`, así que la pausa y los avisos se veían sin difuminar en él. `theme.css` era una línea minificada difícil de mantener, y los componentes repetían colores, radios y capas con valores sueltos.

## Decisión

1. **Navegadores objetivo** en `apps/web/css-targets.ts`: Chrome/Edge 111+, Firefox 113+, Safari e iOS 16.4+ y Samsung Internet 22+. Es lo que ya exige el resto de la app (`color-mix`, `:has`, workers de módulo).
2. **Lightning CSS** (ya incluido en Vite) transforma y minimiza el CSS con esos objetivos, en desarrollo y en la build. Añade los prefijos y alternativas que hacen falta y quita los que sobran. El CSS se escribe sin prefijos. Las excepciones son las propiedades sin estándar (`-webkit-font-smoothing`, `-webkit-tap-highlight-color`) y las de máscara compuesta que Lightning no traduce.
3. **Tokens** en `apps/web/src/theme.css`, legible y por secciones: paleta, velos, tarjetas, formas, foco, movimiento y capas (`--z-*`). Los componentes los usan en lugar de valores sueltos.
4. `tests/css-targets.test.ts` comprueba, con la configuración real de Vite, que se añade el prefijo de Safari y se quitan los obsoletos.

## Consecuencias

- Subir o bajar un navegador objetivo es cambiar un número; la prueba lo vigila.
- El hover se limita a dispositivos con puntero fino (`@media (hover: hover)`), para que en pantallas táctiles no se quede pegado tras tocar.
