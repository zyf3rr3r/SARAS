/**
 * constants.ts — Shared application constants.
 *
 * Extracted from mockData.ts so that non-mock values (like the SMCC logo path)
 * are not coupled to test/demo data. Import from here instead of mockData.ts.
 */

/** Path to the SMCC institutional seal, served from /public/images/ */
export const SMCC_LOGO = "/images/smcc-logo-transparent.png";

export const SARAS_TITLE = "Skill-Based Automated Revalida Assessment System";

const brand = "/images/code-and-cap";
export const SARAS_ARTWORK = {
  mark: { light: `${brand}/saras-symbol-light.svg`, dark: `${brand}/saras-symbol-dark.svg`, width: 228, height: 228 },
  wordmark: { light: `${brand}/saras-wordmark-light.svg`, dark: `${brand}/saras-wordmark-dark.svg`, width: 783, height: 196 },
  full: { light: `${brand}/saras-full-light.svg`, dark: `${brand}/saras-full-dark.svg`, width: 861, height: 259 },
  stacked: { light: `${brand}/saras-stacked-light.svg`, dark: `${brand}/saras-stacked-dark.svg`, width: 571, height: 564 },
} as const;
export const SARAS_LOGO = SARAS_ARTWORK.full.light;
export const SARAS_MARK = SARAS_ARTWORK.mark.light;

/** Official SARAS Skill Domain Vector SVGs, served from /public/images/skills/ */
export const SKILL_ICONS = {
  word: "/images/skills/word.svg",
  spreadsheet: "/images/skills/spreadsheet.svg",
  excel: "/images/skills/excel.svg",
  database: "/images/skills/database.svg",
  sql: "/images/skills/sql.svg",
  programming: "/images/skills/programming.svg",
} as const;

export function getSkillIconUrl(skill?: string | null): string {
  const normalized = (skill || "").toLowerCase().trim();
  if (normalized.includes("word") || normalized.includes("doc")) return SKILL_ICONS.word;
  if (normalized.includes("spread") || normalized.includes("excel") || normalized.includes("xls")) return SKILL_ICONS.excel;
  if (normalized.includes("data") || normalized.includes("sql") || normalized.includes("db")) return SKILL_ICONS.sql;
  if (normalized.includes("prog") || normalized.includes("code") || normalized.includes("py") || normalized.includes("logic")) return SKILL_ICONS.programming;
  return SKILL_ICONS.word;
}

