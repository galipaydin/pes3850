const PYTHON_BACKEND_URL = process.env.PYTHON_BACKEND_URL || "http://127.0.0.1:8000";

export async function callPythonBackend<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${PYTHON_BACKEND_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const detail = errBody.detail || errBody.error || `HTTP ${res.status}`;
      throw new Error(`Python Engine Error: ${detail}`);
    }

    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.message.includes("fetch failed")) {
      throw new Error("Unable to connect to the FastAPI Python Analytics Engine (127.0.0.1:8000). Please ensure the backend service is running.");
    }
    throw error;
  }
}

export async function checkPythonHealth(): Promise<{ status: string; service: string }> {
  return callPythonBackend<{ status: string; service: string }>("/health");
}

