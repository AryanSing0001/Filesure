# FileSure Company Story — Project Instructions

## Purpose
Turn raw Indian MCA filings JSON into a clear, mobile-first company story, revenue/profit trends, and transparent data-quality audit.

## Key Commands
- `npm run dev` — start Vite dev server
- `npm test` — run `node --test src/lib/filingsEngine.test.js`
- `npm run lint` — ESLint check
- `npm run build` — production build (`dist/` with `base: './'`)

## Architecture Rules
- Keep all parsing, normalization, deduplication, revision resolution, and anomaly detection inside pure `src/lib/filingsEngine.js`.
- Never silently rewrite contradictory source values (e.g., FY 2023-24 suspected `lakhs` vs `crores`, or `S1190` loan repayment date contradiction). Always show reported figures by default and explain how each issue was handled.
- Handle **empty**, **invalid JSON**, **wrong schema**, **malformed rows**, and **very long** datasets/names safely without crashing.
- Follow `/ponytail` principles: zero unnecessary dependencies, built-in `node:test`, plain React state, responsive CSS tested at both desktop (1280px+) and phone (390px).

## Submission Reminders
- Keep unedited Markdown exports of all AI chats in `ai-chats/`.
- Deploy `dist/` publicly with no login gate.
