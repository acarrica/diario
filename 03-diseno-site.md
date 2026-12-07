# Diseño del Sitio, Experiencia Visual y Contrato de Datos — EL PRIMER MATE

Este documento especifica la arquitectura de información, la experiencia de usuario (UX), el sistema de componentes visuales y el esquema JSON para el sitio web independiente de **EL PRIMER MATE** (alojado como sitio estático moderno en GitHub Pages / Cloudflare Pages y alimentado cada mañana a las **08:00 AM AR** vía GitHub Actions + Gemini API).

---

## 1. Objetivo de Diseño y Modos de Lectura

El sitio debe percibirse y funcionar como un **diario digital moderno, dinámico, sobrio e interactivo** —nunca como la salida plana de un chat ni como un muro de texto—, priorizando el escaneo visual, la claridad informativa y la navegación sin fricción.

Toda la interfaz se organiza para habilitar **tres experiencias de lectura matutina** a elección del lector:

1. **Modo Rápido (1 a 2 minutos):** Lectura exclusiva del *Resumen Ejecutivo* al inicio de la página para quedar informado de los hechos globales más importantes del día.
2. **Modo Selectivo (a demanda):** Escaneo del *Resumen Ejecutivo* y salto directo, mediante anclas/enlaces internos, únicamente al desarrollo de las noticias que despierten interés.
3. **Modo Profundo (~5 minutos o más según complejidad):** Recorrido completo del diario desarrollado y agrupado por secciones temáticas, con contexto, datos, fotografías y contraste de perspectivas.

---

## 2. Arquitectura de Página y Jerarquía Tipográfica

### 2.1. Cabecera Editorial (Masthead)
Ubicada en la parte superior de la edición, con identidad de medio periodístico de calidad:
- **Marca principal:** `EL PRIMER MATE` con tipografía editorial destacada.
- **Metadatos de la edición:**
  - Fecha completa localizada según el huso horario de Argentina (`America/Argentina/Buenos_Aires`).
  - Cantidad total de noticias seleccionadas en la edición (ej. `8 noticias`).
  - Tiempo estimado de lectura desglosado o claro (ej. `Resumen: 2 min · Edición completa: 5 min`).

### 2.2. Primer Nivel — Resumen Ejecutivo (Índice de Impacto Global)
Ubicado inmediatamente debajo de la cabecera:
- **Ordenamiento:** Lista numerada del `#1` al `#N` de mayor a menor importancia mundial, sin agrupar por categoría ni región.
- **Densidad visual limpia (Cero Imágenes):** **No** incluye fotografías ni gráficos para preservar la velocidad de escaneo en 1–2 minutos.
- **Anatomía de cada ítem del resumen:**
  1. **Identificador numérico (`#1`..`#N`)** visible y consistente con la nota desarrollada.
  2. **Etiqueta/Badge de categoría temática.**
  3. **Titular** con peso tipográfico claro y cliqueable hacia el desarrollo interno (`#noticia-1`).
  4. **Síntesis de 2 a 3 líneas** con el qué pasó y su relevancia.
  5. **Acciones rápidas:** Enlace interno al desarrollo (`Leer desarrollo ↓`) + enlace externo directo a la fuente principal u oficial (`Fuente: [Nombre] ↗`).

### 2.3. Segundo Nivel — Noticias Desarrolladas por Categoría
Ubicado a continuación del Resumen Ejecutivo, separado por un divisor editorial claro:
- **Agrupación:** Secciones correspondientes a las **categorías temáticas activas** de esa jornada (las categorías sin noticias ese día no se renderizan).
- **Separadores visuales:** Encabezados de sección nítidos y divisores limpios entre categorías y entre artículos.
- **Jerarquía tipográfica del artículo:**
  - Identificador original (`#ID`) + etiqueta de categoría + botón discreto para volver al Resumen Ejecutivo (`↑ Volver al resumen`).
  - **Titular principal** de la noticia (mayor jerarquía dentro de la nota).
  - Imagen periodística verificada con pie de foto (solo cuando exista para esa nota).
  - Bloques estructurados con subtítulos claramente diferenciados del cuerpo de texto:
    - **Qué pasó**
    - **Contexto**
    - **Por qué importa**
  - Componentes visuales de datos cuando apliquen (cifras destacadas, tablas, gráficos o mapas).
  - Componente especial **Contraste de perspectivas** (solo cuando el artículo lo incluya).
  - Pie de nota con el bloque interactivo de **Fuentes**.

---

## 3. Sistema de Componentes Visuales

> **Regla de oro visual:** Ningún elemento visual puede ser meramente decorativo ni entorpecer la lectura. Toda imagen, gráfico, tabla, cifra o mapa debe aportar información real o contexto verificable. Queda prohibido usar ilustraciones como si fueran fotografías reales del hecho o renderizar gráficos con datos inventados.

### 3.1. Fotografía Periodística (Nivel 2)
- **Ubicación:** Imagen de portada en las noticias más relevantes y fotografías de acontecimiento dentro del desarrollo. Nunca en el Resumen Ejecutivo.
- **Requisitos de renderizado:**
  - Carga desde URL directa `HTTPS` (`image`).
  - Atributo `alt` obligatorio y descriptivo (`image_alt`).
  - **Pie de foto visible obligatorio (`image_credit`):** Muestra descripción breve si aporta contexto + crédito verificable del fotógrafo/agencia/institución y procedencia.
- **Comportamiento sin imagen:** Si una noticia no cuenta con fotografía verificada y autorizada, la tarjeta/artículo colapsa limpiamente el contenedor de imagen sin mostrar *placeholders* genéricos ni íconos rotos.

### 3.2. Componente "Contraste de perspectivas"
Diseñado para que el lector distinga de un vistazo cómo distintos ecosistemas mediáticos interpretan un mismo hecho controvertido:
- **Diseño:** Contenedor destacado (grilla de 2 o 3 tarjetas comparativas lado a lado en escritorio / apiladas en móvil, o tabla comparativa limpia).
- **Elementos visuales de cada tarjeta de perspectiva:**
  - **Encabezado del medio:** Identificador visual o logotipo/monograma del medio (si está disponible), **nombre del medio**, **badge de país de origen** y nota breve de naturaleza institucional cuando exista vínculo gubernamental relevante.
  - **Postura / Interpretación:** Síntesis clara de los argumentos o enfoque presentados por ese artículo.
  - **Enlace directo:** Botón o link interactivo al artículo original consultado (`Leer artículo original ↗`).
- **Opcional — Estado de verificación:** Si hay hechos fácticos en disputa, una banda superior o nota breve que distinga *Confirmado* vs. *En disputa / Sin verificación independiente*.

### 3.3. Componentes de Periodismo de Datos y Geografía
Se renderizan dentro del desarrollo de una noticia únicamente cuando existen datos verificados que ganan claridad visual:
1. **Cifras destacadas (*Stat Cards / Callouts*):** Resaltan 1 a 3 números clave de una noticia económica, científica o espacial (ej. tasa, monto, distancia, variación porcentual), acompañados de su etiqueta explicativa y la fuente oficial/privada del dato.
2. **Tablas comparativas:** Estructuras limpias de filas y columnas para comparar indicadores económicos, cronologías de hechos, misiones espaciales o posiciones documentadas de distintos actores.
3. **Gráficos estadísticos/económicos/científicos:** Gráficos simples y legibles (barras, líneas, evolución temporal) construidos exclusivamente a partir de series o cifras reales citadas en las fuentes de la nota.
4. **Mapas de ubicación:** Mapa focalizado o marcador geográfico sobrio cuando la localización territorial, fronteras, rutas comerciales o zonas de conflicto sean determinantes para comprender el acontecimiento.

### 3.4. Lista Interactiva de Fuentes
- Al final de cada noticia desarrollada, enlaces clicables directos (`target="_blank"`, `rel="noopener noreferrer"`) que muestran el **nombre del medio u organismo oficial** y llevan a la URL exacta del artículo, estudio o documento (nunca a *homepages* genéricas).

---

## 4. Contrato de Datos y Archivo Histórico (`site/data/`)

El sitio web es 100% estático, rápido y desacoplado del diseño: consume archivos JSON generados y validados por el pipeline matutino sin modificar el código de interfaz ni la URL pública.

### 4.1. Estructura de Archivos de Datos
- **`site/data/latest.json`:** Contiene la edición activa del día que se carga por defecto al abrir el diario.
- **`site/data/editions/YYYY-MM-DD.json`:** Archivo inmutable de cada edición diaria publicada, permitiendo consultar ediciones anteriores desde un selector de fecha en la cabecera.
- **`site/data/index.json`:** Lista liviana de ediciones disponibles (`date`, `edition_number`, `article_count`, `lead_headline`) para poblar el selector de archivo histórico.

### 4.2. Esquema JSON de Edición (`latest.json` y `YYYY-MM-DD.json`)

```json
{
  "edition_number": 1,
  "date": "2026-12-07",
  "published_at": "2026-12-07T08:00:00-03:00",
  "timezone": "America/Argentina/Buenos_Aires",
  "estimated_reading_minutes": {
    "executive_summary": 2,
    "full_edition": 6
  },
  "articles": [
    {
      "id": 1,
      "category": "Economía e inversiones",
      "title": "Titular claro, informativo y sin clickbait",
      "executive_summary": "Resumen ejecutivo autosuficiente de 2 a 3 líneas que explica qué sucedió y por qué importa.",
      "lead_source": {
        "name": "Financial Times",
        "url": "https://www.ft.com/..."
      },
      "body": {
        "what_happened": "Explicación objetiva de los hechos principales, protagonistas, fechas y datos...",
        "context": "Antecedentes necesarios sin asumir conocimiento previo...",
        "why_it_matters": "Efectos comprobados vs. posibles consecuencias futuras..."
      },
      "perspectives_dispute_note": "Opcional: qué elementos están confirmados y cuáles siguen en disputa.",
      "perspectives": [
        {
          "outlet": "Financial Times",
          "country": "Reino Unido",
          "institutional_note": null,
          "summary": "Síntesis de los argumentos e interpretación presentada...",
          "url": "https://www.ft.com/..."
        },
        {
          "outlet": "Global Times",
          "country": "China",
          "institutional_note": "Medio vinculado al Diario del Pueblo (estatal)",
          "summary": "Síntesis de los argumentos e interpretación presentada...",
          "url": "https://www.globaltimes.cn/..."
        }
      ],
      "visual_data": {
        "key_figures": [
          {
            "value": "4,2%",
            "label": "Variación interanual oficial",
            "context": "Dato confirmado al cierre del trimestre",
            "source": "Organismo Oficial"
          }
        ],
        "table": {
          "caption": "Título descriptivo de la tabla comparativa",
          "headers": ["Indicador", "Valor previo", "Valor actual", "Fuente"],
          "rows": [
            ["Tasa de referencia", "4,50%", "4,25%", "Banco Central"]
          ]
        },
        "chart": {
          "title": "Título del gráfico con datos reales",
          "unit": "%",
          "source": "Fuente oficial citada",
          "series": [
            { "label": "Q1", "value": 3.1 },
            { "label": "Q2", "value": 3.8 },
            { "label": "Q3", "value": 4.2 }
          ]
        },
        "map": {
          "title": "Ubicación geográfica clave",
          "region": "Estrecho / Región involucrada",
          "lat": 26.56,
          "lon": 56.25,
          "zoom": 5,
          "caption": "Nota geográfica verificada que explica por qué la ubicación es determinante."
        }
      },
      "media": {
        "image": "https://...",
        "image_alt": "Descripción objetiva de lo que muestra la fotografía",
        "image_credit": "Fotógrafo / Agencia o Institución (Procedencia)"
      },
      "sources": [
        {
          "name": "Documento Oficial / Medio",
          "url": "https://..."
        }
      ]
    }
  ]
}
```
