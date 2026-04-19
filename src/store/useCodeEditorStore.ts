import { LANGUAGE_CONFIG } from "@/app/editor/_constants";
import { create } from "zustand";
import { Monaco } from "@monaco-editor/react";
import { CodeEditorState } from "@/types";

const getInitialState = () => {
    if (typeof window === "undefined") {
        return {
            language: "javascript",
            fontSize: 16,
            theme: "github-dark",
        };
    }

    const savedLanguage = localStorage.getItem("editor-language") || "javascript";
    const savedTheme = localStorage.getItem("editor-theme") || "github-dark";
    const savedFontSize = localStorage.getItem("editor-font-size") || 16;

    return {
        language: savedLanguage,
        theme: savedTheme,
        fontSize: Number(savedFontSize),
    };
};

export const useCodeEditorStore = create<CodeEditorState>((set, get) => {
    const initialState = getInitialState();
    return {
        ...initialState,
        output: "",
        outputLines: [],
        isRunning: false,
        isInteractiveMode: false,
        error: null,
        editor: null,
        executionResult: null,
        runTimeMs: null,

        getCode: () => get().editor?.getValue() || "",

        setCode: (newCode: string) => {
            const editor = get().editor;
            const currentLanguage = get().language;

            if (editor) {
                editor.setValue(newCode);
                localStorage.setItem(`editor-code-${currentLanguage}`, newCode);
            }
        },

        setEditor: (editor: Monaco) => {
            const savedCode = localStorage.getItem(`editor-code-${get().language}`);
            if (savedCode) editor.setValue(savedCode);
            set({ editor });
        },

        setTheme: (theme: string) => {
            localStorage.setItem("editor-theme", theme);
            set({ theme });
        },

        setFontSize: (fontSize: number) => {
            localStorage.setItem("editor-font-size", fontSize.toString());
            set({ fontSize });
        },

        setLanguage: (language: string) => {
            const currentCode = get().editor?.getValue();
            if (currentCode) {
                localStorage.setItem(`editor-code-${get().language}`, currentCode);
            }

            localStorage.setItem("editor-language", language);

            set({
                language,
                output: "",
                outputLines: [],
                error: null,
            });
        },

        setInteractiveMode: (mode: boolean) => {
            set({ isInteractiveMode: mode });
        },

        runCode: async (stdin) => {
            const { language, getCode, isInteractiveMode } = get();
            const code = getCode();

            if (!code) {
                set({ error: "Please write some code" });
                return;
            }

            set({
                isRunning: true,
                error: null,
                output: "",
                outputLines: [],
                executionResult: null,
                runTimeMs: null,
            });

            const runtime = LANGUAGE_CONFIG[language].jdoodleRuntime;
            const t0 = performance.now();

            try {
                if (isInteractiveMode) {
                    // WebSocket mode — interactive execution
                    const { executeCode } = await import("@/lib/jdoodle/client");

                    const result = await executeCode({
                        script: code,
                        language: runtime.language,
                        versionIndex: runtime.versionIndex,
                        stdin: stdin || undefined,
                        onOutput: (chunk) => {
                            set((state) => ({
                                outputLines: [...state.outputLines, chunk],
                                output: state.output + chunk,
                            }));
                        },
                        onError: () => {
                            // Error will be set when the promise resolves with result.error
                        },
                        onStatusChange: (status) => {
                            if (status === 201) {
                                // Execution started — program may request input
                            }
                        },
                    });

                    const t1 = performance.now();

                    const cleanOutput = result.output.trim();

                    if (result.error) {
                        set({
                            error: result.error,
                            outputLines: cleanOutput ? [cleanOutput] : [],
                            executionResult: {
                                code,
                                output: cleanOutput,
                                error: result.error,
                            },
                        });
                    } else {
                        set({
                            output: cleanOutput,
                            outputLines: cleanOutput ? [cleanOutput] : [],
                            error: null,
                            runTimeMs: t1 - t0,
                            executionResult: {
                                code,
                                output: cleanOutput,
                                error: null,
                            },
                        });
                    }
                } else {
                    // REST mode — non-interactive execution (default)
                    const response = await fetch("/api/jdoodle/execute", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            script: code,
                            language: runtime.language,
                            versionIndex: runtime.versionIndex,
                            stdin: stdin || "",
                        }),
                    });

                    const t1 = performance.now();
                    const runTimeMs = t1 - t0;
                    const data = await response.json();

                    // Handle API-level errors
                    if (data.error && !data.output) {
                        set({
                            error: data.error,
                            executionResult: {
                                code,
                                output: "",
                                error: data.error,
                            },
                        });
                        return;
                    }

                    // JDoodle REST: statusCode 200 = success, others may indicate errors
                    // Errors (compilation/runtime) appear in the output field
                    const output = data.output || "";
                    const statusCode = data.statusCode;

                    if (statusCode !== 200) {
                        set({
                            error: output,
                            executionResult: {
                                code,
                                output: "",
                                error: output,
                            },
                        });
                    } else {
                        set({
                            output: output.trim(),
                            error: null,
                            runTimeMs,
                            executionResult: {
                                code,
                                output: output.trim(),
                                error: null,
                            },
                        });
                    }
                }
            } catch (error) {
                console.error("Error running the code:", error);
                const errorMessage =
                    error instanceof Error ? error.message : "Error running the code";
                set({
                    error: errorMessage,
                    runTimeMs: null,
                    executionResult: {
                        code,
                        output: "",
                        error: errorMessage,
                    },
                });
            } finally {
                // Always replace streaming outputLines with the final clean
                // output from executionResult (strips cpuTime metadata)
                const finalResult = get().executionResult;
                if (finalResult && finalResult.output) {
                    set({
                        isRunning: false,
                        output: finalResult.output,
                        outputLines: [finalResult.output],
                    });
                } else {
                    set({ isRunning: false });
                }
            }
        },

        sendInput: (input: string) => {
            import("@/lib/jdoodle/client").then(({ sendInteractiveInput }) => {
                sendInteractiveInput(input + "\n");
                // Don't echo input here — JDoodle already includes user input
                // in its output stream (e.g., "Enter a number: 10")
            });
        },

        stopExecution: () => {
            import("@/lib/jdoodle/client").then(({ disconnect }) => {
                disconnect();
                set({ isRunning: false });
            });
        },
    };
});

export const getExecutionResult = () =>
    useCodeEditorStore.getState().executionResult;
