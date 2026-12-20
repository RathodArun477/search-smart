const API_BASE =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:8000");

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

export function fetchCategories(signal) {
  return requestJson("/categories", signal);
}

export function fetchProducts({ category = "all", offset = 0, limit = 12 }, signal) {
  const params = new URLSearchParams({
    category,
    offset: String(offset),
    limit: String(limit),
  });
  return requestJson(`/products?${params.toString()}`, signal);
}

export function fetchSuggest(q, mode, limit, category = "all", sort = "alpha", signal) {
  const params = new URLSearchParams({
    q,
    mode,
    limit: String(limit),
    category,
    sort,
  });
  return requestJson(`/suggest?${params.toString()}`, signal);
}

export function fetchCompare(q, limit, category = "all", sort = "alpha", signal) {
  const params = new URLSearchParams({
    q,
    limit: String(limit),
    category,
    sort,
  });
  return requestJson(`/compare?${params.toString()}`, signal);
}

export function fetchBenchmarkScaling(scenario = "alpha", signal) {
  const params = new URLSearchParams({ scenario });
  return requestJson(`/benchmark/scaling?${params.toString()}`, signal);
}

export function fetchBenchmarkLive(scenario = "alpha", signal) {
  const params = new URLSearchParams({ scenario });
  return requestJson(`/benchmark/live?${params.toString()}`, signal);
}

export function fetchBenchmarkSize({ n, prefix, scenario = "alpha" }, signal) {
  const params = new URLSearchParams({
    n: String(n),
    prefix,
    scenario,
  });
  return requestJson(`/benchmark/size?${params.toString()}`, signal);
}

export function trackProductSelect(name) {
  return fetch(`${API_BASE}/products/select`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  }).catch(() => {});
}
