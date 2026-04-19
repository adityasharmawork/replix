// JDoodle's WebSocket API requires their specific SockJS + webstomp versions.
// npm packages (sockjs-client, webstomp-client, @stomp/stompjs) all produce
// protocol errors (code 1002). The only reliable approach is to load JDoodle's
// own scripts from their CDN, exactly as their official example does.

/* eslint-disable @typescript-eslint/no-explicit-any */

let currentToken: string | null = null;
let tokenTimestamp: number = 0;
let socketClient: any = null;

export interface ExecuteParams {
  script: string;
  language: string;
  versionIndex: string;
  stdin?: string;
  onOutput: (chunk: string) => void;
  onError: (error: string) => void;
  onStatusChange?: (status: number) => void;
}

export interface ExecuteResult {
  output: string;
  error: string | null;
  statusCode: number;
}

// Wait for JDoodle's SockJS + webstomp globals (loaded via next/script in page.tsx)
async function ensureLibsLoaded(): Promise<void> {
  const w = window as any;
  if (w.SockJS && w.webstomp) return;

  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 100));
    if (w.SockJS && w.webstomp) return;
  }

  throw new Error(
    "WebSocket libraries not loaded. Please refresh the page and try again."
  );
}

async function ensureToken(): Promise<string> {
  if (currentToken && Date.now() - tokenTimestamp < 170_000) {
    return currentToken;
  }

  const res = await fetch("/api/jdoodle/token", { method: "POST" });

  if (!res.ok) {
    const errData = await res
      .json()
      .catch(() => ({ error: "Failed to get auth token" }));
    throw new Error(
      errData.error || `Token request failed with status ${res.status}`
    );
  }

  const data = await res.json();
  currentToken = data.token;
  tokenTimestamp = Date.now();
  return currentToken!;
}

export async function executeCode(
  params: ExecuteParams
): Promise<ExecuteResult> {
  disconnect();

  await ensureLibsLoaded();
  const token = await ensureToken();

  const w = window as any;

  return new Promise<ExecuteResult>((resolve, reject) => {
    let accumulatedOutput = "";
    let resolved = false;
    let stompConnected = false;

    // Track all received chunks so we can strip cpuTime (the last chunk)
    const allChunks: string[] = [];

    const finish = (error: string | null) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);

      // Strip JDoodle's cpuTime from the end of output.
      // JDoodle always sends the CPU time (e.g. "10.319") as the very
      // last STOMP message. Check if the last chunk is a decimal number.
      if (allChunks.length > 0) {
        const lastChunk = allChunks[allChunks.length - 1];
        const trimmed = lastChunk.trim();
        if (trimmed && /^\d+\.\d+$/.test(trimmed)) {
          accumulatedOutput = accumulatedOutput.slice(0, -lastChunk.length);
        }
      }

      // If we have program output, treat as success regardless of
      // connection close errors. JDoodle sometimes sends error-like
      // frames when the program exits normally.
      const finalError = accumulatedOutput.trim() ? null : error;

      resolve({
        output: accumulatedOutput,
        error: finalError,
        statusCode: finalError ? 500 : 200,
      });
    };

    // 120-second timeout for interactive programs
    const timeout = setTimeout(() => {
      if (!resolved) {
        disconnect();
        finish("Execution timed out after 120 seconds");
      }
    }, 120_000);

    const sock = new w.SockJS("https://api.jdoodle.com/v1/stomp");
    const client = w.webstomp.over(sock, {
      heartbeat: false,
      debug: false,
    });

    socketClient = client;

    function onWsConnection() {
      stompConnected = true;

      client.subscribe(
        "/user/queue/execute-i",
        (message: any) => {
          const body: string = message.body;
          const statusCode = parseInt(message.headers?.statusCode, 10);

          if (statusCode === 201) {
            params.onStatusChange?.(201);
            return;
          }
          if (statusCode === 500 || statusCode === 410) {
            finish(body || "Server error");
            return;
          }
          if (statusCode === 429) {
            finish("Daily execution limit reached. Please try again tomorrow.");
            return;
          }
          if (statusCode === 400) {
            finish(body || "Invalid request");
            return;
          }
          if (statusCode === 401) {
            finish(body || "Unauthorized request");
            return;
          }

          // Regular output — display immediately, no buffering
          if (body) {
            allChunks.push(body);
            accumulatedOutput += body;
            params.onOutput(body);
          }
        }
      );

      // Send code for execution
      const data = JSON.stringify({
        script: params.script,
        language: params.language,
        versionIndex: parseInt(params.versionIndex, 10),
      });

      client.send("/app/execute-ws-api-token", data, {
        message_type: "execute",
        token: token,
      });

      // Send pre-loaded stdin
      if (params.stdin) {
        setTimeout(() => {
          if (socketClient && socketClient.connected) {
            socketClient.send(
              "/app/execute-ws-api-token",
              params.stdin + "\n",
              { message_type: "input" }
            );
          }
        }, 500);
      }
    }

    function onWsConnectionFailed(e: any) {
      if (!resolved) {
        if (stompConnected) {
          // Connection closed after STOMP was established = program finished.
          // Call finish immediately (no delay) to prevent race conditions
          // with React state reads.
          finish(null);
        } else {
          resolved = true;
          clearTimeout(timeout);
          const msg =
            e?.body ||
            e?.reason ||
            "WebSocket connection failed. Please try again.";
          reject(new Error(msg));
        }
      }
    }

    client.connect({}, onWsConnection, onWsConnectionFailed);
  });
}

export function sendInteractiveInput(input: string): void {
  if (!socketClient || !socketClient.connected) return;

  socketClient.send("/app/execute-ws-api-token", input, {
    message_type: "input",
  });
}

export function disconnect(): void {
  if (socketClient) {
    try {
      if (socketClient.connected) {
        socketClient.disconnect();
      }
    } catch {
      // Ignore errors during cleanup
    }
    socketClient = null;
  }
}
