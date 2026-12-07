# EL PRIMER MATE — Arquitectura Documental

Este repositorio separa el sistema de **EL PRIMER MATE** en tres componentes desacoplados dentro de una arquitectura **100% independiente en la nube** (GitHub Actions + Gemini API con Google Search Grounding + Sitio Web estático en GitHub Pages / Cloudflare Pages), lista todos los días para las **08:00 AM (hora de Argentina)** sin depender de que tu computadora esté encendida.

## Estructura de Archivos

1. **[`01-logica-editorial.md`](./01-logica-editorial.md) — Lógica Editorial y Manual de Estilo (*El "Qué"*)**
   - Identidad del diario, voz en español de Argentina y reglas de estilo.
   - Alcance global sin sesgo occidental ni localista, y el rol de las noticias argentinas.
   - Las 7 categorías temáticas y criterios de curaduría (6 a 10 noticias, sin cuotas artificiales).
   - Diversidad geográfica/ideológica/institucional de fuentes, neutralidad, reglas de **Contraste de perspectivas** y estándares de verificación por dominio (ciencia, tecnología/espacio, economía, política).

2. **[`02-skill-editor.md`](./02-skill-editor.md) — Skill del Editor Jefe (*El "Cómo" operativo*)**
   - Flujo ejecutable paso a paso para armar cada edición matutina en una única investigación.
   - Chequeo de continuidad, búsqueda de últimas 24 h, verificación cruzada y selección de 6–10 notas.
   - Reglas estrictas de validación de fotografías (`image`, `image_alt`, `image_credit`).
   - Estructura de redacción en 2 niveles (*Resumen Ejecutivo* + *Noticias Desarrolladas*).
   - Ciclo de publicación y control en la nube: generación de JSON estructurado, verificación HTTP de enlaces e imágenes, archivo histórico (`editions/YYYY-MM-DD.json` + `latest.json`) y protocolo de resguardo ante fallos.

3. **[`03-diseno-site.md`](./03-diseno-site.md) — Diseño del Sitio y Contrato de Datos (*La Interfaz y los Datos*)**
   - Arquitectura de experiencia de lectura en 3 modos (1–2 min rápido, selectivo por anclas, ~5 min profundo), optimizada para celular y escritorio.
   - Estructura visual de Cabecera (con selector de ediciones pasadas y modo claro/oscuro), Nivel 1 compacto (sin imágenes, por importancia) y Nivel 2 (agrupado por categorías).
   - Especificación de componentes visuales: fotografía con crédito obligatorio, tarjetas de **Contraste de perspectivas**, cifras destacadas, tablas comparativas, gráficos con datos reales y mapas.
   - Esquema JSON estricto consumido por el sitio web estático (`site/data/latest.json` y `site/data/editions/YYYY-MM-DD.json`).
