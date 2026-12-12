const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function requestJson(path, signal) {
  const res = await fetch(`${API_BASE}${path}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export function fetchStats(signal) {
  return requestJson("/stats", signal);
}

export function fetchSuggest(q, mode, limit, signal) {
  const params = new URLSearchParams({ q, mode, limit: String(limit) });
  return requestJson(`/suggest?${params.toString()}`, signal);
}

export function fetchCompare(q, limit, signal) {
  const params = new URLSearchParams({ q, limit: String(limit) });
  return requestJson(`/compare?${params.toString()}`, signal);
}

export function fetchBenchmarkScaling(signal) {
  return requestJson("/benchmark/scaling", signal);
}

export function fetchBenchmarkLive(signal) {
  return requestJson("/benchmark/live", signal);
}
