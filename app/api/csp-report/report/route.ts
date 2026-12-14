import { NextResponse } from "next/server";

// Force Node.js runtime for stream handling and AbortController
export const runtime = "nodejs";

const MAX_REPORT_SIZE = 10 * 1024; // 10 KB in bytes
const BACKEND_TIMEOUT = 10000; // 10 seconds
const STREAM_READ_TIMEOUT = 10000; // 10 seconds for request body reading

// Sentinel error used to reliably distinguish a stream-read timeout from
// normal completion or other read failures. The timeout is detected by
// racing reader.read() against a timer — never inferred from
// reader.cancel(), which is best-effort and may not settle the pending read.
class StreamTimeoutError extends Error {
  constructor() {
    super("Request body read timeout");
    this.name = "StreamTimeoutError";
  }
}

function getApiUrl(): string {
  // Fail closed: only an explicit development environment gets the
  // relaxed rules. Unset/staging/preview envs are treated as production.
  const isDev = process.env.NODE_ENV === "development";
  
  // In production, require API_URL explicitly (no NEXT_PUBLIC_API_URL fallback)
  if (!isDev) {
    const apiUrl = process.env.API_URL;
    if (!apiUrl) {
      throw new Error("API_URL environment variable is required in production");
    }
    return validateBackendUrl(apiUrl, true);
  }
  
  // In development, allow API_URL or NEXT_PUBLIC_API_URL, with localhost fallback
  const apiUrl = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return "http://localhost:5000";
  }
  return validateBackendUrl(apiUrl, false);
}

function validateBackendUrl(apiUrl: string, requireHttps: boolean): string {
  try {
    const url = new URL(apiUrl);
    
    // Reject unexpected protocols
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("API_URL must use HTTP or HTTPS protocol");
    }
    
    // Require HTTPS in production
    if (requireHttps && url.protocol !== "https:") {
      throw new Error("API_URL must use HTTPS in production");
    }
    
    // Reject embedded credentials (e.g., https://user:pass@host.com)
    if (url.username || url.password) {
      throw new Error("API_URL must not contain embedded credentials");
    }
    
    // Reject query strings and fragments
    if (url.search || url.hash) {
      throw new Error("API_URL must not contain query strings or fragments");
    }
    
    // Clean URL without credentials, query, or fragment
    const cleanUrl = `${url.protocol}//${url.host}`;
    
    return cleanUrl;
  } catch (error) {
    if (error instanceof Error && error.message.includes("API_URL")) {
      throw error;
    }
    throw new Error(`Invalid API_URL format: ${apiUrl}`);
  }
}

function getInternalApiKey(): string | null {
  const isDev = process.env.NODE_ENV === "development";
  const internalKey = process.env.INTERNAL_API_KEY;
  
  // In production, INTERNAL_API_KEY is required
  if (!isDev && !internalKey) {
    throw new Error("INTERNAL_API_KEY environment variable is required in production");
  }
  
  return internalKey || null;
}

export async function POST(request: Request) {
  const abortController = new AbortController();
  const backendTimeoutId = setTimeout(() => abortController.abort(), BACKEND_TIMEOUT);

  try {
    // Get and validate backend URL
    let apiUrl: string;
    try {
      apiUrl = getApiUrl();
    } catch (error) {
      console.error("CSP route configuration error:", error);
      return NextResponse.json(
        { message: "Server configuration error" },
        { status: 500 }
      );
    }

    // Get internal API key (required in production)
    let internalKey: string | null;
    try {
      internalKey = getInternalApiKey();
    } catch (error) {
      console.error("CSP route configuration error:", error);
      return NextResponse.json(
        { message: "Server configuration error" },
        { status: 500 }
      );
    }

    // Enforce 10 KB maximum request size using Content-Length header
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_REPORT_SIZE) {
      return NextResponse.json(
        { message: "Payload too large" },
        { status: 413 }
      );
    }

    // Read request body with strict byte limit and per-read timeout.
    // Every reader.read() is raced against a timer, so a stalled stream
    // rejects with StreamTimeoutError instead of hanging forever. On
    // timeout we cancel the reader (best-effort cleanup) and return 408
    // immediately — partial chunks are discarded and never forwarded.
    const reader = request.body?.getReader();
    if (!reader) {
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    const readWithTimeout = async () => {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new StreamTimeoutError()),
              STREAM_READ_TIMEOUT
            );
          }),
        ]);
      } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
      }
    };

    try {
      while (true) {
        const result = await readWithTimeout();
        if (result.done) break;

        totalBytes += result.value.length;

        if (totalBytes > MAX_REPORT_SIZE) {
          await reader.cancel().catch(() => {});
          return NextResponse.json(
            { message: "Payload too large" },
            { status: 413 }
          );
        }

        chunks.push(result.value);
      }
    } catch (readError) {
      // Release the stream on any failure. The 408 decision is based on
      // the StreamTimeoutError sentinel raised by the race above, not on
      // whether cancel() succeeded.
      await reader.cancel().catch(() => {});

      if (readError instanceof StreamTimeoutError) {
        return NextResponse.json(
          { message: "Request timeout" },
          { status: 408 }
        );
      }

      if (readError instanceof Error && readError.name === 'AbortError') {
        return NextResponse.json(
          { message: "Request timeout" },
          { status: 408 }
        );
      }

      console.error("Error reading request body:", readError);
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    // Only forward if the body was read to completion (done === true).
    // Any timeout or read error returned above, so reaching this point
    // guarantees `chunks` holds the complete, size-checked body.

    // Combine chunks into original bytes (no parsing/modification)
    const bodyBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.length;
    }

    // Get Content-Type from request
    const contentType = request.headers.get("content-type") || "application/csp-report";

    // Prepare headers for forwarding
    const headers: Record<string, string> = {
      "Content-Type": contentType,
    };

    // Forward Vercel's trusted client IP header to Express
    // Vercel provides x-forwarded-for with the original client IP
    // This is safe because it comes from Vercel's infrastructure, not the client
    const vercelForwardedFor = request.headers.get("x-forwarded-for");
    if (vercelForwardedFor) {
      headers["x-forwarded-for"] = vercelForwardedFor;
    }

    // Forward internal API key for authentication
    if (internalKey) {
      headers["x-internal-key"] = internalKey;
    }

    // Forward to Express backend
    const response = await fetch(`${apiUrl}/api/csp-report/report`, {
      method: "POST",
      headers,
      body: bodyBytes,
      signal: abortController.signal,
      redirect: "error", // Prevent automatic redirects
    });

    // Forward the backend response status and body.
    // Null-body statuses (204, 304) forbid a response body — the Response
    // constructor throws if given one, so pass null explicitly.
    const status = response.status;
    const responseData = status === 204 || status === 304 ? null : await response.text();

    return new NextResponse(responseData, {
      status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/json",
      },
    });
  } catch (error) {
    // Handle timeout errors
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { message: "Backend timeout" },
        { status: 504 }
      );
    }
    
    // Handle connection/network errors
    console.error("CSP report forwarding error:", error);
    return NextResponse.json(
      { message: "Backend error" },
      { status: 502 }
    );
  } finally {
    clearTimeout(backendTimeoutId);
  }
}
