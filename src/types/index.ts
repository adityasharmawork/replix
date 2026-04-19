import { Monaco } from "@monaco-editor/react";
import { Id } from "../../convex/_generated/dataModel";

export interface Theme {
  id: string;
  label: string;
  color: string;
}

export interface Language {
  id: string;
  label: string;
  logoPath: string;
  monacoLanguage: string;
  defaultCode: string;
  jdoodleRuntime: JDoodleRuntime;
}

export interface JDoodleRuntime {
  language: string;
  versionIndex: string;
}

export interface ExecuteCodeResponse {
  compile?: {
    output: string;
  };
  run?: {
    output: string;
    stderr: string;
  };
}

export interface ExecutionResult {
  code: string;
  output: string;
  error: string | null;
}

export interface CodeEditorState {
  language: string;
  output: string;
  outputLines: string[];
  isRunning: boolean;
  isInteractiveMode: boolean;
  error: string | null;
  theme: string;
  fontSize: number;
  editor: Monaco | null;
  executionResult: ExecutionResult | null;
  runTimeMs: number | null;

  setEditor: (editor: Monaco) => void;
  getCode: () => string;
  setCode: (newCode: string) => void;
  setLanguage: (language: string) => void;
  setTheme: (theme: string) => void;
  setFontSize: (fontSize: number) => void;
  setInteractiveMode: (mode: boolean) => void;
  runCode: (stdin: string) => Promise<void>;
  sendInput: (input: string) => void;
  stopExecution: () => void;
}

export interface Snippet {
  _id: Id<"snippets">;
  _creationTime: number;
  userId: string;
  language: string;
  code: string;
  title: string;
  userName: string;
}