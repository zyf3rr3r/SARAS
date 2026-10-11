import { FileText, Table2, Database, Code2, Globe } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface SkillDomainMeta {
  key: string;
  name: string;
  shortName: string;
  badge: string;
  icon: LucideIcon;
  desc: string;
  accept: string;
  max: string;
  title: string;
  instruction: string;
  color: {
    bg: string;
    text: string;
    border: string;
    accent: string;
  };
}

export const ALL_SKILL_DOMAINS: Record<string, SkillDomainMeta> = {
  word: {
    key: "word",
    name: "Word Processing",
    shortName: "Word",
    badge: "DOCX",
    icon: FileText,
    desc: "Technical documentation, page geometry & typography hierarchy",
    accept: ".docx,.doc",
    max: "20 MB",
    title: "Technical Documentation & Reporting",
    instruction:
      "Format a formal technical report following SMCC CCIS guidelines. Include Introduction, Methodology, Results, and Conclusion sections with standard heading styles.",
    color: {
      bg: "bg-[#2A4AA8]/10",
      text: "text-[#2A4AA8]",
      border: "border-[#2A4AA8]/20",
      accent: "#2A4AA8",
    },
  },
  spreadsheet: {
    key: "spreadsheet",
    name: "Spreadsheet Modeling",
    shortName: "Excel",
    badge: "XLSX",
    icon: Table2,
    desc: "Dynamic formula modeling, lookup functions & pivot charts",
    accept: ".xlsx,.xls,.csv",
    max: "20 MB",
    title: "Financial & Data Analysis Workbook",
    instruction:
      "Construct a multi-sheet data model utilizing advanced formulas (VLOOKUP/XLOOKUP, IF, SUMIF), proper data types, and embedded analytical charts.",
    color: {
      bg: "bg-[#0A6B0A]/10",
      text: "text-[#0A6B0A]",
      border: "border-[#0A6B0A]/20",
      accent: "#0A6B0A",
    },
  },
  database: {
    key: "database",
    name: "Database Design & SQL",
    shortName: "SQL",
    badge: "SQL",
    icon: Database,
    desc: "3NF relational schema normalization, constraints & queries",
    accept: ".sql,.db",
    max: "30 MB",
    title: "Relational Schema & Analytical Queries",
    instruction:
      "Write normalized (3NF) CREATE TABLE DDL scripts with primary & foreign keys, INSERT seed data, and analytical SELECT queries using JOINs and groupings.",
    color: {
      bg: "bg-[#B45309]/10",
      text: "text-[#B45309]",
      border: "border-[#B45309]/20",
      accent: "#B45309",
    },
  },
  programming: {
    key: "programming",
    name: "Programming & Logic",
    shortName: "Programming",
    badge: "Source Code",
    icon: Code2,
    desc: "Modular problem solving, syntax validation & boundary test execution",
    accept: ".c,.java,.py,.zip",
    max: "30 MB",
    title: "Algorithmic Implementation & Test Suite",
    instruction:
      "Implement the specified algorithms and data structures. Your program must read from standard input and pass all test cases in the Judge0 sandbox.",
    color: {
      bg: "bg-[#6D28D9]/10",
      text: "text-[#6D28D9]",
      border: "border-[#6D28D9]/20",
      accent: "#6D28D9",
    },
  },
  web_development: {
    key: "web_development",
    name: "Full-Stack Web Development",
    shortName: "Web Dev",
    badge: "HTML/CSS/JS/PHP/SQL",
    icon: Globe,
    desc: "Frontend interface, client scripting, PHP backend & database persistence",
    accept: ".html,.htm,.css,.js,.php,.sql",
    max: "50 MB",
    title: "Full-Stack Web Application (HTML, CSS, JS, PHP + MySQL)",
    instruction:
      "Develop a functional web application. Provide your frontend markup (HTML), visual styling (CSS), client script (JS), server endpoints (PHP), and database script (SQL). You can select and upload all project files directly.",
    color: {
      bg: "bg-[#0284C7]/10",
      text: "text-[#0284C7]",
      border: "border-[#0284C7]/20",
      accent: "#0284C7",
    },
  },
};

/**
 * Get domain metadata for a skill, customizing programming for C or Java when specified.
 */
export function getSkillDomainMeta(
  skillType: string,
  programmingLanguage?: string | null
): SkillDomainMeta {
  const base = ALL_SKILL_DOMAINS[skillType] || {
    key: skillType,
    name: skillType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    shortName: skillType,
    badge: "File",
    icon: FileText,
    desc: "Institutional practical assessment deliverable",
    accept: "*.*",
    max: "30 MB",
    title: "Assessment Deliverable",
    instruction: "Submit your practical assessment deliverable.",
    color: {
      bg: "bg-[#64748B]/10",
      text: "text-[#64748B]",
      border: "border-[#64748B]/20",
      accent: "#64748B",
    },
  };

  if (skillType === "programming" && programmingLanguage) {
    const lang = programmingLanguage.toLowerCase();
    if (lang === "c") {
      return {
        ...base,
        name: "Programming in C Language",
        shortName: "C Code",
        badge: "C (.c)",
        accept: ".c,.h",
        title: "C Language Algorithmic Implementation",
        instruction:
          "Implement the assigned problem in C (C99 / GCC standard). Your solution must read from stdin, output to stdout, and compile without errors.",
      };
    }
    if (lang === "java") {
      return {
        ...base,
        name: "Object-Oriented Programming (Java)",
        shortName: "Java Code",
        badge: "Java (.java)",
        accept: ".java",
        title: "Java Object-Oriented Solution & Test Suite",
        instruction:
          "Implement the specified classes and algorithmic methods in Java (OpenJDK standard). Your class must pass all automated test suites in the sandbox.",
      };
    }
  }

  return base;
}

/**
 * Derive curriculum skills from an exam object, falling back to defaults by year level.
 */
export function getExamCurriculumSkills(exam: any): SkillDomainMeta[] {
  if (exam?.skills && Array.isArray(exam.skills) && exam.skills.length > 0) {
    const enabled = exam.skills.filter((s: any) => s.enabled);
    if (enabled.length > 0) {
      return enabled.map((s: any) =>
        getSkillDomainMeta(s.skill_type, s.programming_language)
      );
    }
  }

  const yl = (exam?.year_level || "").toLowerCase();
  const track = (exam?.track || "word_track").toLowerCase();

  if (yl.includes("1") || yl.includes("first")) {
    return [
      track === "excel_track"
        ? ALL_SKILL_DOMAINS.spreadsheet
        : ALL_SKILL_DOMAINS.word,
      ALL_SKILL_DOMAINS.database,
      getSkillDomainMeta("programming", "c"),
    ];
  }

  if (yl.includes("2") || yl.includes("second")) {
    return [
      track === "excel_track"
        ? ALL_SKILL_DOMAINS.spreadsheet
        : ALL_SKILL_DOMAINS.word,
      ALL_SKILL_DOMAINS.database,
      getSkillDomainMeta("programming", "java"),
    ];
  }

  if (yl.includes("3") || yl.includes("third") || yl.includes("4") || yl.includes("fourth")) {
    return [
      ALL_SKILL_DOMAINS.spreadsheet,
      ALL_SKILL_DOMAINS.web_development,
    ];
  }

  return [
    ALL_SKILL_DOMAINS.word,
    ALL_SKILL_DOMAINS.spreadsheet,
    ALL_SKILL_DOMAINS.database,
    ALL_SKILL_DOMAINS.programming,
  ];
}
