// Media HQ blog (PLAN row 8, Kasey 2026-12-23): posts are content/blog/YYYY-MM-DD-<slug>.md, built by build/content.py
// into blog.json (the list) and blog/<slug>.json (one post; its HTML is built from escaped Markdown, so it is safe to
// insert). blog.html lists the posts, newest first; blog.html?post=<slug> shows one.

import { blog, post } from "./data.js";
import { chrome, esc, param, status } from "./common.js";

const when = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
const byline = (p) => [when(p.date), p.author ? `by ${esc(p.author)}` : ""].filter(Boolean).join(" · ");

async function showList(view) {
  const { posts } = await blog();
  view.innerHTML = posts.length
    ? `<ul class="post-list">${posts
        .map(
          (p) => `<li><h2><a href="blog.html?post=${encodeURIComponent(p.slug)}">${esc(p.title)}</a></h2>
            <div class="post-meta">${byline(p)}</div><p>${esc(p.summary)}</p></li>`,
        )
        .join("")}</ul>`
    : '<p class="note">No posts yet.</p>';
}

async function showPost(view, slug) {
  const { posts } = await blog();
  if (!posts.some((p) => p.slug === slug)) {
    view.innerHTML = '<p class="note">That post isn’t here. <a href="blog.html">All posts</a></p>';
    return;
  }
  const p = await post(slug);
  document.title = `${p.title} · League of Brothers`;
  document.getElementById("headline").textContent = p.title;
  view.innerHTML = `<div class="post-meta">${byline(p)}</div><article class="prose">${p.html}</article>
    <p class="prose"><a href="blog.html">← All posts</a></p>`;
}

async function main() {
  chrome();
  const view = document.getElementById("view");
  try {
    const slug = param("post");
    await (slug ? showPost(view, slug) : showList(view));
    status("done");
  } catch (e) {
    status("error", `Couldn't load the blog (${e.message}).`);
  }
}

main();
