# EL PRIMER MATE — Diario Digital Matutino Independiente

Este repositorio separa **EL PRIMER MATE** en componentes desacoplados dentro de una arquitectura **100% independiente en la nube** (**GitHub Actions** + **Gemini API con Google Search Grounding** + **GitHub Pages**), lista todos los días para las **08:00 AM (hora de Argentina)** incluso con tu computadora apagada.

---

## Estructura del Proyecto

### Documentación Modular (Fuente de Verdad)
1. **[`01-logica-editorial.md`](./01-logica-editorial.md) — Lógica Editorial y Manual de Estilo (*El "Qué"*)**
   - Identidad del diario, voz en español de Argentina, alcance global sin sesgo localista ni occidental, 7 categorías temáticas, reglas de diversidad de fuentes, **Contraste de perspectivas** y rigor de verificación.
2. **[`02-skill-editor.md`](./02-skill-editor.md) — Skill del Editor Jefe (*El "Cómo" operativo*)**
   - Flujo paso a paso de investigación (últimas 24 h), chequeo de continuidad, validación estricta de imágenes, redacción en 2 niveles y publicación segura.
3. **[`03-diseno-site.md`](./03-diseno-site.md) — Diseño del Sitio y Contrato de Datos (*La Interfaz*)**
   - Modos de lectura (1–2 min rápido, selectivo por anclas, ~5 min completo), componentes visuales y esquema JSON.

### Código y Automatización
- **`site/`** — Sitio web estático moderno (`index.html`, `styles.css`, `app.js`) y datos en `site/data/` (`latest.json`, `index.json` y archivo histórico `editions/YYYY-MM-DD.json`).
- **`scripts/generar_edicion.mjs`** — Motor del Editor Jefe: lee en vivo `01-logica-editorial.md` y `02-skill-editor.md`, consulta la edición anterior, investiga con **Gemini API + Google Search Grounding**, valida imágenes HTTPS y publica de forma atómica.
- **`scripts/validar_edicion.mjs`** — Validador de integridad estructural y verificación HTTP de imágenes (si la edición no pasa el control, aborta y preserva intacta la última edición válida).
- **`.github/workflows/deploy-pages.yml`** — Publica automáticamente `site/` en **GitHub Pages** ante cada cambio en `main`.
- **`.github/workflows/edicion-matutina.yml`** — Cron diario en la nube (`35 10 * * *` UTC = **07:35 AM hora Argentina**, lista antes de las **08:00 AM AR**) + botón manual *Run workflow*.

---

## Activación en GitHub (3 pasos)

1. **Habilitar GitHub Pages:**
   - Entrá a **Settings → Pages** en tu repositorio.
   - En **Build and deployment → Source**, elegí **GitHub Actions**.
   - Tu diario quedará publicado en `https://acarrica.github.io/diario/`.

2. **Cargar tu API Key de Gemini:**
   - Generá una clave en [Google AI Studio](https://aistudio.google.com/apikey).
   - En tu repo, entrá a **Settings → Secrets and variables → Actions → New repository secret**.
   - Nombre exacto: `GEMINI_API_KEY` y pegá tu clave.

3. **Probar tu primera edición en vivo:**
   - Entrá a la pestaña **Actions → Edición Matutina Automática (08:00 AM AR)**.
   - Hacé clic en **Run workflow** (podés correrlo en cualquier momento desde el navegador o la app de GitHub).
   - A partir de ahí, se ejecutará solo todas las mañanas para estar listo a las **08:00 AM AR**.

---

## Uso Local (opcional)

```bash
# Levantar vista previa local del sitio
python3 -m http.server 8765 --directory site

# Validar la edición actual
node scripts/validar_edicion.mjs site/data/latest.json

# Probar el motor de generación sin sobrescribir datos
GEMINI_API_KEY="tu_clave" node scripts/generar_edicion.mjs --dry-run
```
