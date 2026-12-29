# FileSure Take-Home Project — "A company's story"

> Saved verbatim with full context and links so nothing is missed during review, build, deployment, and submission.

## Key Links & Deadline
- **Project page:** https://careers.filesure.in/project
- **Submit tab:** https://careers.filesure.in/project/send
- **Official dataset (JSON):** https://careers.filesure.in/public/data/filings.json
- **Company website:** https://filesure.in
- **Prior ChatGPT session:** https://chatgpt.com/share/6b3429da-71b0-83e8-82a4-1fb97333896b
- **Local project folder:** `C:\Users\aryan\filesure-company-story`
- **Local dev URL:** `http://localhost:5173/`
- **Deadline:** **Friday, 1 January at 11:59 pm India time (IST)**
- **Expected effort:** One task, about 3 hours.

---

## Original Problem Statement (Complete)

Thank you for applying to FileSure. This is your take-home project: one task, about 3 hours.

FileSure (`filesure.in`) holds the official records of every Indian company and LLP: master data, directors, financials, filings and the original MCA documents. A small team builds it with the best AI tools available.

**Use AI. We expect it.** Claude, ChatGPT, Cursor, Copilot, anything you like. We are not testing whether you can work without AI. We are testing how well you work with it: how you prompt it, how you check it, and what you make with it.

There is one task. It takes about 3 hours. Send everything from the [Send your work](https://careers.filesure.in/project/send) tab by **Friday, 1 January at 11:59 pm India time**.

### The task: tell a company’s story
Companies file forms every year, and the raw list is hard to read. Build a page that turns one made-up company’s filings into a story a business owner understands in a minute. It should:
- Show what happened to the company, year by year
- Show how revenue and profit changed
- Find the problems hidden in the data, and tell the reader how you handled them
- Make it work as well on a phone as on a laptop
- [Download the filings (JSON)](https://careers.filesure.in/public/data/filings.json)

Then put the page online on any free host (GitHub Pages, Vercel, Netlify, …).

### How we assess the project
- **AI steering:** 35 points
- **System architecture:** 20 points
- **Functionality:** 20 points
- **Presentation:** 15 points
- **Design:** 10 points
- **Total:** 100 points

We use automated checks and AI to assess submissions and rank qualified projects for interview slots. Design it as if it were going live on `filesure.in` tomorrow, for CAs, lawyers and business owners. We will judge:
- How clear and pleasant it is to use, the first time, with no instructions
- Layout, typography, spacing and colour
- How it looks and works on a phone as well as on a laptop
- What it shows when the input is **empty, wrong, or very long**

### What to send
1. **Live link to the page.** It must open for anyone, without signing in.
2. **Code repository.** A public GitHub link, with all your code pushed.
3. **Your full AI chats.** Every conversation you had with AI for this task, unedited. We read them to see how you prompt.
   - For Claude.ai or ChatGPT: share links to the chats, AND also save each chat as a Markdown file (`.md`) in a folder named `ai-chats` in your repository. Use a chat-export browser extension: it saves the whole chat as Markdown in one click. We need Markdown, not PDF or screenshots. Open the file and check it shows your own messages in full. Don’t ask the AI to write out the chat for you: that is a rewrite, not the chat. We can’t always open share links, and a chat we can’t read counts as not sent.
   - For Claude Code, Cursor or another editor: export the chat history into that same folder.
4. **A video where you show us your project**, as you would in a live interview. About 5 minutes, 10 at most.

> **Without the AI chats and the video, the project is not reviewed.**

### The video: show us your project, as you would in a live interview
Imagine we are sitting across from you and we say, “Show us what you built.” Share your screen, turn your camera on, and talk us through it. About 5 minutes is enough, 10 at most.

We’d like to hear the story of your project:
- **What you built.** Open the page and use it, the way a customer would.
- **How the parts connect.** Trace one example from input to result. What could go wrong and how would you check it? You can use AI throughout. You don’t need to write or explain individual lines of code.
- **The decisions you made.** What you chose, and why? What did you decide against?
- **How you steered the AI.** What did you ask for, and where did you have to change its direction?
- **What the AI got wrong.** Show us a real example.
- **How you fixed it.** How did you notice, and what did you do?

Talk to us, don’t read to us. In an interview you wouldn’t read your answers from a page, so please don’t do it here, and don’t ask AI to write a script. A few points on paper are fine. So are pauses, small mistakes and simple English. You built this, so nobody can explain it better than you.

> If you read from a script, we can’t take your project forward, because we can’t tell what you understand.

### The next round: live, with your AI tools
If we shortlist you, we meet for 30 minutes on a video call. You share your screen, and we ask you to change something in your own page, live, using whatever AI tools you like, while you talk us through it.

### What we look at
- **Does it work?** We know every problem we put in the data. We’ll check which ones you found.
- **Is it well designed?** Would a first-time visitor understand it and enjoy it?
- **How do you prompt?** Clear asks, good context, steering the AI when it goes wrong, not just accepting its first answer.
- **Do you understand what you built?** Can you explain it simply?

---

## Complete Data Audit of `filings.json` (19 raw records)

Company: **Tarangini Packaging Private Limited** (`"This company and every figure are made up."`)

| # | Hidden Issue | Evidence in `filings.json` | Recommended Handling |
| - | --- | --- | --- |
| 1 | **Mixed monetary units** | `S1014` (`2016-17`): `unit: "rupees"` (`1840000`, `-310000` → ₹18.4 L, -₹3.1 L); `S1204` (`2022-23`): `unit: "crores"` (`6.38`, `0.54` → ₹638 L, ₹54 L); all other accounts: `"lakhs"`. | Normalize all accounts to **₹ lakhs** for comparison, preserve original raw values + unit for auditability, and surface an explicit data-handling note. |
| 2 | **Duplicate filing ID (`S1081`)** | `S1081` appears twice for FY `2018-19` with identical figures (`214.7`, `18.2`). | Deduplicate by `(id, form, financial_year, figures)` — count once, keep both raw entries visible in audit detail / note. |
| 3 | **Mixed date format** | Duplicate `S1081` uses `29/10/2019` (`DD/MM/YYYY`) while every other filing uses `YYYY-MM-DD` (`2019-10-29`). | Parse both ISO and `DD/MM/YYYY` strictly; validate calendar date; display normalized format alongside raw string in anomaly note. |
| 4 | **Revised financial accounts (FY 2021-22)** | `S1166` (`2022-10-27`): ₹402.9 L rev / ₹31.5 L profit (Original). `S1171` (`2022-12-15`, `note: "Revised"`): ₹412.9 L rev / ₹29.8 L profit. | Use `S1171` (Revised, +₹10 L rev / -₹1.7 L profit) in charts & KPIs; never double-count; show original vs revised diff clearly. |
| 5 | **Suspected unit mislabel (FY 2023-24)** | `S1239` (`2023-24`): `unit: "lakhs"`, ₹8.91 L rev / ₹0.77 L profit — vs FY `2022-23` ₹638 L / ₹54 L (8.46% margin) and FY `2024-25` ₹1,124.6 L / ₹102.3 L (9.10% margin). If mislabelled `lakhs` instead of `crores`, `×100` gives **₹891 L rev / ₹77 L profit (8.64% margin)** — fitting the growth curve almost exactly. | **Do NOT silently mutate!** Keep reported ₹8.91 L as primary default, flag as **HIGH** suspected unit error with margin evidence, and give the reader an interactive toggle ("As filed" vs "If FY 2023-24 were crores"). |
| 6 | **Loan repaid before registered + ID order clue** | `S1102` Loan registered `2020-01-20` (₹1.2 Cr, Sample Bank); `S1190` Loan repaid `2019-06-30` (₹1.2 Cr, Sample Bank) — 6.5 months *earlier*, yet `S1190` sits between `S1171` (Dec 2022) and `S1204` (Oct 2023), suggesting a likely wrong year/date on `S1190`. | Flag as **HIGH** chronology contradiction + mention the filing-ID sequence clue; never silently rewrite the date. |
| 7 | **Out-of-order filings array** | `S1129` (`2021-01-12`) appears before `S1130` & `S1131` (`2020-12-02`); `S1190` (`2019-06-30`) appears after Dec 2022. | Sort timeline chronologically by parsed date (with filing ID tie-breaker), keeping note of raw ordering issues. |
| 8 | **Missing financial year (FY 2020-21)** | Zero `Accounts` or `Annual return` filings for FY `2020-21` (gap between `2019-20` and `2021-22`). | Keep an explicit gap in charts (`connectNulls={false}`), label clearly as "No filing supplied", and flag as **MEDIUM**. |
| 9 | **Missing Annual Returns (6 of 9 FYs)** | Annual returns only exist for `2016-17` (2), `2017-18` (2), and `2022-23` (5). Missing for `2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, `2024-25`. | Mark shareholder count (`5`) as **"Last reported in FY 2022-23"** (stale) and flag the missing returns. |
| 10 | **Delayed FY 2019-20 accounts filing** | `S1129` filed `2021-01-12` vs usual late-October cadence (~2.5 months later; note: FY 2019-20 coincided with COVID filing extensions). | Flag as **INFO** timing anomaly with balanced context. |
| 11 | **Loss-making years & equity raise context** | Losses in `2016-17` (-₹3.1 L) and `2019-20` (-₹22.6 L); `S1077` share allotment raised ₹45 L for 15,000 shares (₹300/share implied) in Feb 2019, and `S1130`/`S1131` director handoff (Arvind Rao → Farah Khan) on `2020-12-02`. | Narrate plainly in the year-by-year story for business owners/CAs. |

---

## Pre-Submission Checklist
- [x] All hidden data issues detected dynamically from `filings.json` (not hardcoded) and explained with *how we handled each*
- [x] Year-by-year company story + interactive Revenue & Profit charts (with clear handling of loss years, missing year, and suspected unit toggle)
- [x] Input states handled gracefully: **empty**, **invalid/malformed JSON**, **missing fields**, **very long datasets / long company names & notes**, plus FY span cap, `safeText()`, `ErrorBoundary`, and pre-read `5 MB` file guard
- [x] Works seamlessly on **phone** (390px) and **laptop** (1280px+) with real mobile navigation
- [x] Unit tests (`15/15` passing) + build + lint passing
- [x] Public GitHub repo pushed (`https://github.com/AryanSing0001/Filesure`)
- [ ] Switch GitHub Pages **Source** to **GitHub Actions** and confirm `https://aryansing0001.github.io/Filesure/` loads live in an incognito window
- [ ] `ai-chats/` folder with **unedited Markdown exports** of every AI chat (including ChatGPT share link exported via browser extension + this Antigravity session)
- [ ] 5–10 min unscripted screen+camera video covering what you built, data flow, decisions, AI steering, what AI got wrong, and how you fixed it
