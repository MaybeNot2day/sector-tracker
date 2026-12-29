export async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const resp = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${url}`);
  }
  return (await resp.json()) as T;
}

export async function postJson<T>(
  url: string,
  body: unknown,
  editToken?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (editToken) headers["X-Edit-Token"] = editToken;
  const resp = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return (await resp.json()) as T;
}

export async function deleteJson<T>(url: string, editToken?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (editToken) headers["X-Edit-Token"] = editToken;
  const resp = await fetch(url, { method: "DELETE", headers });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return (await resp.json()) as T;
}

export function openQuotesSocket(handlers: {
  onOpen: () => void;
  onMessage: (msg: { type: string; data: unknown }) => void;
  onClose: () => void;
}): () => void {
  let closed = false;
  let socket: WebSocket | null = null;
  let timer: number | null = null;
  let attempt = 0;

  const connect = () => {
    if (closed) return;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${window.location.host}/ws/quotes`;
    socket = new WebSocket(url);

    socket.onopen = () => {
      attempt = 0;
      handlers.onOpen();
    };
    socket.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as { type: string; data: unknown };
        handlers.onMessage(parsed);
      } catch {
        // Ignore malformed frame.
      }
    };
    socket.onclose = () => {
      if (closed) return;
      handlers.onClose();
      const delay = Math.min(15000, 1000 * Math.pow(1.6, attempt++));
      timer = window.setTimeout(connect, delay);
    };
    socket.onerror = () => {
      socket?.close();
    };
  };

  connect();

  return () => {
    closed = true;
    if (timer !== null) window.clearTimeout(timer);
    socket?.close();
  };
}
