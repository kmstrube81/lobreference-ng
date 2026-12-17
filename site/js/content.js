// Interim written pages (Phase 6, Kasey 2026-12-16): Home and the League Constitution, from content/<page>.md via
// build/content.py (pages/<page>.json: {title, html}). The HTML is built from escaped Markdown at build time, so it is
// safe to insert. Which page: <main data-page="...">. PLAN row 8 replaces these with a Markdown site generator.

import { page } from "./data.js";
import { chrome, status } from "./common.js";

async function main() {
  chrome();
  const name = document.querySelector("main").dataset.page;
  try {
    const p = await page(name);
    document.getElementById("headline").textContent = p.title;
    document.getElementById("view").innerHTML = p.html;
    status("done");
  } catch (e) {
    status("error", `Couldn't load this page (${e.message}).`);
  }
}

main();
