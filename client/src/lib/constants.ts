/**
 * constants.ts — Shared application constants.
 *
 * Extracted from mockData.ts so that non-mock values (like the SMCC logo path)
 * are not coupled to test/demo data. Import from here instead of mockData.ts.
 */

/** Path to the SMCC institutional seal, served from /public/images/ */
export const SMCC_LOGO = "/images/smcc-logo-transparent.png";

/** Official SARAS Full Brandmark & Typography Logo, served from /public/images/ */
export const SARAS_LOGO = "/images/saras-logo.png";

/** Official SARAS Emblem Mark (S-ribbon & Assessment Check), served from /public/images/ */
export const SARAS_MARK = "/images/saras-mark.png";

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

