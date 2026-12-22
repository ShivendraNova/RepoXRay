export type Language =
  | "TypeScript"
  | "JavaScript"
  | "Python"
  | "Go"
  | "Rust"
  | "Java"
  | "Ruby"
  | "PHP"
  | "C#"
  | "C++"
  | "CSS"
  | "HTML"
  | "Other";

export interface AnalyzedFile {
  path: string;
  language: Language;
  imports: string[];
  dependencies: string[];
}

export interface ArchitectureAnalysis {
  repository: {
    fullName: string;
    description: string | null;
    defaultBranch: string;
    ref: string;
    htmlUrl: string;
    stars: number;
    analyzedAt: string;
    fileCount: number;
    truncated: boolean;
  };
  files: AnalyzedFile[];
  languages: Record<string, number>;
  frameworks: string[];
  entryPoints: string[];
  unresolvedImports: number;
  cycles: string[][];
  highlyCoupled: string[];
}
