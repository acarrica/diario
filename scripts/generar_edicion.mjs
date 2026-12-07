#!/usr/bin/env node
/**
 * Motor del Editor Jefe — EL PRIMER MATE
 * Lee 01-logica-editorial.md y 02-skill-editor.md, consulta la edición anterior,
 * investiga las últimas 24 h vía Gemini API con Google Search Grounding,
 * valida esquema + imágenes HTTPS, y actualiza site/data/ de forma atómica.
 *
 * Variables de entorno:
 *   GEMINI_API_KEY (obligatoria)
 *   GEMINI_MODEL   (opcional, default: gemini-3.5-flash-lite)
 *
 * Flags:
 *   --dry-run      Genera y valida sin sobrescribir archivos en site/data/
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeAndValidateEdition, OFFICIAL_CATEGORIES } from "./validar_edicion.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "site", "data");
const EDITIONS_DIR = path.join(DATA_DIR, "editions");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const DRY_RUN = process.argv.includes("--dry-run");

function getArgentinaNow() {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = dateParts.find((p) => p.type === "year").value;
  const month = dateParts.find((p) => p.type === "month").value;
  const day = dateParts.find((p) => p.type === "day").value;
  const isoDate = `${year}-${month}-${day}`;

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Argentina/Buenos_Aires",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);

  const humanDate = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  return {
    isoDate,
    publishedAt: `${isoDate}T${timeParts}-03:00`,
    humanDate,
  };
}

async function readPreviousEdition() {
  const latestPath = path.join(DATA_DIR, "latest.json");
  try {
    const raw = await fs.readFile(latestPath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function extractJsonObject(text) {
  const trimmed = String(text || "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown fences if model wrapped JSON
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch) {
      return JSON.parse(fenceMatch[1].trim());
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("No se encontró un objeto JSON válido en la respuesta de Gemini.");
  }
}

async function callGeminiWithSearch(systemInstruction, userPrompt) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const payload = {
    system_instruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: "user",
        parts: [{ text: userPrompt }],
      },
    ],
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 16384,
    },
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Gemini API HTTP ${response.status}: ${errBody.slice(0, 600)}`);
  }

  const data = await response.json();
  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const text = parts
    .map((p) => p.text || "")
    .join("\n")
    .trim();

  if (!text) {
    throw new Error("Gemini API devolvió una respuesta vacía.");
  }

  const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
  return { text, groundingChunks };
}

function buildUserPrompt(arNow, previousEdition) {
  let continuityBlock =
    "No existe una edición real previa disponible (esta es la primera edición en vivo). No simules conocer ediciones anteriores.";

  if (previousEdition && !previousEdition.is_sample_edition && Array.isArray(previousEdition.articles)) {
    const prevTitles = previousEdition.articles
      .map((a) => `- [#${a.id} | ${a.category}] ${a.title}`)
      .join("\n");
    continuityBlock = `Edición real anterior (${previousEdition.date}, N.º ${previousEdition.edition_number}):\n${prevTitles}\n\nEvitá repetir estas noticias salvo que exista una novedad sustancial en las últimas 24 horas (en ese caso, explicá concretamente qué cambió).`;
  }

  return `Fecha actual de la edición (horario de Argentina): ${arNow.humanDate} (${arNow.isoDate}).
Timestamp de publicación: ${arNow.publishedAt}.

${continuityBlock}

TAREA:
1. Investigá con Google Search los acontecimientos más relevantes de las últimas 24 horas en todas las regiones del mundo y a través de las 7 categorías oficiales:
   ${OFFICIAL_CATEGORIES.join(" | ")}
2. Seleccioná entre 6 y 10 noticias de alto impacto global (sin cuotas artificiales, omitiendo categorías sin novedades relevantes), ordenadas de mayor a menor importancia global (#1 a #N).
3. Verificá fechas, fuentes primarias, diversidad geográfica e ideológica, y construí el apartado "perspectives" (Contraste de perspectivas) ÚNICAMENTE en noticias políticas, económicas o geopolíticas controvertidas que lo justifiquen (2 o 3 medios con posturas genuinamente distintas efectivamente consultados).
4. Para imágenes ("media"): incluí una imagen SOLO si encontraste una URL directa HTTPS verificable de una fotografía periodística/institucional real (por ejemplo NASA, ESA, Wikimedia Commons o agencia/organismo oficial) con "image_alt" y "image_credit" comprobables. Si no podés verificar una URL directa HTTPS de imagen real, poné "media": null. Nunca inventes URLs ni créditos.
5. Para "visual_data": incluí "key_figures", "table", "chart" o "map" únicamente cuando existan datos numéricos o geográficos reales y verificados que aporten claridad; de lo contrario usá null o [].

FORMATO DE SALIDA OBLIGATORIO:
Devolvé EXCLUSIVAMENTE un objeto JSON válido (sin texto introductorio, sin explicaciones fuera del JSON) con exactamente esta estructura:

{
  "date": "${arNow.isoDate}",
  "published_at": "${arNow.publishedAt}",
  "timezone": "America/Argentina/Buenos_Aires",
  "estimated_reading_minutes": {
    "executive_summary": 2,
    "full_edition": 6
  },
  "articles": [
    {
      "id": 1,
      "category": "Una de las 7 categorías oficiales exactas",
      "title": "Titular informativo, concreto y sin clickbait",
      "executive_summary": "Resumen autosuficiente de 2 a 3 líneas.",
      "lead_source": {
        "name": "Nombre de la fuente principal",
        "url": "https://url-directa-al-articulo-o-documento"
      },
      "body": {
        "what_happened": "Hechos principales confirmados, protagonistas, fechas y datos.",
        "context": "Antecedentes necesarios sin asumir conocimiento previo.",
        "why_it_matters": "Consecuencias comprobadas e impacto potencial (diferenciando hechos de proyecciones)."
      },
      "perspectives_dispute_note": "Opcional (null si no hay contraste): qué está confirmado y qué está en disputa.",
      "perspectives": [
        {
          "outlet": "Nombre del medio",
          "country": "País de origen",
          "institutional_note": "Naturaleza institucional si es estatal o financiado por un Estado, o null",
          "summary": "Argumentos e interpretación presentada en el artículo consultado.",
          "url": "https://url-directa-al-articulo"
        }
      ],
      "visual_data": {
        "key_figures": [
          {
            "value": "4,2%",
            "label": "Etiqueta clara",
            "context": "Breve aclaración",
            "source": "Organismo o fuente"
          }
        ],
        "table": null,
        "chart": null,
        "map": null
      },
      "media": null,
      "sources": [
        {
          "name": "Nombre del medio u organismo oficial",
          "url": "https://url-directa-verificada"
        }
      ]
    }
  ]
}`;
}

async function updateIndex(savedEdition) {
  const indexPath = path.join(DATA_DIR, "index.json");
  let existing = [];
  try {
    const parsed = JSON.parse(await fs.readFile(indexPath, "utf8"));
    if (Array.isArray(parsed.editions)) {
      // Remove sample editions once real editions are being published
      existing = parsed.editions.filter((e) => !e.is_sample_edition && e.date !== savedEdition.date);
    }
  } catch {
    existing = [];
  }

  const newEntry = {
    date: savedEdition.date,
    edition_number: savedEdition.edition_number,
    article_count: savedEdition.articles.length,
    lead_headline: savedEdition.articles[0]?.title || "",
    is_sample_edition: false,
  };

  const editions = [newEntry, ...existing].sort((a, b) => b.date.localeCompare(a.date));
  await fs.writeFile(indexPath, JSON.stringify({ editions }, null, 2) + "\n", "utf8");
}

async function main() {
  if (!GEMINI_API_KEY) {
    console.error("✖ Falta la variable de entorno GEMINI_API_KEY.");
    process.exit(1);
  }

  const arNow = getArgentinaNow();
  console.log(`→ Generando edición de EL PRIMER MATE para ${arNow.isoDate} (${GEMINI_MODEL})...`);

  const [editorialLogic, editorSkill, previousEdition] = await Promise.all([
    fs.readFile(path.join(ROOT_DIR, "01-logica-editorial.md"), "utf8"),
    fs.readFile(path.join(ROOT_DIR, "02-skill-editor.md"), "utf8"),
    readPreviousEdition(),
  ]);

  const systemInstruction = `${editorialLogic}\n\n---\n\n${editorSkill}`;
  const userPrompt = buildUserPrompt(arNow, previousEdition);

  const { text, groundingChunks } = await callGeminiWithSearch(systemInstruction, userPrompt);
  console.log(`→ Respuesta recibida (${groundingChunks.length} referencias de búsqueda web).`);

  const rawEdition = extractJsonObject(text);

  // Determine edition number cleanly
  const nextEditionNumber =
    previousEdition && !previousEdition.is_sample_edition
      ? previousEdition.date === arNow.isoDate
        ? previousEdition.edition_number
        : (Number(previousEdition.edition_number) || 0) + 1
      : 1;

  rawEdition.edition_number = nextEditionNumber;
  rawEdition.is_sample_edition = false;
  rawEdition.published_at = arNow.publishedAt;

  // Validate structure + verify every HTTPS image via real HTTP request
  const validation = await sanitizeAndValidateEdition(rawEdition, {
    checkHttpImages: true,
    expectedDate: arNow.isoDate,
  });

  for (const w of validation.warnings) {
    console.warn(`⚠ ${w}`);
  }

  if (!validation.valid) {
    console.error("✖ La edición generada no superó la validación. Se conserva intacta la edición anterior:");
    for (const e of validation.errors) {
      console.error(`  - ${e}`);
    }
    process.exit(1);
  }

  const finalEdition = validation.edition;

  if (DRY_RUN) {
    console.log("✔ --dry-run completado con éxito. Titulares generados:");
    for (const a of finalEdition.articles) {
      console.log(`  #${a.id} [${a.category}] ${a.title}`);
    }
    return;
  }

  // Atomic write to historical archive + latest.json + index.json
  await fs.mkdir(EDITIONS_DIR, { recursive: true });
  const serialized = JSON.stringify(finalEdition, null, 2) + "\n";
  const editionPath = path.join(EDITIONS_DIR, `${finalEdition.date}.json`);
  const latestPath = path.join(DATA_DIR, "latest.json");

  await fs.writeFile(editionPath, serialized, "utf8");
  await fs.writeFile(latestPath, serialized, "utf8");
  await updateIndex(finalEdition);

  // Read-back verification (reemplazo cloud de leer_edicion)
  const readBack = JSON.parse(await fs.readFile(latestPath, "utf8"));
  const verifiedImages = readBack.articles.filter((a) => a.media).length;

  console.log(
    `✔ Edición publicada y verificada: ${readBack.date} (N.º ${readBack.edition_number}) · ${readBack.articles.length} noticias · ${verifiedImages} imágenes verificadas.`
  );
  for (const a of readBack.articles) {
    console.log(`  #${a.id} [${a.category}] ${a.title}`);
  }
}

main().catch((err) => {
  console.error(`✖ Error fatal generando edición: ${err.message}`);
  process.exit(1);
});
