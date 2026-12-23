# Media HQ blog

Each post is one Markdown file here, named `YYYY-MM-DD-some-title.md`: the date shown on the post, then its web
address (lowercase letters, numbers and dashes). `2027-01-05-becker-bowl-recap.md` becomes
`blog.html?post=becker-bowl-recap`. Posts are listed newest first; the list shows the first paragraph as a summary.

To post from GitHub: open this folder > **Add file** > **Create new file**, name it, write the post, and commit it to
a new branch. Open the pull request, wait for the check, and merge; the site updates in a minute or two. (Committing
straight to `main` works too, but a mistake then breaks the deploy until it's fixed, while on a branch the check
catches it first.)

Every post starts with a header:

```
---
title: Becker Bowl Recap
author: Beatermetrics
---

The first paragraph is the summary on the blog page...
```

`title:` is required, `author:` is optional. Then the post, in the Markdown described in `content/README.md`:
paragraphs, `**bold**`, `*italic*`, `[links](standings.html)`, `## headings`, lists, `> quotes`, tables, `---` for a
line across, and images.

**Images:** upload the picture to `site/assets/blog/` (Add file > Upload files) and write
`![what it shows](assets/blog/picture.jpg)`. A picture on another site works too: `![caption](https://...)`. The check
fails if a post names a picture that isn't in `site/assets/blog/`.

**Tables:**

```
| Team | W | L |
|---|---|---|
| Ninja Hippos | 10 | 4 |
```

To change or delete a post, edit or delete its file. Changing the file name changes the post's address.
