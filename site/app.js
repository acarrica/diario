const CATEGORY_ORDER = [
  "Actualidad argentina",
  "Actualidad internacional",
  "Economía e inversiones",
  "Tecnología e inteligencia artificial",
  "Cultura y entretenimiento",
  "Ciencia y descubrimientos",
  "Espacio y exploración espacial",
];

// Simplified coarse continental polygons in equirectangular coordinates (0..360 x 0..180)
// Used for clean, zero-dependency, offline-safe geopolitical locator maps.
const WORLD_SILHOUETTE_PATHS = [
  // North America
  "M 42 25 L 95 22 L 122 36 L 112 58 L 96 73 L 84 82 L 66 64 L 46 42 Z",
  // South America
  "M 98 86 L 126 94 L 141 112 L 129 144 L 112 162 L 105 142 L 97 106 Z",
  // Europe
  "M 168 28 L 214 24 L 226 42 L 208 54 L 186 55 L 170 48 Z",
  // Africa
  "M 162 59 L 198 58 L 216 74 L 232 84 L 216 128 L 198 144 L 182 122 L 160 86 Z",
  // Asia
  "M 215 24 L 315 26 L 336 46 L 308 78 L 284 94 L 254 88 L 232 78 L 214 54 Z",
  // Oceania / Australia
  "M 292 114 L 332 114 L 338 138 L 308 144 L 290 130 Z",
];

function safeHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function safeHttpsImageUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function slugify(text) {
  return String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatArgentinaDate(isoDateString) {
  const parts = String(isoDateString).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDateString;
  const utcNoon = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 15, 0, 0));
  const formatted = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(utcNoon);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1) + " · Argentina (UTC-3)";
}

function formatPublishedHour(isoTimestamp) {
  if (!isoTimestamp) return "08:00 AR";
  try {
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) return "08:00 AR";
    const hm = new Intl.DateTimeFormat("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "America/Argentina/Buenos_Aires",
    }).format(date);
    return `${hm} AR`;
  } catch {
    return "08:00 AR";
  }
}

function getMonogram(outletName) {
  const words = String(outletName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "PM";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function hasVisualData(article) {
  const vd = article.visual_data;
  if (!vd) return false;
  return Boolean(
    (Array.isArray(vd.key_figures) && vd.key_figures.length > 0) ||
      vd.chart ||
      vd.table ||
      vd.map
  );
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

/* ==================== THEME TOGGLE (Modern Web Guidance) ==================== */
function initThemeToggle() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const button = document.getElementById("theme-toggle");
  if (!meta || !button) return;

  const systemDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function getStoredScheme() {
    try {
      const val = localStorage.getItem("color-scheme");
      return val === "light" || val === "dark" ? val : null;
    } catch {
      return null;
    }
  }

  function applyMeta(stored) {
    meta.content = stored ?? "light dark";
  }

  button.addEventListener("click", () => {
    const stored = getStoredScheme();
    const systemScheme = systemDarkQuery.matches ? "dark" : "light";
    const currentlyRendered = stored ?? systemScheme;
    const targetScheme = currentlyRendered === "dark" ? "light" : "dark";

    try {
      if (targetScheme === systemScheme) {
        localStorage.removeItem("color-scheme");
        applyMeta(null);
      } else {
        localStorage.setItem("color-scheme", targetScheme);
        applyMeta(targetScheme);
      }
    } catch {
      applyMeta(targetScheme === systemScheme ? null : targetScheme);
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "color-scheme") {
      const next = event.newValue === "light" || event.newValue === "dark" ? event.newValue : null;
      applyMeta(next);
    }
  });
}

/* ==================== DATA COMPONENTS ==================== */
function renderKeyFigures(figures) {
  const grid = el("div", "key-figures-grid");
  for (const item of figures) {
    const card = el("div", "stat-card");
    card.append(
      el("span", "stat-value", item.value),
      el("span", "stat-label", item.label)
    );
    if (item.context) {
      card.append(el("span", "stat-context", item.context));
    }
    if (item.source) {
      card.append(el("span", "stat-source", `Fuente: ${item.source}`));
    }
    grid.append(card);
  }
  return grid;
}

function renderChart(chart) {
  if (!Array.isArray(chart.series) || chart.series.length === 0) return null;
  const maxVal = Math.max(...chart.series.map((s) => Math.abs(Number(s.value) || 0)), 1);

  const box = el("div", "chart-box");
  box.append(el("h4", "component-title", chart.title));

  const rows = el("div", "chart-rows");
  for (const point of chart.series) {
    const numeric = Number(point.value) || 0;
    const widthPct = Math.max(4, Math.min(100, (Math.abs(numeric) / maxVal) * 100));

    const row = el("div", "chart-row");
    const label = el("span", "chart-row-label", point.label);
    const track = el("div", "chart-bar-track");
    const fill = el("div", "chart-bar-fill");
    fill.style.inlineSize = `${widthPct.toFixed(1)}%`;
    track.append(fill);

    const formattedNumber = numeric.toLocaleString("es-AR", {
      maximumFractionDigits: 2,
    });
    const unitSuffix = chart.unit ? `${chart.unit}` : "";
    const val = el("span", "chart-row-value", `${formattedNumber}${unitSuffix}`);

    row.append(label, track, val);
    rows.append(row);
  }

  box.append(rows);
  if (chart.source) {
    box.append(el("p", "component-source", `Fuente: ${chart.source}`));
  }
  return box;
}

function renderTable(tableData, articleId) {
  if (!Array.isArray(tableData.headers) || !Array.isArray(tableData.rows)) return null;

  const captionId = `table-caption-${articleId}`;
  const wrapper = el("div", "table-wrapper");
  wrapper.tabIndex = 0;
  wrapper.setAttribute("role", "region");
  wrapper.setAttribute("aria-labelledby", captionId);

  const table = el("table", "data-table");
  tableData.headers.forEach((headerText, idx) => {
    table.style.setProperty(`--label-${idx + 1}`, `"${String(headerText).replace(/"/g, "'")}"`);
  });

  const caption = el("caption", null, tableData.caption || "Tabla comparativa");
  caption.id = captionId;
  table.append(caption);

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const headerText of tableData.headers) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = headerText;
    headRow.append(th);
  }
  thead.append(headRow);
  table.append(thead);

  const tbody = document.createElement("tbody");
  for (const rowValues of tableData.rows) {
    if (!Array.isArray(rowValues) || rowValues.length === 0) continue;
    const tr = document.createElement("tr");
    rowValues.forEach((cellValue, colIndex) => {
      if (colIndex === 0) {
        const rowHeader = document.createElement("th");
        rowHeader.scope = "row";
        rowHeader.textContent = cellValue;
        tr.append(rowHeader);
      } else {
        const td = document.createElement("td");
        td.textContent = cellValue;
        tr.append(td);
      }
    });
    tbody.append(tr);
  }
  table.append(tbody);
  wrapper.append(table);
  return wrapper;
}

function formatCoord(lat, lon) {
  const latDir = lat >= 0 ? "N" : "S";
  const lonDir = lon >= 0 ? "E" : "O";
  const latStr = Math.abs(lat).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const lonStr = Math.abs(lon).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${latStr}° ${latDir} · ${lonStr}° ${lonDir}`;
}

function renderMap(mapData) {
  const lat = Number(mapData.lat);
  const lon = Number(mapData.lon);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

  const box = el("div", "map-box");
  box.append(el("h4", "component-title", mapData.title || "Ubicación geográfica"));

  const layout = el("div", "map-layout");
  const svgFrame = el("div", "map-svg-frame");

  const x = Math.max(0, Math.min(360, lon + 180));
  const y = Math.max(0, Math.min(180, 90 - lat));

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 360 180");
  svg.setAttribute("class", "map-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Mapa de localización: ${mapData.title} (${formatCoord(lat, lon)})`);

  // Graticule lines every 45 deg
  for (const gx of [45, 90, 135, 180, 225, 270, 315]) {
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", String(gx));
    line.setAttribute("y1", "0");
    line.setAttribute("x2", String(gx));
    line.setAttribute("y2", "180");
    line.setAttribute("class", "map-graticule");
    svg.append(line);
  }
  for (const gy of [45, 90, 135]) {
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", "0");
    line.setAttribute("y1", String(gy));
    line.setAttribute("x2", "360");
    line.setAttribute("y2", String(gy));
    line.setAttribute("class", "map-graticule");
    svg.append(line);
  }

  for (const d of WORLD_SILHOUETTE_PATHS) {
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", "map-land");
    svg.append(path);
  }

  const crossH = document.createElementNS(svgNS, "line");
  crossH.setAttribute("x1", "0");
  crossH.setAttribute("y1", y.toFixed(1));
  crossH.setAttribute("x2", "360");
  crossH.setAttribute("y2", y.toFixed(1));
  crossH.setAttribute("class", "map-crosshair");

  const crossV = document.createElementNS(svgNS, "line");
  crossV.setAttribute("x1", x.toFixed(1));
  crossV.setAttribute("y1", "0");
  crossV.setAttribute("x2", x.toFixed(1));
  crossV.setAttribute("y2", "180");
  crossV.setAttribute("class", "map-crosshair");

  const ring = document.createElementNS(svgNS, "circle");
  ring.setAttribute("cx", x.toFixed(1));
  ring.setAttribute("cy", y.toFixed(1));
  ring.setAttribute("r", "9");
  ring.setAttribute("class", "map-pin-ring");

  const dot = document.createElementNS(svgNS, "circle");
  dot.setAttribute("cx", x.toFixed(1));
  dot.setAttribute("cy", y.toFixed(1));
  dot.setAttribute("r", "3.5");
  dot.setAttribute("class", "map-pin-dot");

  svg.append(crossH, crossV, ring, dot);
  svgFrame.append(svg);

  const info = el("div", "map-info");
  if (mapData.region) {
    info.append(el("div", "map-region", mapData.region));
  }
  info.append(el("div", "map-coords", `Coordenadas: ${formatCoord(lat, lon)}`));
  if (mapData.caption) {
    info.append(el("p", "map-caption", mapData.caption));
  }

  const osmUrl =
    safeHttpUrl(mapData.osm_url) ||
    `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lon)}#map=6/${encodeURIComponent(lat)}/${encodeURIComponent(lon)}`;
  const extLink = el("a", "map-ext-link", "Explorar mapa interactivo en OpenStreetMap ↗");
  extLink.href = osmUrl;
  extLink.target = "_blank";
  extLink.rel = "noopener noreferrer";
  info.append(extLink);

  layout.append(svgFrame, info);
  box.append(layout);
  return box;
}

function renderPerspectives(article) {
  if (!Array.isArray(article.perspectives) || article.perspectives.length === 0) return null;

  const section = el("section", "perspectives-section");
  section.setAttribute("aria-label", "Contraste de perspectivas");

  const header = el("div", "perspectives-header");
  header.append(
    el("h4", "perspectives-title", "Contraste de perspectivas"),
    el("span", "perspectives-badge", `${article.perspectives.length} enfoques comparados`)
  );
  section.append(header);

  if (article.perspectives_dispute_note) {
    section.append(el("p", "perspectives-dispute-note", article.perspectives_dispute_note));
  }

  const grid = el("div", "perspectives-grid");
  for (const p of article.perspectives) {
    const card = el("div", "perspective-card");

    const head = el("div", "perspective-card-head");
    head.append(el("span", "outlet-monogram", getMonogram(p.outlet)));

    const meta = el("div", "outlet-meta");
    const nameRow = el("div", "outlet-name-row");
    nameRow.append(el("span", "outlet-name", p.outlet));
    if (p.country) {
      nameRow.append(el("span", "outlet-country", p.country));
    }
    meta.append(nameRow);

    if (p.institutional_note) {
      meta.append(el("span", "outlet-institution", p.institutional_note));
    }
    head.append(meta);
    card.append(head);

    card.append(el("p", "perspective-summary", p.summary));

    const validUrl = safeHttpUrl(p.url);
    if (validUrl) {
      const link = el("a", "perspective-link", `Leer cobertura en ${p.outlet} ↗`);
      link.href = validUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.append(link);
    }

    grid.append(card);
  }

  section.append(grid);
  return section;
}

/* ==================== RENDER EDITION ==================== */
function renderEdition(edition) {
  const articles = Array.isArray(edition.articles) ? edition.articles : [];

  // 1. Update Masthead Metadata
  const editionBadge = document.getElementById("edition-badge");
  const editionDate = document.getElementById("edition-date");
  const metricCount = document.getElementById("metric-count");
  const metricExec = document.getElementById("metric-exec-time");
  const metricFull = document.getElementById("metric-full-time");
  const metricPublished = document.getElementById("metric-published");
  const statusBanner = document.getElementById("status-banner");

  editionBadge.textContent = edition.edition_number
    ? `Edición N.º ${edition.edition_number}`
    : "Edición del día";
  editionDate.textContent = formatArgentinaDate(edition.date);
  editionDate.setAttribute("datetime", edition.date);

  metricCount.textContent = `${articles.length} ${articles.length === 1 ? "noticia" : "noticias"}`;
  const execMins = edition.estimated_reading_minutes?.executive_summary ?? 2;
  const fullMins = edition.estimated_reading_minutes?.full_edition ?? 5;
  metricExec.textContent = `~${execMins} min`;
  metricFull.textContent = `~${fullMins} min`;
  metricPublished.textContent = formatPublishedHour(edition.published_at);

  if (edition.is_sample_edition) {
    statusBanner.hidden = false;
    statusBanner.textContent =
      "Edición de muestra para revisión de diseño y experiencia de lectura. Al activar el pipeline en la nube, este espacio carga cada mañana a las 08:00 AM AR la investigación real del día.";
  } else {
    statusBanner.hidden = true;
    statusBanner.textContent = "";
  }

  // 2. Render Level 1 — Executive Summary (strictly in array order #1..#N, zero images)
  const execList = document.getElementById("executive-list");
  execList.replaceChildren();

  for (const article of articles) {
    const li = el("li", "exec-item");
    li.id = `resumen-${article.id}`;

    const num = el("div", "exec-number", `#${article.id}`);
    const body = el("div", "exec-body");

    const metaRow = el("div", "exec-meta-row");
    metaRow.append(el("span", "category-tag", article.category));

    if (Array.isArray(article.perspectives) && article.perspectives.length > 0) {
      metaRow.append(el("span", "signal-pill signal-pill-contrast", "Contraste de perspectivas"));
    }
    if (hasVisualData(article)) {
      metaRow.append(el("span", "signal-pill", "Datos verificados"));
    }

    const h3 = el("h3", "exec-headline");
    const titleLink = el("a", null, article.title);
    titleLink.href = `#noticia-${article.id}`;
    h3.append(titleLink);

    const summaryP = el("p", "exec-summary", article.executive_summary);

    const actions = el("div", "exec-actions");
    const jumpLink = el("a", "exec-jump-link", "Leer desarrollo ↓");
    jumpLink.href = `#noticia-${article.id}`;
    actions.append(jumpLink);

    const primarySource = article.lead_source || (article.sources && article.sources[0]);
    const primaryUrl = primarySource ? safeHttpUrl(primarySource.url) : null;
    if (primarySource && primaryUrl) {
      const srcLink = el("a", "exec-source-link", `Fuente principal: ${primarySource.name} ↗`);
      srcLink.href = primaryUrl;
      srcLink.target = "_blank";
      srcLink.rel = "noopener noreferrer";
      actions.append(srcLink);
    }

    body.append(metaRow, h3, summaryP, actions);
    li.append(num, body);
    execList.append(li);
  }

  // 3. Group articles by active thematic category for Level 2 & Sticky Nav
  const grouped = new Map();
  for (const cat of CATEGORY_ORDER) {
    grouped.set(cat, []);
  }
  for (const article of articles) {
    const cat = article.category || "Otras noticias";
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(article);
  }

  const navList = document.getElementById("section-nav-list");
  navList.replaceChildren();

  const execPill = el("a", "nav-pill nav-pill-primary", "Resumen Ejecutivo");
  execPill.href = "#resumen-ejecutivo";
  navList.append(execPill);

  const categoriesRoot = document.getElementById("categories-root");
  categoriesRoot.replaceChildren();

  for (const [categoryName, categoryArticles] of grouped.entries()) {
    // Editorial rule: omit categories without relevant news today
    if (categoryArticles.length === 0) continue;

    const catSlug = `cat-${slugify(categoryName)}`;

    // Add pill to sticky nav
    const pill = el("a", "nav-pill");
    pill.href = `#${catSlug}`;
    pill.append(
      document.createTextNode(categoryName),
      el("span", "nav-pill-count", `(${categoryArticles.length})`)
    );
    navList.append(pill);

    // Render Category Section
    const section = el("section", "category-section");
    section.id = catSlug;
    section.setAttribute("aria-labelledby", `${catSlug}-title`);

    const catHeader = el("div", "category-header");
    const catTitle = el("h2", "category-title", categoryName);
    catTitle.id = `${catSlug}-title`;
    const catCount = el(
      "span",
      "category-count",
      `${categoryArticles.length} ${categoryArticles.length === 1 ? "noticia" : "noticias"}`
    );
    catHeader.append(catTitle, catCount);
    section.append(catHeader);

    const cardsList = el("div", "category-articles");

    for (const article of categoryArticles) {
      const card = el("article", "article-card");
      card.id = `noticia-${article.id}`;

      const topbar = el("div", "article-topbar");
      const idGroup = el("div", "article-id-group");
      idGroup.append(
        el("span", "article-id-badge", `#${article.id}`),
        el("span", "category-tag", article.category)
      );
      const backLink = el("a", "back-summary-link", "↑ Volver al resumen");
      backLink.href = `#resumen-${article.id}`;
      topbar.append(idGroup, backLink);
      card.append(topbar);

      card.append(el("h3", "article-title", article.title));

      // Verified Photograph (only if HTTPS URL, alt and credit are all present)
      const imgUrl = article.media ? safeHttpsImageUrl(article.media.image) : null;
      if (imgUrl && article.media.image_alt && article.media.image_credit) {
        const figure = el("figure", "article-figure");
        const frame = el("div", "article-image-frame");
        const img = document.createElement("img");
        img.className = "article-image";
        img.src = imgUrl;
        img.alt = article.media.image_alt;
        img.loading = "lazy";
        img.decoding = "async";
        // Collapse cleanly if remote image fails to load
        img.addEventListener("error", () => {
          figure.remove();
        });
        frame.append(img);

        const figcap = el("figcaption", "article-figcaption");
        figcap.append(
          el("span", null, article.media.image_alt),
          el("span", "figure-credit", `Crédito: ${article.media.image_credit}`)
        );
        figure.append(frame, figcap);
        card.append(figure);
      }

      // Structured Prose: Qué pasó / Contexto / Por qué importa
      const proseGrid = el("div", "article-prose-grid");
      const sections = [
        ["Qué pasó", article.body?.what_happened],
        ["Contexto", article.body?.context],
        ["Por qué importa", article.body?.why_it_matters],
      ];
      for (const [heading, content] of sections) {
        if (!content) continue;
        const block = el("div", "prose-block");
        block.append(el("h4", "prose-heading", heading), el("p", "prose-text", content));
        proseGrid.append(block);
      }
      card.append(proseGrid);

      // Visual Data Components
      if (article.visual_data) {
        const stack = el("div", "visual-data-stack");
        const vd = article.visual_data;

        if (Array.isArray(vd.key_figures) && vd.key_figures.length > 0) {
          stack.append(renderKeyFigures(vd.key_figures));
        }
        if (vd.chart) {
          const chartNode = renderChart(vd.chart);
          if (chartNode) stack.append(chartNode);
        }
        if (vd.table) {
          const tableNode = renderTable(vd.table, article.id);
          if (tableNode) stack.append(tableNode);
        }
        if (vd.map) {
          const mapNode = renderMap(vd.map);
          if (mapNode) stack.append(mapNode);
        }

        if (stack.childElementCount > 0) {
          card.append(stack);
        }
      }

      // Conditional Perspective Contrast
      const perspectivesNode = renderPerspectives(article);
      if (perspectivesNode) {
        card.append(perspectivesNode);
      }

      // Sources Footer
      if (Array.isArray(article.sources) && article.sources.length > 0) {
        const footer = el("footer", "sources-footer");
        footer.append(el("span", "sources-label", "Fuentes:"));
        for (const src of article.sources) {
          const url = safeHttpUrl(src.url);
          if (!url) continue;
          const chip = el("a", "source-chip", `${src.name} ↗`);
          chip.href = url;
          chip.target = "_blank";
          chip.rel = "noopener noreferrer";
          footer.append(chip);
        }
        card.append(footer);
      }

      cardsList.append(card);
    }

    section.append(cardsList);
    categoriesRoot.append(section);
  }
}

/* ==================== ARCHIVE & BOOTSTRAP ==================== */
async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} al cargar ${path}`);
  }
  return response.json();
}

async function loadEditionByKey(editionKey) {
  const path =
    !editionKey || editionKey === "latest"
      ? "./data/latest.json"
      : `./data/editions/${encodeURIComponent(editionKey)}.json`;
  const data = await fetchJson(path);
  renderEdition(data);
}

async function initArchiveSelector() {
  const select = document.getElementById("edition-select");
  if (!select) return;

  try {
    const indexData = await fetchJson("./data/index.json");
    if (Array.isArray(indexData.editions) && indexData.editions.length > 0) {
      select.replaceChildren();
      indexData.editions.forEach((ed, idx) => {
        const opt = document.createElement("option");
        opt.value = idx === 0 ? "latest" : ed.date;
        const prefix = idx === 0 ? "Actual" : "Archivo";
        opt.textContent = `${prefix} · ${ed.date} (N.º ${ed.edition_number})`;
        select.append(opt);
      });
    }
  } catch {
    // Keep default "Edición actual" option if index.json is absent
  }

  select.addEventListener("change", async () => {
    try {
      await loadEditionByKey(select.value);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const banner = document.getElementById("status-banner");
      banner.hidden = false;
      banner.textContent = `No se pudo cargar la edición seleccionada (${err.message}).`;
    }
  });
}

async function bootstrap() {
  initThemeToggle();
  await initArchiveSelector();

  const params = new URLSearchParams(window.location.search);
  const requestedDate = params.get("date");
  const select = document.getElementById("edition-select");
  if (requestedDate && select) {
    const matching = Array.from(select.options).find((o) => o.value === requestedDate);
    if (matching) select.value = requestedDate;
  }

  try {
    await loadEditionByKey(requestedDate || "latest");
  } catch (err) {
    const banner = document.getElementById("status-banner");
    banner.hidden = false;
    banner.textContent = `No se pudo cargar la edición actual (${err.message}).`;
  }
}

bootstrap();
