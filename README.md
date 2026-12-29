# FileSure — Company Story

Turns raw Indian MCA company filings JSON into a clear, mobile-first **one-minute company story**, revenue & profit trends, and a transparent audit of hidden data issues.

- **Live site (GitHub Pages):** https://aryansing0001.github.io/Filesure/
- **Repository:** https://github.com/AryanSing0001/Filesure

## Key Features
- **Dynamic JSON Analysis** (`src/lib/filingsEngine.js`): Never hardcoded — loads `./data/filings.json`, supports uploading or pasting any compatible JSON file, and includes one-click edge-case presets (**Empty**, **Broken JSON**, **Long 252-row dataset**).
- **Hidden Data Issues Detected & Explained:**
  1. **Suspected unit mislabel (FY 2023-24, `S1239`)**: Tagged `lakhs` (`8.91` / `0.77`) vs neighbours (`638 L` and `1,124.6 L`). Keeps reported figures by default (`"As filed"`) and offers a toggle to compare the hypothetical `crores` view (`891 L` / `77 L`, 8.64% margin).
  2. **Loan chronology contradiction (`S1190` vs `S1102`)**: Loan marked repaid before registration, flagging the filing-ID sequence clue without rewriting either date.
  3. **Duplicate filing (`S1081`)** + **Mixed date format (`29/10/2019` vs `2019-10-29`)**.
  4. **Revised accounts (`S1171` superseding `S1166`, FY 2021-22)**: Picks revised, excludes original from totals, shows exact delta.
  5. **Missing FY (`2020-21`)**: Explicit chart gap (`connectNulls={false}`).
  6. **Mixed units (`rupees`, `lakhs`, `crores`)**: Normalized to `₹ lakhs` while preserving raw figures.
  7. **Out-of-order filings array**, **missing Annual Returns (6 of 9 FYs)**, **delayed FY 2019-20 filing**, and **loss-making years (`2016-17`, `2019-20`)**.
- **Edge-Case & Safety Hardening:** Handles empty input, invalid JSON, wrong schema, malformed rows, non-primitive raw JSON values (`safeText()` + React `ErrorBoundary`), FY span DoS cap (`MAX_FY_SPAN = 100`), pre-read `5 MB` file-size guard, precomputed search text, and paginated long datasets.
- **Laptop + Phone UX:** Desktop sidebar + sticky mobile bottom navigation (`<= 900px`), responsive tables, crisp tabular numbers, color-coded profit (green) vs loss (red) bars.

## Architecture & Diagnosis
- **Interactive Architecture Diagram (click any block/arrow for WHY / RESULT + source lines):** [`docs/filesure-architecture.html`](docs/filesure-architecture.html)
- **Architecture Diagnosis Workbench (component findings, radial map, 3D dependency view):** [`docs/analysis/analysis/repo.analysis.html`](docs/analysis/analysis/repo.analysis.html)
- **Editable diagram spec:** [`.archify/architecture-filesure-story/candidate.json`](.archify/architecture-filesure-story/candidate.json)
- *Static analysis summary:* **0 errors, 0 import cycles, 0 parse errors**; 2 maintenance warnings (`analyzeFilingsData` and `App` are large single functions kept together intentionally for the 3-hour prototype, easy to split later).

## Run Locally
```bash
npm install
npm run dev      # Start dev server
npm test         # Run unit tests (15 tests, built-in node:test, zero extra deps)
npm run lint     # ESLint
npm run build    # Production build in dist/ (base: './')
```

## Deploy (GitHub Pages / Vercel / Netlify)
- **GitHub Pages (configured via `.github/workflows/deploy.yml`):** In GitHub repo go to **Settings → Pages → Source: GitHub Actions**. Every push to `main` runs `npm test`, builds `dist/`, and publishes to `https://aryansing0001.github.io/Filesure/`.
- **Vercel / Netlify:** Also works out of the box (`base: './'` in `vite.config.js`, build command `npm run build`, output directory `dist`).

## Submission Notes
- Place unedited Markdown exports of all AI chats in `ai-chats/` before submitting.
- Original problem statement saved in `PROBLEM_STATEMENT.md`.
