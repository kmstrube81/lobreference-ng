// Phase 4a: the one data module every page uses (replaces the googleJsonToObj variants, audit §7 bug 9).
// Every file is pre-built JSON under data/ (shapes: docs/schema.md "Site JSON"), fetched at most once per page load.

const cache = new Map();

/** Fetch `data/<path>` once and reuse the same promise for later calls. Rejects on HTTP errors. */
export function load(path) {
  if (!cache.has(path)) {
    const p = fetch(`data/${path}`).then((r) => {
      if (!r.ok) throw new Error(`data/${path}: HTTP ${r.status}`);
      return r.json();
    });
    p.catch(() => cache.delete(path)); // let a retry fetch again
    cache.set(path, p);
  }
  return cache.get(path);
}

export const index = () => load("index.json");
export const season = (year) => load(`seasons/${year}.json`);
export const playoffs = (year) => load(`playoffs/${year}.json`);
export const boxscores = (year, week) => load(`boxscores/${year}-${String(week).padStart(2, "0")}.json`);
export const player = (id) => load(`players/${id}.json`);
export const team = (code) => load(`teams/${code}.json`);
export const page = (name) => load(`pages/${name}.json`); // content/<name>.md (Home, Constitution)
export const gridiron = () => load("gridiron.json");
export const blog = () => load("blog.json"); // content/blog/*.md, newest first
export const post = (slug) => load(`blog/${slug}.json`);

/** franchise_id -> franchises row (+ logo) from index.json. */
export async function franchises() {
  const idx = await index();
  return Object.fromEntries(idx.franchises.map((f) => [f.franchise_id, f]));
}
