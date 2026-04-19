"use client";

import { useCodeEditorStore } from "@/store/useCodeEditorStore";
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Copy,
  Square,
  Terminal,
} from "lucide-react";
import { SignedIn, SignedOut } from "@clerk/nextjs";
import { useRef, useEffect, useState, KeyboardEvent } from "react";

function TerminalPanel() {
  const { outputLines, output, error, isRunning, sendInput, stopExecution } =
    useCodeEditorStore();

  const [inputValue, setInputValue] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasContent = error || output;

  // Auto-scroll within the terminal container (NOT the page) when new output arrives
  useEffect(() => {
    if (outputLines.length > 0 && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [outputLines.length]);

  // Auto-focus input when running (without scrolling the page)
  useEffect(() => {
    if (isRunning && inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
    }
  }, [isRunning, outputLines.length]);

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && inputValue) {
      sendInput(inputValue);
      setInputValue("");
    }
  };

  const handleCopy = async () => {
    if (!hasContent) return;
    await navigator.clipboard.writeText(error || output);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="relative h-full min-h-56 flex flex-col xl:max-w-[34vw] xl:ml-72">
      <div className="relative bg-[#181825] rounded-xl p-3 ring-1 ring-gray-800/50 flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-[#1e1e2e] ring-1 ring-gray-800/50">
              <Terminal className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-300">Terminal</span>
            {isRunning && (
              <span className="text-xs text-emerald-400 animate-pulse ml-1">
                Running...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isRunning && (
              <button
                onClick={stopExecution}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-red-400 hover:text-red-300 bg-[#1e1e2e]
                  rounded-lg ring-1 ring-red-800/30 hover:ring-red-700/50 transition-all"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            )}

            {hasContent && (
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-gray-400 hover:text-gray-300 bg-[#1e1e2e]
                  rounded-lg ring-1 ring-gray-800/50 hover:ring-gray-700/50 transition-all"
              >
                {isCopied ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Terminal Area */}
        <div className="relative flex-1 flex flex-col">
          <div
            ref={scrollContainerRef}
            className="relative bg-[#1e1e2e]/50 backdrop-blur-sm border border-[#313244]
              rounded-xl p-3 h-full overflow-auto font-mono text-sm flex-1 flex flex-col"
          >
            {!isRunning && !hasContent ? (
              // Idle state
              <div className="h-full flex flex-col items-center justify-center text-gray-500">
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gray-800/50 ring-1 ring-gray-700/50 mb-4">
                  <Clock className="w-6 h-6" />
                </div>
                <SignedIn>
                  <p className="text-center">
                    Run your code to see the output here...
                  </p>
                </SignedIn>
                <SignedOut>
                  <p className="text-center">Sign in to run your code...</p>
                </SignedOut>
              </div>
            ) : (
              <>
                {/* Streaming output */}
                <div className="flex-1 whitespace-pre-wrap text-gray-300 min-h-0">
                  {outputLines.map((line, i) => (
                    <span key={i}>{line}</span>
                  ))}
                </div>

                {/* Error display (after execution completes) */}
                {!isRunning && error && (
                  <div className="flex items-start gap-3 text-red-400 mt-2 pt-2 border-t border-gray-700/30">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-medium">Execution Error</div>
                      <pre className="whitespace-pre-wrap text-red-400/80">
                        {error}
                      </pre>
                    </div>
                  </div>
                )}

                {/* Success indicator */}
                {!isRunning && output && !error && (
                  <div className="flex items-center gap-2 text-emerald-400 mt-2 pt-2 border-t border-gray-700/30">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-xs font-medium">
                      Execution Successful
                    </span>
                  </div>
                )}

                {/* Interactive input — only show after program has produced output */}
                {isRunning && outputLines.length > 0 && (
                  <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-gray-700/30">
                    <span className="text-emerald-400 font-bold">&gt;</span>
                    <input
                      ref={inputRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="Type input and press Enter..."
                      className="flex-1 bg-transparent text-gray-200 font-mono text-sm outline-none placeholder-gray-600"
                      autoComplete="off"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TerminalPanel;
