#!/usr/bin/env node
/**
 * Validador estructural y HTTP para ediciones de EL PRIMER MATE.
 * Puede importarse como módulo o ejecutarse por CLI:
 *   node scripts/validar_edicion.mjs site/data/latest.json [--check-http]
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const OFFICIAL_CATEGORIES = [
  "Actualidad argentina",
  "Actualidad internacional",
  "Economía e inversiones",
  "Tecnología e inteligencia artificial",
  "Cultura y entretenimiento",
  "Ciencia y descubrimientos",
  "Espacio y exploración espacial",
];

const CATEGORY_NORMALIZATION = new Map(
  OFFICIAL_CATEGORIES.map((cat) => [
    cat
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
    cat,
  ])
);

export function normalizeCategory(raw) {
  const key = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (CATEGORY_NORMALIZATION.has(key)) {
    return CATEGORY_NORMALIZATION.get(key);
  }
  if (key.includes("argentin")) return "Actualidad argentina";
  if (key.includes("internacional") || key.includes("geopol")) return "Actualidad internacional";
  if (key.includes("econom") || key.includes("invers") || key.includes("finanz"))
    return "Economía e inversiones";
  if (key.includes("tecnolog") || key.includes("inteligencia artificial") || key.includes("ia"))
    return "Tecnología e inteligencia artificial";
  if (key.includes("cultur") || key.includes("entreten")) return "Cultura y entretenimiento";
  if (key.includes("cienc") || key.includes("descubr") || key.includes("medic"))
    return "Ciencia y descubrimientos";
  if (key.includes("espacio") || key.includes("astronom") || key.includes("espacial"))
    return "Espacio y exploración espacial";
  return "Actualidad internacional";
}

function isValidUrl(raw, requireHttps = false) {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    if (requireHttps) return parsed.protocol === "https:";
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function verifyImageUrl(url, timeoutMs = 8000) {
  if (!isValidUrl(url, true)) {
    return { ok: false, reason: "URL no es HTTPS válida" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = {
    "User-Agent": "ElPrimerMate-EditorialValidator/1.0 (+https://github.com/acarrica/diario)",
    Accept: "image/*,*/*;q=0.8",
  };

  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers,
    });

    if (!res.ok || res.status === 405) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { ...headers, Range: "bytes=0-1024" },
      });
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!res.ok) {
      return { ok: false, reason: `HTTP ${res.status}` };
    }
    if (!contentType.startsWith("image/")) {
      return { ok: false, reason: `Content-Type no es imagen (${contentType || "vacío"})` };
    }
    return { ok: true, contentType };
  } catch (err) {
    return { ok: false, reason: err.name === "AbortError" ? "Timeout" : err.message };
  } finally {
    clearTimeout(timer);
  }
}

export async function sanitizeAndValidateEdition(edition, options = {}) {
  const { checkHttpImages = false, expectedDate = null } = options;
  const errors = [];
  const warnings = [];

  if (!edition || typeof edition !== "object") {
    return { valid: false, errors: ["La edición no es un objeto JSON válido."], warnings, edition: null };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(edition.date || ""))) {
    errors.push(`Fecha inválida: "${edition.date}". Se esperaba YYYY-MM-DD.`);
  } else if (expectedDate && edition.date !== expectedDate) {
    warnings.push(`Fecha de edición (${edition.date}) difiere de la esperada (${expectedDate}); se normaliza.`);
    edition.date = expectedDate;
  }

  if (!Array.isArray(edition.articles) || edition.articles.length < 4) {
    errors.push(
      `Cantidad insuficiente de artículos (${Array.isArray(edition.articles) ? edition.articles.length : 0}). Mínimo seguro: 4.`
    );
    return { valid: false, errors, warnings, edition };
  }

  if (edition.articles.length < 6 || edition.articles.length > 10) {
    warnings.push(
      `Cantidad de artículos fuera del rango editorial ideal 6–10: ${edition.articles.length}.`
    );
  }

  const sanitizedArticles = [];

  for (let i = 0; i < edition.articles.length; i++) {
    const raw = edition.articles[i];
    const idx = i + 1;

    if (!raw || typeof raw !== "object") {
      errors.push(`Artículo #${idx} no es un objeto válido.`);
      continue;
    }

    const title = String(raw.title || "").trim();
    const executiveSummary = String(raw.executive_summary || "").trim();
    const whatHappened = String(raw.body?.what_happened || "").trim();
    const context = String(raw.body?.context || "").trim();
    const whyItMatters = String(raw.body?.why_it_matters || "").trim();

    if (!title) errors.push(`Artículo #${idx} sin titular.`);
    if (!executiveSummary) errors.push(`Artículo #${idx} sin resumen ejecutivo.`);
    if (!whatHappened) errors.push(`Artículo #${idx} sin apartado 'Qué pasó'.`);
    if (!context) errors.push(`Artículo #${idx} sin apartado 'Contexto'.`);
    if (!whyItMatters) errors.push(`Artículo #${idx} sin apartado 'Por qué importa'.`);

    const sources = Array.isArray(raw.sources)
      ? raw.sources
          .filter((s) => s && typeof s.name === "string" && isValidUrl(s.url))
          .map((s) => ({ name: s.name.trim(), url: s.url.trim() }))
      : [];

    if (sources.length === 0) {
      errors.push(`Artículo #${idx} ("${title.slice(0, 40)}") no tiene ninguna fuente con URL válida.`);
    }

    let leadSource = null;
    if (raw.lead_source && raw.lead_source.name && isValidUrl(raw.lead_source.url)) {
      leadSource = {
        name: String(raw.lead_source.name).trim(),
        url: String(raw.lead_source.url).trim(),
      };
    } else if (sources.length > 0) {
      leadSource = sources[0];
    }

    const perspectives = Array.isArray(raw.perspectives)
      ? raw.perspectives
          .filter((p) => p && p.outlet && p.summary)
          .map((p) => ({
            outlet: String(p.outlet).trim(),
            country: p.country ? String(p.country).trim() : null,
            institutional_note: p.institutional_note ? String(p.institutional_note).trim() : null,
            summary: String(p.summary).trim(),
            url: isValidUrl(p.url) ? p.url.trim() : null,
          }))
      : [];

    // Strict media validation (omit cleanly if missing metadata or HTTP fails)
    let media = null;
    if (raw.media && raw.media.image && raw.media.image_alt && raw.media.image_credit) {
      const candidateUrl = String(raw.media.image).trim();
      if (!isValidUrl(candidateUrl, true)) {
        warnings.push(`Artículo #${idx}: imagen omitida porque no usa HTTPS directo.`);
      } else if (checkHttpImages) {
        const check = await verifyImageUrl(candidateUrl);
        if (check.ok) {
          media = {
            image: candidateUrl,
            image_alt: String(raw.media.image_alt).trim(),
            image_credit: String(raw.media.image_credit).trim(),
          };
        } else {
          warnings.push(`Artículo #${idx}: imagen omitida tras verificación HTTP (${check.reason}).`);
        }
      } else {
        media = {
          image: candidateUrl,
          image_alt: String(raw.media.image_alt).trim(),
          image_credit: String(raw.media.image_credit).trim(),
        };
      }
    }

    sanitizedArticles.push({
      id: idx,
      category: normalizeCategory(raw.category),
      title,
      executive_summary: executiveSummary,
      lead_source: leadSource,
      body: {
        what_happened: whatHappened,
        context,
        why_it_matters: whyItMatters,
      },
      perspectives_dispute_note:
        perspectives.length > 0 && raw.perspectives_dispute_note
          ? String(raw.perspectives_dispute_note).trim()
          : null,
      perspectives,
      visual_data: raw.visual_data && typeof raw.visual_data === "object" ? raw.visual_data : null,
      media,
      sources,
    });
  }

  const sanitizedEdition = {
    edition_number: Number(edition.edition_number) || 1,
    is_sample_edition: Boolean(edition.is_sample_edition),
    date: edition.date,
    published_at: edition.published_at || new Date().toISOString(),
    timezone: "America/Argentina/Buenos_Aires",
    estimated_reading_minutes: {
      executive_summary: Number(edition.estimated_reading_minutes?.executive_summary) || 2,
      full_edition: Number(edition.estimated_reading_minutes?.full_edition) || 5,
    },
    articles: sanitizedArticles,
  };

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    edition: sanitizedEdition,
  };
}

// CLI entrypoint
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const filePath = process.argv[2] || "site/data/latest.json";
  const checkHttpImages = process.argv.includes("--check-http");

  const rawText = await fs.readFile(filePath, "utf8");
  const parsed = JSON.parse(rawText);
  const result = await sanitizeAndValidateEdition(parsed, { checkHttpImages });

  for (const w of result.warnings) {
    console.warn(`⚠ ${w}`);
  }
  if (!result.valid) {
    for (const e of result.errors) {
      console.error(`✖ ${e}`);
    }
    process.exit(1);
  }

  const imgCount = result.edition.articles.filter((a) => a.media).length;
  console.log(
    `✔ Edición válida: ${result.edition.date} (N.º ${result.edition.edition_number}) · ${result.edition.articles.length} artículos · ${imgCount} imágenes verificadas.`
  );
}
