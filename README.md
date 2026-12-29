# FileSure — Company Story

Turns raw Indian MCA company filings JSON into a clear, mobile-first **one-minute company story**, revenue & profit trends, and a transparent audit of hidden data issues.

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
- **Edge-Case Resilience:** Handles empty input, invalid JSON, wrong schema, malformed rows, very long company names/notes, and large filing lists (paginated ledger).
- **Laptop + Phone UX:** Desktop sidebar + sticky mobile bottom navigation (`<= 900px`), responsive tables, crisp tabular numbers, color-coded profit (green) vs loss (red) bars.

## Run Locally
```bash
npm install
npm run dev      # Start dev server
npm test         # Run unit tests (built-in node:test, zero extra deps)
npm run lint     # ESLint
npm run build    # Production build in dist/ (base: './')
```

## Deploy
Configured with `base: './'` in `vite.config.js` so `dist/` deploys cleanly on **Vercel**, **Netlify**, or **GitHub Pages** without path issues.

## Submission Notes
- Place unedited Markdown exports of all AI chats in `ai-chats/` before submitting.
- Original problem statement saved in `PROBLEM_STATEMENT.md`.
