---
name: web-design-guidelines
description: Review UI code for Web Interface Guidelines compliance (accessibility, focus, animation, typography, layout, dark mode). Use when asked to "review my UI", "check accessibility", "audit design", "review UX", or "check my site against best practices".
metadata:
  author: vercel (vercel-labs/agent-skills), local copy for the BEAT project
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Web Interface Guidelines

Review files for compliance with the Web Interface Guidelines.

Source: https://github.com/vercel-labs/agent-skills (skills/web-design-guidelines). The rules were downloaded on
2026-11-14 from vercel-labs/web-interface-guidelines (command.md) and are kept in `rules.md` next to this file, so the
review does not depend on a network fetch. Refresh `rules.md` by hand if you want a newer version.

## How it works

1. Read `rules.md` in this folder.
2. Read the specified files (default for this project: `web/index.html`, `web/face.html`, `web/style.css`, `web/js/*.js`).
3. Check them against all rules in `rules.md`.
4. Output findings in the terse `file:line` format described there.

## Project notes (BEAT)

- The course guidelines in `docs/course_guidelines.md` take precedence for every visualization choice; these rules are
  about the web interface around the charts.
- Rules written for React/Next.js (hydration, `useState`, `nuqs`) do not apply: the site is plain HTML + D3.
- The site uses sentence case for headings and buttons on purpose; do not flag the Title Case rule.
