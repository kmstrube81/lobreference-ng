// The Gridiron Report Archives (Media HQ; port of the old Google Sites archive page, Phase 6 interim, Kasey
// 2026-12-16). The issue list is content/gridiron-report.csv -> gridiron.json (build/content.py); each issue is a
// Google Doc shown from Drive, as before (the docs stay shared "anyone with the link").
//
// Kept from the old page: a season selector and an issue selector ("Issue #n (Week k) - headline"), offseason issues
// first (newest first), then preseason, then the weeks; the chosen doc shown in a frame.
// Changed: the season and issue live in the query string (?year=2024&issue=214), so an issue can be linked; an
// "Open in Google Docs" link for phones, where the frame is small; newest season first.

import { gridiron } from "./data.js";
import { chrome, esc, param, setParams, status } from "./common.js";

const docUrl = (id) => `https://docs.google.com/document/d/${encodeURIComponent(id)}`;

function show(issue) {
  const view = document.getElementById("view");
  if (!issue) {
    view.innerHTML = '<p class="note">No issues for this season.</p>';
    return;
  }
  view.innerHTML = `<p class="gr-meta">Issue #${issue.issue} · ${esc(issue.label)} · <a href="${docUrl(issue.doc_id)}/view" target="_blank" rel="noopener">Open in Google Docs</a></p>
    <iframe class="gr-doc" title="${esc(issue.headline)}" src="${docUrl(issue.doc_id)}/preview" loading="lazy"></iframe>`;
}

async function main() {
  chrome();
  let issues;
  try {
    ({ issues } = await gridiron());
  } catch (e) {
    status("error", `Couldn't load the archive (${e.message}).`);
    return;
  }
  status("done");
  const seasons = [...new Set(issues.map((i) => i.season))];
  const yearSel = document.getElementById("year");
  const issueSel = document.getElementById("issue");
  yearSel.innerHTML = seasons.map((y) => `<option value="${y}">${y}</option>`).join("");

  const render = (replace) => {
    const wanted = issues.find((i) => String(i.issue) === param("issue"));
    const year = wanted ? wanted.season : seasons.includes(Number(param("year"))) ? Number(param("year")) : seasons[0];
    const list = issues.filter((i) => i.season === year);
    const issue = wanted && wanted.season === year ? wanted : list[0];
    yearSel.value = String(year);
    issueSel.innerHTML = list
      .map((i) => `<option value="${i.issue}">Issue #${i.issue} (${esc(i.label)}) - ${esc(i.headline)}</option>`)
      .join("");
    if (issue) issueSel.value = String(issue.issue);
    if (replace) setParams({ year, issue: issue ? issue.issue : null }, true);
    show(issue);
  };
  yearSel.addEventListener("change", () => {
    setParams({ year: yearSel.value, issue: null });
    render(true);
  });
  issueSel.addEventListener("change", () => {
    setParams({ issue: issueSel.value });
    render(false);
  });
  window.addEventListener("popstate", () => render(false));
  render(true);
}

main();
