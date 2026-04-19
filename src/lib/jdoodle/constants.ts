import { JDoodleRuntime } from "@/types";

// Maps Replix language IDs to JDoodle API language codes and version indexes
// Reference: https://www.jdoodle.com/docs/compiler-apis/supported-languages-versions/
export const JDOODLE_LANG_MAP: Record<string, JDoodleRuntime> = {
  javascript: { language: "nodejs", versionIndex: "4" },
  typescript: { language: "typescript", versionIndex: "0" },
  python: { language: "python3", versionIndex: "5" },
  java: { language: "java", versionIndex: "5" },
  go: { language: "go", versionIndex: "5" },
  rust: { language: "rust", versionIndex: "5" },
  c: { language: "c", versionIndex: "6" },
  cpp: { language: "cpp", versionIndex: "6" },
  csharp: { language: "csharp", versionIndex: "5" },
  ruby: { language: "ruby", versionIndex: "5" },
  swift: { language: "swift", versionIndex: "5" },
  crystal: { language: "crystal", versionIndex: "0" },
  dart: { language: "dart", versionIndex: "5" },
  fsharp: { language: "fsharp", versionIndex: "2" },
  elixir: { language: "elixir", versionIndex: "5" },
  fortran: { language: "fortran", versionIndex: "5" },
  kotlin: { language: "kotlin", versionIndex: "4" },
  ocaml: { language: "ocaml", versionIndex: "3" },
  php: { language: "php", versionIndex: "5" },
  scala: { language: "scala", versionIndex: "5" },
  sqlite3: { language: "sql", versionIndex: "5" },
};
