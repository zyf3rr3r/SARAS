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
    desc: "Document layout, headings, and citations",
    accept: ".docx,.doc",
    max: "20 MB",
    title: "Technical Report Formatting",
    instruction:
      "Format a technical report with Introduction, Methodology, Results, and Conclusion sections using standard heading styles.",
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
    desc: "Formulas, lookups, and summary charts",
    accept: ".xlsx,.xls,.csv",
    max: "20 MB",
    title: "Data Analysis Workbook",
    instruction:
      "Build a multi-sheet workbook using lookup formulas (VLOOKUP/XLOOKUP, IF, SUMIF) and summary charts.",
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
    desc: "Normalized tables, keys, and SQL queries",
    accept: ".sql,.db",
    max: "30 MB",
    title: "Relational Schema & Queries",
    instruction:
      "Write 3NF CREATE TABLE scripts with primary and foreign keys, sample data, and SELECT queries.",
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
    desc: "Code implementation and automated tests",
    accept: ".c,.java,.py,.zip",
    max: "30 MB",
    title: "Program Implementation",
    instruction:
      "Write a program that reads standard input and passes all automated test cases.",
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
    desc: "HTML, CSS, JS, PHP, and MySQL app",
    accept: ".html,.htm,.css,.js,.php,.sql",
    max: "50 MB total, 2 MB per file",
    title: "Web Application (HTML, CSS, JS, PHP + MySQL)",
    instruction:
      "Upload your HTML, CSS, JS, PHP, and SQL project files directly.",
    color: {
      bg: "bg-[#0284C7]/10",
      text: "text-[#0284C7]",
      border: "border-[#0284C7]/20",
      accent: "#0284C7",
    },
  },
};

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
    desc: "Practical exam deliverable",
    accept: "*.*",
    max: "30 MB",
    title: "Exam Deliverable",
    instruction: "Upload your required project file.",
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
        name: "Programming in C",
        shortName: "C Code",
        badge: "C (.c)",
        accept: ".c,.h",
        title: "C Program Implementation",
        instruction:
          "Write your solution in C (C99 / GCC). Read from stdin, print to stdout, and ensure it compiles cleanly.",
      };
    }
    if (lang === "java") {
      return {
        ...base,
        name: "Object-Oriented Programming (Java)",
        shortName: "Java Code",
        badge: "Java (.java)",
        accept: ".java",
        title: "Java Program Implementation",
        instruction:
          "Write your solution in Java (OpenJDK) and ensure it passes all automated test cases.",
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
