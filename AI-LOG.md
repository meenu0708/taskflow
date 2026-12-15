# TaskFlow AI Development Log

This log records prompts, design decisions, accepted/rejected changes, issues encountered, learning notes, and verification results across each stage of building TaskFlow.

---

## Stage 0 — Planning & Blueprint (2026-12-15)

- **User Prompt Summary:** Requested a senior frontend engineer / coding mentor workflow to plan **TaskFlow – Smart Task Management Dashboard** inside `AI-FDE-Assignments/taskflow/` (without touching `student-portal/`) using only HTML5, CSS3, vanilla JS, and `localStorage`. Asked first for folder structure, client requirement summary, wireframe, data model, and implementation checklist before creating files.
- **Decisions & Design:**
  - Single source of truth: an in-memory array of task objects persisted to `localStorage` under a dedicated key, kept separate from UI filter/edit state so summary card counts always reflect all tasks.
  - Task schema includes `id`, `title`, `description`, `category`, `priority`, `dueDate` (`YYYY-MM-DD` local date string), `status` (default `Pending`), `createdAt`, and `updatedAt`.
  - Safe DOM rendering planned using `textContent` instead of `innerHTML` for all user-entered text.
- **Outcome:** User approved the blueprint and authorized Stage 1.

---

## Stage 1 — Project Setup & Semantic HTML (2026-12-15)

- **User Prompt Summary:** Approved Stage 1. Requested creating the `taskflow/` structure, initializing Git inside `taskflow/`, implementing complete semantic HTML in `index.html`, linking `css/style.css` and `js/app.js`, initializing `README.md` and `AI-LOG.md`, and opening the app in the browser for verification (without full CSS or JS yet).
- **Files Created:**
  - `index.html` — Semantic landmarks (`header`, `main`, `section`, `footer`), 4 summary cards, accessible task form with inline error containers and `aria-describedby` links, search/filter/sort/reset controls, task list container, empty state, and `aria-live="polite"` feedback region.
  - `css/style.css` — Placeholder comment only (Stage 2 pending).
  - `js/app.js` — `"use strict"` placeholder comment only (Stage 3+ pending).
  - `assets/.gitkeep` — Preserves `assets/` folder in Git.
  - `README.md` and `AI-LOG.md` — Initialized documentation.
- **Key Technical Choices:**
  - Added `novalidate` on `<form id="task-form">` while preserving `required`, `minlength`, and `maxlength` attributes so Stage 3 JavaScript can display consistent inline validation messages rather than browser-default tooltips.
  - Included a hidden `Cancel Edit` button (`hidden`) and an `aria-live="polite"` feedback region so accessibility hooks are ready before JavaScript is added.
- **Verification:**
  - Attempted opening via `file://` in the built-in browser; blocked by `ERR_DISALLOWED_URL` (`file:` scheme disallowed).
  - Served `taskflow/` locally via `python -m http.server 4173 --bind 127.0.0.1 --directory taskflow` and verified `http://127.0.0.1:4173/index.html` in the browser.
  - Confirmed header branding, all 4 summary cards initialized to `0`, all form fields (`Status` defaulting to `Pending`, `Priority` defaulting to `Medium`), search/filter/sort/reset controls, and empty state rendered cleanly.
  - Confirmed `index.html`, `css/style.css`, and `js/app.js` all loaded with HTTP `200 OK` and zero console errors.

---

## Stage 2 — Responsive CSS (2026-12-15)

- **User Prompt Summary:** Approved Stage 2. Requested styling `css/style.css` using CSS Grid, Flexbox, CSS variables, and media queries (navy blue `#142D4C`, white cards, light grey background, status/priority/overdue styles, visible keyboard focus, WCAG contrast, non-color indicators) without altering JS or making unnecessary HTML edits, and verifying at `360px`, `768px`, and `1280px`.
- **Changes Made:**
  - `css/style.css` — Implemented CSS variables (`:root`), accessible `:focus-visible` outlines and `.skip-link`, navy `#142D4C` header, light grey `#f1f5f9` background, white cards with subtle borders/shadows, mobile-first single-column base layout (`360px`), tablet media query (`>= 640px`, verified at `768px`) with 2x2 summary grid and 2-column form/controls, and desktop media query (`>= 1024px`, verified at `1280px`) with 4-column summary row and 2-column workspace (`380px` form + fluid task panel).
  - Pre-styled Stage 3/4 components (`.task-card`, `.badge--status-*` with `○`/`◐`/`✓` symbols, `.badge--priority-*` with `▲`/`■`/`▼` symbols, `.badge--overdue` with `!` + `OVERDUE` text, `.is-invalid`, `.feedback-region.is-success/.is-error/.is-info`).
  - Preserved `index.html` untouched (no HTML changes needed because Stage 1 already provided all IDs, labels, ARIA attributes, and layout classes).
- **Verification (Actual Browser Results at `http://127.0.0.1:4173/index.html`):**
  - `index.html`, `css/style.css`, and `js/app.js` returned HTTP `200 OK` with zero console errors.
  - Geometry bounding-box checks confirmed zero horizontal overflow at all three viewports (`1264.8px <= 1280px`, `752.8px <= 768px`, `344.8px <= 360px`).
  - Verified responsive grid column counts: 4-col summary + 2-col workspace at `1280px`; 2x2 summary + stacked workspace + 2-col form/controls at `768px`; single-column stack across all sections at `360px`.
  - Verified `#cancel-edit-btn` and empty `#feedback-region` remain hidden and Tab navigation shows a clear keyboard focus ring on `#task-title`.
  - Note: Dynamic `.task-card` badges and `.feedback-region` states are CSS-ready but not yet rendered in the DOM until Stage 3/4 JavaScript runs.

---

## Stage 3 — JavaScript CRUD & Validation (2026-12-15)

- **User Prompt Summary:** Approved Stage 3. Requested implementing single-array data management, unique ID generation, Add/Edit/Cancel Edit/Delete (with confirmation), inline validation, safe DOM rendering (`createElement` + `textContent`), and empty-state toggling in `js/app.js` (without `localStorage`, search/filters/sorting, or summary statistics yet).
- **Implementation Decisions:**
  - Single source of truth: `let tasks = []` holds `{ id, title, description, category, priority, dueDate, status }`; `editingTaskId` tracks edit mode separately.
  - Unique IDs: `generateTaskId()` uses `crypto.randomUUID()` with a timestamp + random fallback.
  - Validation: `validateTaskInputs()` trims `title` and `description`, enforces `title` 3–80 chars, `description` <= 300 chars, valid `YYYY-MM-DD` calendar date via `isValidDateString()` (allowing past dates), and allow-list checks for `category`, `priority`, and `status`.
  - Safe DOM rendering: `createTaskCardElement()` constructs cards using `document.createElement` and `textContent` (zero `innerHTML` usage).
  - Edge cases handled: deleting the currently edited task also resets edit mode (`resetTaskForm()`), and event delegation on `#task-list` routes Edit/Delete clicks cleanly.
- **Bugs / Issues Encountered:** None during Stage 3 browser testing.
- **Verification (Actual Browser Results at `http://127.0.0.1:4173/index.html`):**
  - `js/app.js` loaded (`200 OK`) with zero console errors.
  - **Validation:** Empty submit triggered `#title-error`, `#due-date-error`, and error banner with `0` tasks added; short trimmed title `"  ab  "` triggered length error and `0` tasks added.
  - **Add + XSS Safety + Past Date:** Adding `"  Daily <img src=x> Audit  "` with `"Check <b>invoices</b>"` and past date `"2025-01-15"` rendered literal text (`0` injected DOM tags), reset the form, hid `#empty-state`, and showed `"Task added successfully."`.
  - **Edit + ID Preservation:** Editing the task preserved `data-task-id="79db3140-e311-4d58-a76a-f2137e308f8a"`, updated title/status with no duplicate created, and restored Add mode.
  - **Cancel Edit:** Typing `"SHOULD NOT SAVE"` in edit mode and clicking `Cancel Edit` left `"Study JS Modules"` unchanged and reset the form.
  - **Delete:** Dismissing `confirm()` preserved both tasks; accepting `confirm()` removed each task cleanly and restored `#empty-state` when `0` tasks remained.
