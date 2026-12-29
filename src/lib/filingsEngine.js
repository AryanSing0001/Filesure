export const MAX_INPUT_BYTES = 5 * 1024 * 1024
export const MAX_LIST_PREVIEW_DEFAULT = 25
export const LARGE_DATASET_THRESHOLD = 200
export const MAX_FY_SPAN = 100

/**
 * Converts primitive values to safe display text; ignores objects/arrays so React never crashes.
 */
export function safeText(value) {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'boolean') return String(value)
  return ''
}

const UNIT_FACTORS_TO_LAKHS = {
  rupee: 1 / 100000,
  rupees: 1 / 100000,
  inr: 1 / 100000,
  lakh: 1,
  lakhs: 1,
  lac: 1,
  lacs: 1,
  crore: 100,
  crores: 100,
  cr: 100,
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function round2(num) {
  return Math.round(num * 100) / 100
}

function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false
  if (year < 1800 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return false
  const dt = new Date(Date.UTC(year, month - 1, day))
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day
}

/**
 * Strictly parses YYYY-MM-DD and DD/MM/YYYY without silent Date rollover.
 */
export function parseFilingDate(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, raw: String(raw ?? ''), iso: null, display: 'Invalid date', timestamp: null, format: 'missing' }
  }
  const trimmed = raw.trim()
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (isoMatch) {
    const [, y, m, d] = isoMatch.map(Number)
    if (!isValidCalendarDate(y, m, d)) {
      return { valid: false, raw: trimmed, iso: null, display: 'Invalid date', timestamp: null, format: 'iso-invalid' }
    }
    return {
      valid: true,
      raw: trimmed,
      iso: `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      display: `${d} ${MONTH_NAMES[m - 1]} ${y}`,
      timestamp: Date.UTC(y, m - 1, d),
      year: y,
      month: m,
      day: d,
      format: 'iso',
    }
  }

  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed)
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch.map(Number)
    if (!isValidCalendarDate(y, m, d)) {
      return { valid: false, raw: trimmed, iso: null, display: 'Invalid date', timestamp: null, format: 'dmy-invalid' }
    }
    return {
      valid: true,
      raw: trimmed,
      iso: `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      display: `${d} ${MONTH_NAMES[m - 1]} ${y}`,
      timestamp: Date.UTC(y, m - 1, d),
      year: y,
      month: m,
      day: d,
      format: 'dmy',
    }
  }

  return { valid: false, raw: trimmed, iso: null, display: 'Invalid date', timestamp: null, format: 'unknown' }
}

export function normalizeUnit(unit) {
  if (typeof unit !== 'string') return null
  const key = unit.trim().toLowerCase()
  return Object.hasOwn(UNIT_FACTORS_TO_LAKHS, key) ? key : null
}

export function toLakhs(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const key = normalizeUnit(unit)
  if (!key) return null
  return round2(value * UNIT_FACTORS_TO_LAKHS[key])
}

export function formatLakhs(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported'
  const sign = value < 0 ? '−' : ''
  const abs = Math.abs(value)
  if (abs >= 100) {
    return `${sign}₹${round2(abs / 100).toLocaleString('en-IN')} Cr`
  }
  return `${sign}₹${round2(abs).toLocaleString('en-IN')} L`
}

export function formatLakhsExact(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported'
  const sign = value < 0 ? '−' : ''
  return `${sign}₹${Math.abs(round2(value)).toLocaleString('en-IN')} L`
}

export function formatInr(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Not reported'
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 10000000) return `${sign}₹${round2(abs / 10000000).toLocaleString('en-IN')} Cr`
  if (abs >= 100000) return `${sign}₹${round2(abs / 100000).toLocaleString('en-IN')} L`
  return `${sign}₹${abs.toLocaleString('en-IN')}`
}

export function parseFinancialYearStart(fy) {
  if (typeof fy !== 'string') return null
  const match = /^(\d{4})-(\d{2})$/.exec(fy.trim())
  if (!match) return null
  const start = Number(match[1])
  const endYy = Number(match[2])
  if (start < 1800 || start > 2200) return null
  if (endYy !== (start + 1) % 100) return null
  return start
}

export function fyLabelFromStart(startYear) {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`
}

function fyFromDate(parsedDate) {
  if (!parsedDate?.valid) return null
  // Indian financial year runs 1 April – 31 March.
  const start = parsedDate.month >= 4 ? parsedDate.year : parsedDate.year - 1
  return fyLabelFromStart(start)
}

function numericIdOrder(id) {
  if (typeof id !== 'string') return Number.MAX_SAFE_INTEGER
  const m = /(\d+)/.exec(id)
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER
}

function safeMargin(profit, revenue) {
  if (!Number.isFinite(profit) || !Number.isFinite(revenue) || revenue <= 0) return null
  return round2((profit / revenue) * 100)
}

function median(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function buildRecordFingerprint(record, parsedDate) {
  return [
    String(record.id ?? '').trim(),
    String(record.form ?? '').trim().toLowerCase(),
    String(record.financial_year ?? '').trim(),
    parsedDate.iso ?? String(record.filed ?? '').trim(),
    String(record.unit ?? '').trim().toLowerCase(),
    String(record.revenue ?? ''),
    String(record.profit ?? ''),
    String(record.amount_inr ?? ''),
    String(record.lender ?? ''),
    String(record.name ?? ''),
    String(record.shares ?? ''),
    String(record.raised_inr ?? ''),
    String(record.shareholders ?? ''),
  ].join('|')
}

export function analyzeFilingsJson(rawInput) {
  if (typeof rawInput !== 'string') {
    return {
      ok: false,
      kind: 'empty',
      title: 'No filings data provided',
      message: 'Paste or upload a filings JSON file, or reload the sample dataset.',
    }
  }

  const trimmed = rawInput.trim()
  if (!trimmed) {
    return {
      ok: false,
      kind: 'empty',
      title: 'Input is empty',
      message: 'Paste JSON containing a company name and a "filings" array, or upload a .json file.',
    }
  }

  if (trimmed.length > MAX_INPUT_BYTES) {
    return {
      ok: false,
      kind: 'too_large',
      title: 'File is too large',
      message: `Input exceeds the ${Math.round(MAX_INPUT_BYTES / (1024 * 1024))} MB safety limit. Split the dataset and try again.`,
    }
  }

  let parsed
  try {
    parsed = JSON.parse(trimmed)
  } catch (err) {
    return {
      ok: false,
      kind: 'invalid_json',
      title: 'Could not read JSON',
      message: `The JSON syntax is invalid (${err.message}). Check for missing commas, quotes, or brackets.`,
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      kind: 'invalid_schema',
      title: 'Unexpected JSON structure',
      message: 'Expected a top-level JSON object like { "company": "...", "filings": [ ... ] }.',
    }
  }

  if (!Array.isArray(parsed.filings)) {
    return {
      ok: false,
      kind: 'invalid_schema',
      title: 'Missing "filings" list',
      message: 'The JSON object must include a "filings" array of filing records.',
    }
  }

  if (parsed.filings.length === 0) {
    return {
      ok: false,
      kind: 'empty_filings',
      title: 'No filings found',
      message: `The dataset for "${typeof parsed.company === 'string' && parsed.company.trim() ? parsed.company.trim() : 'this company'}" has an empty filings list.`,
    }
  }

  return analyzeFilingsData(parsed)
}

export function analyzeFilingsData(data) {
  const company =
    typeof data.company === 'string' && data.company.trim() ? data.company.trim() : 'Unnamed Company'
  const note = typeof data.note === 'string' && data.note.trim() ? data.note.trim() : null
  const rawFilings = Array.isArray(data.filings) ? data.filings : []

  const issues = []
  const invalidRecords = []
  const mixedDateRecords = []
  const duplicateGroups = new Map()
  const conflictingIdRecords = []
  const seenFingerprints = new Map()
  const seenById = new Map()
  const normalizedRecords = []

  rawFilings.forEach((raw, rawIndex) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      invalidRecords.push({ rawIndex, reason: 'Entry is not a valid JSON object.' })
      return
    }
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null
    const form = typeof raw.form === 'string' && raw.form.trim() ? raw.form.trim() : null
    if (!id || !form) {
      invalidRecords.push({ rawIndex, id: id ?? `row-${rawIndex + 1}`, reason: 'Missing required "id" or "form" field.' })
      return
    }

    const parsedDate = parseFilingDate(raw.filed)
    if (parsedDate.valid && parsedDate.format !== 'iso') {
      mixedDateRecords.push({ id, form, rawDate: parsedDate.raw, normalizedDate: parsedDate.iso })
    }
    if (!parsedDate.valid) {
      invalidRecords.push({ rawIndex, id, reason: `Unreadable filing date "${parsedDate.raw}".` })
      return
    }

    const unitKey = raw.unit !== undefined ? normalizeUnit(raw.unit) : null
    const revenueLakhs = form.toLowerCase() === 'accounts' ? toLakhs(raw.revenue, raw.unit) : null
    const profitLakhs = form.toLowerCase() === 'accounts' ? toLakhs(raw.profit, raw.unit) : null

    if (form.toLowerCase() === 'accounts') {
      if (raw.unit !== undefined && !unitKey) {
        invalidRecords.push({ rawIndex, id, reason: `Unknown monetary unit "${String(raw.unit)}".` })
        return
      }
      if (revenueLakhs === null || profitLakhs === null) {
        invalidRecords.push({ rawIndex, id, reason: 'Accounts filing is missing valid numeric revenue or profit.' })
        return
      }
    }

    const fingerprint = buildRecordFingerprint(raw, parsedDate)
    if (seenFingerprints.has(fingerprint)) {
      const existing = seenFingerprints.get(fingerprint)
      if (!duplicateGroups.has(id)) {
        duplicateGroups.set(id, { id, form, fy: raw.financial_year ?? null, records: [existing.raw] })
      }
      duplicateGroups.get(id).records.push(raw)
      return
    }

    if (seenById.has(id)) {
      conflictingIdRecords.push({ id, form, fy: raw.financial_year ?? null, raw })
    } else {
      seenById.set(id, raw)
    }

    const entry = {
      id,
      form,
      raw,
      rawIndex,
      parsedDate,
      fy: typeof raw.financial_year === 'string' && raw.financial_year.trim() ? raw.financial_year.trim() : null,
      unitKey,
      revenueLakhs,
      profitLakhs,
      note: typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : null,
      status: 'active',
      searchText: [
        id,
        form,
        safeText(raw.financial_year),
        parsedDate.display,
        parsedDate.raw,
        safeText(raw.note),
        safeText(raw.lender),
        safeText(raw.name),
        safeText(raw.unit),
        safeText(raw.revenue),
        safeText(raw.profit),
      ]
        .join(' ')
        .toLowerCase()
        .slice(0, 400),
    }
    seenFingerprints.set(fingerprint, entry)
    normalizedRecords.push(entry)
  })

  // Detect out-of-order raw filings before sorting chronologically.
  const outOfOrder = []
  let prevValid = null
  for (const rec of normalizedRecords) {
    if (!rec.parsedDate.valid) continue
    if (prevValid && rec.parsedDate.timestamp < prevValid.parsedDate.timestamp) {
      outOfOrder.push({ id: rec.id, date: rec.parsedDate.iso, afterId: prevValid.id, afterDate: prevValid.parsedDate.iso })
    }
    prevValid = rec
  }

  const sortedFilings = [...normalizedRecords].sort((a, b) => {
    const ta = a.parsedDate.valid ? a.parsedDate.timestamp : Number.MAX_SAFE_INTEGER
    const tb = b.parsedDate.valid ? b.parsedDate.timestamp : Number.MAX_SAFE_INTEGER
    if (ta !== tb) return ta - tb
    return numericIdOrder(a.id) - numericIdOrder(b.id)
  })

  // Group Accounts by FY and select Revised / latest filing (never double-count).
  const accountsByFy = new Map()
  for (const rec of sortedFilings) {
    if (rec.form.toLowerCase() !== 'accounts' || !rec.fy) continue
    if (!accountsByFy.has(rec.fy)) accountsByFy.set(rec.fy, [])
    accountsByFy.get(rec.fy).push(rec)
  }

  const activeAccountsByFy = new Map()
  const revisedEntries = []
  for (const [fy, list] of accountsByFy.entries()) {
    const revisedMatches = list.filter((r) => (r.note ?? '').toLowerCase().includes('revised'))
    const chosen = revisedMatches.length > 0 ? revisedMatches[revisedMatches.length - 1] : list[list.length - 1]
    activeAccountsByFy.set(fy, chosen)
    if (list.length > 1) {
      for (const other of list) {
        if (other !== chosen) other.status = 'superseded'
      }
      const previous = list[0]
      revisedEntries.push({
        fy,
        original: previous,
        revised: chosen,
        revDeltaLakhs:
          previous.revenueLakhs !== null && chosen.revenueLakhs !== null
            ? round2(chosen.revenueLakhs - previous.revenueLakhs)
            : null,
        profitDeltaLakhs:
          previous.profitLakhs !== null && chosen.profitLakhs !== null
            ? round2(chosen.profitLakhs - previous.profitLakhs)
            : null,
      })
    }
  }

  // Annual returns by FY
  const annualReturnsByFy = new Map()
  for (const rec of sortedFilings) {
    if (rec.form.toLowerCase() === 'annual return' && rec.fy) {
      annualReturnsByFy.set(rec.fy, rec)
    }
  }

  // Determine FY span
  const fyStarts = []
  for (const fy of [...accountsByFy.keys(), ...annualReturnsByFy.keys()]) {
    const start = parseFinancialYearStart(fy)
    if (start !== null) fyStarts.push(start)
  }
  const minFy = fyStarts.length ? Math.min(...fyStarts) : null
  const maxFy = fyStarts.length ? Math.max(...fyStarts) : null

  const financialSeries = []
  const missingFys = []
  const missingAnnualReturnFys = []

  if (minFy !== null && maxFy !== null) {
    // Cap span so malformed far-apart years cannot freeze the browser rendering thousands of empty FYs.
    const fyList =
      maxFy - minFy > MAX_FY_SPAN
        ? [...new Set(fyStarts)].sort((a, b) => a - b).slice(0, MAX_FY_SPAN + 1)
        : Array.from({ length: maxFy - minFy + 1 }, (_, i) => minFy + i)
    if (maxFy - minFy > MAX_FY_SPAN) {
      issues.push({
        id: 'fy-span-capped',
        severity: 'MEDIUM',
        category: 'Oversized FY span',
        date: `FY ${fyLabelFromStart(minFy)} – ${fyLabelFromStart(maxFy)}`,
        title: `Financial year span exceeds ${MAX_FY_SPAN} years`,
        evidence: `Input spans ${maxFy - minFy} years (${minFy} to ${maxFy}).`,
        handling: `Displayed only the reported financial years (capped at ${MAX_FY_SPAN + 1}) instead of generating empty filler years.`,
      })
    }
    for (const y of fyList) {
      const fy = fyLabelFromStart(y)
      const acc = activeAccountsByFy.get(fy) ?? null
      const ar = annualReturnsByFy.get(fy) ?? null
      if (!acc) {
        missingFys.push(fy)
        financialSeries.push({
          fy,
          startYear: y,
          revenueLakhs: null,
          profitLakhs: null,
          marginPct: null,
          unitRaw: null,
          filingId: null,
          filedDate: null,
          hasRevision: false,
          suspectedUnitMislabel: false,
          altRevenueLakhs: null,
          altProfitLakhs: null,
          shareholders: typeof ar?.raw?.shareholders === 'number' ? ar.raw.shareholders : null,
        })
      } else {
        financialSeries.push({
          fy,
          startYear: y,
          revenueLakhs: acc.revenueLakhs,
          profitLakhs: acc.profitLakhs,
          marginPct: safeMargin(acc.profitLakhs, acc.revenueLakhs),
          unitRaw: typeof acc.raw.unit === 'string' ? acc.raw.unit : null,
          revenueRaw: acc.raw.revenue,
          profitRaw: acc.raw.profit,
          filingId: acc.id,
          filedDate: acc.parsedDate.valid ? acc.parsedDate.display : acc.parsedDate.raw,
          hasRevision: Boolean((accountsByFy.get(fy)?.length ?? 0) > 1),
          suspectedUnitMislabel: false,
          altRevenueLakhs: null,
          altProfitLakhs: null,
          shareholders: typeof ar?.raw?.shareholders === 'number' ? ar.raw.shareholders : null,
        })
      }
      if (!ar) missingAnnualReturnFys.push(fy)
    }
  }

  // Detect suspected unit mislabel (e.g., "lakhs" actually entered in "crores": ×100 matches curve)
  const suspectedUnitMislabels = []
  for (let i = 0; i < financialSeries.length; i += 1) {
    const curr = financialSeries[i]
    if (curr.revenueLakhs === null || !['lakh', 'lakhs', 'lac', 'lacs'].includes((curr.unitRaw ?? '').toLowerCase())) {
      continue
    }
    const prev = financialSeries
      .slice(0, i)
      .reverse()
      .find((item) => item.revenueLakhs !== null && item.revenueLakhs > 0)
    const next = financialSeries
      .slice(i + 1)
      .find((item) => item.revenueLakhs !== null && item.revenueLakhs > 0)
    if (!prev || !next) continue

    const isTinyDrop = curr.revenueLakhs < prev.revenueLakhs * 0.05 && curr.revenueLakhs < next.revenueLakhs * 0.05
    const scaledRev = round2(curr.revenueLakhs * 100)
    const scaledProfit = curr.profitLakhs !== null ? round2(curr.profitLakhs * 100) : null
    const fitsTrend = scaledRev >= prev.revenueLakhs * 0.8 && scaledRev <= next.revenueLakhs * 1.2

    if (isTinyDrop && fitsTrend) {
      curr.suspectedUnitMislabel = true
      curr.altRevenueLakhs = scaledRev
      curr.altProfitLakhs = scaledProfit
      suspectedUnitMislabels.push({
        fy: curr.fy,
        filingId: curr.filingId,
        reportedUnit: curr.unitRaw,
        reportedRevLakhs: curr.revenueLakhs,
        reportedProfitLakhs: curr.profitLakhs,
        altRevLakhs: scaledRev,
        altProfitLakhs: scaledProfit,
        prevFy: prev.fy,
        prevRevLakhs: prev.revenueLakhs,
        prevMarginPct: prev.marginPct,
        nextFy: next.fy,
        nextRevLakhs: next.revenueLakhs,
        nextMarginPct: next.marginPct,
        currMarginPct: curr.marginPct,
      })
    }
  }

  // Loan chronology check
  const loanRegistrations = sortedFilings.filter((r) => r.form.toLowerCase() === 'loan registered')
  const loanRepayments = sortedFilings.filter((r) => r.form.toLowerCase() === 'loan repaid')
  const loanIssues = []
  for (const repay of loanRepayments) {
    const match = loanRegistrations.find(
      (reg) =>
        String(reg.raw.lender ?? '').toLowerCase() === String(repay.raw.lender ?? '').toLowerCase() &&
        reg.raw.amount_inr === repay.raw.amount_inr,
    )
    if (match && repay.parsedDate.valid && match.parsedDate.valid && repay.parsedDate.timestamp < match.parsedDate.timestamp) {
      const idHigher = numericIdOrder(repay.id) > numericIdOrder(match.id)
      loanIssues.push({
        repayId: repay.id,
        repayDate: repay.parsedDate.display,
        repayIso: repay.parsedDate.iso,
        regId: match.id,
        regDate: match.parsedDate.display,
        regIso: match.parsedDate.iso,
        lender: repay.raw.lender ?? 'Unknown lender',
        amountInr: repay.raw.amount_inr,
        idHigher,
      })
    }
  }

  // Delayed filing check (compare accounts filing day-of-year offset from FY end March 31)
  const filingDelays = []
  const offsets = []
  for (const acc of activeAccountsByFy.values()) {
    const start = parseFinancialYearStart(acc.fy)
    if (start === null || !acc.parsedDate.valid) continue
    const fyEnd = Date.UTC(start + 1, 2, 31) // March 31
    const daysAfterFyEnd = Math.round((acc.parsedDate.timestamp - fyEnd) / (1000 * 60 * 60 * 24))
    offsets.push({ acc, daysAfterFyEnd })
  }
  const typicalDays = median(offsets.map((o) => o.daysAfterFyEnd))
  if (typicalDays !== null) {
    for (const { acc, daysAfterFyEnd } of offsets) {
      if (daysAfterFyEnd - typicalDays > 45) {
        filingDelays.push({
          fy: acc.fy,
          id: acc.id,
          filedDate: acc.parsedDate.display,
          daysLateVsMedian: Math.round(daysAfterFyEnd - typicalDays),
        })
      }
    }
  }

  // Non-lakh unit normalizations
  const unitConversions = [...activeAccountsByFy.values()]
    .filter((acc) => acc.unitKey && !['lakh', 'lakhs', 'lac', 'lacs'].includes(acc.unitKey))
    .map((acc) => ({
      fy: acc.fy,
      id: acc.id,
      rawUnit: acc.raw.unit,
      rawRevenue: acc.raw.revenue,
      rawProfit: acc.raw.profit,
      revenueLakhs: acc.revenueLakhs,
      profitLakhs: acc.profitLakhs,
    }))

  const lossYears = financialSeries.filter((item) => item.profitLakhs !== null && item.profitLakhs < 0)

  // Build transparent issue list with BOTH "What we found" and "How we handled it".
  for (const item of suspectedUnitMislabels) {
    issues.push({
      id: `unit-mislabel-${item.fy}`,
      severity: 'HIGH',
      category: 'Suspected unit error',
      date: `FY ${item.fy}`,
      title: `FY ${item.fy} looks 100× smaller than neighbours`,
      evidence: `${item.filingId} reports ${formatLakhsExact(item.reportedRevLakhs)} revenue and ${formatLakhsExact(item.reportedProfitLakhs)} profit with unit "${item.reportedUnit}" (vs ${formatLakhsExact(item.prevRevLakhs)} in FY ${item.prevFy} and ${formatLakhsExact(item.nextRevLakhs)} in FY ${item.nextFy}). If "${item.reportedUnit}" was meant to be "crores", the figures become ${formatLakhsExact(item.altRevLakhs)} / ${formatLakhsExact(item.altProfitLakhs)} (${item.currMarginPct}% margin vs ${item.prevMarginPct}% and ${item.nextMarginPct}%).`,
      handling: 'Kept the reported value as default ("As filed") instead of silently rewriting source data. Use the chart toggle to compare the hypothetical crores view.',
    })
  }

  for (const item of loanIssues) {
    issues.push({
      id: `loan-order-${item.repayId}`,
      severity: 'HIGH',
      category: 'Date contradiction',
      date: `${item.repayIso} vs ${item.regIso}`,
      title: `Loan repaid before it was registered (${item.lender})`,
      evidence: `${item.repayId} marks ${formatInr(item.amountInr)} repaid on ${item.repayDate}, which is before registration ${item.regId} on ${item.regDate}.${item.idHigher ? ` Notice the filing ID clue: ${item.repayId} has a higher ID than ${item.regId}, suggesting a likely wrong year/date on the repayment entry.` : ''}`,
      handling: 'Flagged as a contradiction without changing either date. Kept both raw dates visible so a CA or auditor can check the original MCA charge document.',
    })
  }

  for (const err of invalidRecords) {
    issues.push({
      id: `invalid-${err.rawIndex}`,
      severity: 'HIGH',
      category: 'Invalid record',
      date: `Row #${err.rawIndex + 1}`,
      title: `Malformed filing record skipped (${err.id ?? 'unknown'})`,
      evidence: err.reason,
      handling: 'Isolated this record from charts and KPIs so the rest of the company story renders safely.',
    })
  }

  for (const conf of conflictingIdRecords) {
    issues.push({
      id: `conflict-${conf.id}`,
      severity: 'HIGH',
      category: 'Conflicting duplicate ID',
      date: conf.fy ? `FY ${conf.fy}` : 'Unknown date',
      title: `Filing ID ${conf.id} appears again with different details`,
      evidence: `Multiple entries share ID ${conf.id} (${conf.form}) but do not have identical fields.`,
      handling: 'Preserved both entries in the ledger for manual audit rather than silently merging conflicting data.',
    })
  }

  for (const dup of duplicateGroups.values()) {
    issues.push({
      id: `dup-${dup.id}`,
      severity: 'MEDIUM',
      category: 'Duplicate filing',
      date: dup.fy ? `FY ${dup.fy}` : '—',
      title: `Duplicate filing ${dup.id} (${dup.records.length} identical copies)`,
      evidence: `${dup.id} (${dup.form}${dup.fy ? `, FY ${dup.fy}` : ''}) appears ${dup.records.length} times with the same financial figures.`,
      handling: 'Deduplicated into one record so revenue, profit, and filing counts are never double-counted.',
    })
  }

  if (mixedDateRecords.length > 0) {
    issues.push({
      id: 'mixed-dates',
      severity: 'MEDIUM',
      category: 'Date format',
      date: mixedDateRecords.map((m) => m.id).join(', '),
      title: `Mixed date format (${mixedDateRecords.length} non-ISO ${mixedDateRecords.length === 1 ? 'date' : 'dates'})`,
      evidence: mixedDateRecords
        .slice(0, 5)
        .map((m) => `${m.id} uses "${m.rawDate}" (DD/MM/YYYY) instead of "${m.normalizedDate}" (YYYY-MM-DD)`)
        .join('; ') + (mixedDateRecords.length > 5 ? `; +${mixedDateRecords.length - 5} more.` : '.'),
      handling: 'Parsed both YYYY-MM-DD and DD/MM/YYYY strictly with calendar validation and displayed clean dates.',
    })
  }

  for (const rev of revisedEntries) {
    issues.push({
      id: `revised-${rev.fy}`,
      severity: 'MEDIUM',
      category: 'Revised accounts',
      date: `FY ${rev.fy}`,
      title: `Revised accounts replaced original for FY ${rev.fy}`,
      evidence: `${rev.revised.id} (filed ${rev.revised.parsedDate.display}${rev.revised.note ? `, "${rev.revised.note}"` : ''}) superseded ${rev.original.id} (filed ${rev.original.parsedDate.display}). Revenue changed ${rev.revDeltaLakhs >= 0 ? '+' : ''}${formatLakhsExact(rev.revDeltaLakhs)}, profit changed ${rev.profitDeltaLakhs >= 0 ? '+' : ''}${formatLakhsExact(rev.profitDeltaLakhs)}.`,
      handling: 'Used the revised filing for charts and KPIs, excluded the superseded one from totals, and noted both IDs.',
    })
  }

  if (missingFys.length > 0) {
    issues.push({
      id: 'missing-fy',
      severity: 'MEDIUM',
      category: 'Missing accounts',
      date: missingFys.map((f) => `FY ${f}`).join(', '),
      title: `Missing financial accounts for ${missingFys.map((f) => `FY ${f}`).join(', ')}`,
      evidence: `No Accounts filing appears for ${missingFys.join(', ')} within the FY ${fyLabelFromStart(minFy)} to FY ${fyLabelFromStart(maxFy)} range.`,
      handling: 'Left an explicit break in the charts (no fake interpolation) and marked the year clearly as "Not supplied".',
    })
  }

  if (unitConversions.length > 0) {
    issues.push({
      id: 'mixed-units',
      severity: 'INFO',
      category: 'Unit normalization',
      date: unitConversions.map((u) => `FY ${u.fy}`).join(', '),
      title: `Mixed monetary units normalized to ₹ lakhs (${unitConversions.length} ${unitConversions.length === 1 ? 'year' : 'years'})`,
      evidence: unitConversions
        .map((u) => `${u.id} (FY ${u.fy}): ${u.rawRevenue} / ${u.rawProfit} in "${u.rawUnit}" → ${formatLakhsExact(u.revenueLakhs)} / ${formatLakhsExact(u.profitLakhs)}`)
        .join('; ') + '.',
      handling: 'Converted rupees (÷100,000) and crores (×100) into ₹ lakhs so all years sit on the same scale, while retaining raw values in the filings table.',
    })
  }

  if (outOfOrder.length > 0) {
    issues.push({
      id: 'out-of-order',
      severity: 'INFO',
      category: 'Sort order',
      date: `${outOfOrder.length} ${outOfOrder.length === 1 ? 'jump' : 'jumps'}`,
      title: 'Raw filings list was not in chronological order',
      evidence: outOfOrder
        .slice(0, 4)
        .map((o) => `${o.id} (${o.date}) appeared after ${o.afterId} (${o.afterDate})`)
        .join('; ') + (outOfOrder.length > 4 ? `; +${outOfOrder.length - 4} more.` : '.'),
      handling: 'Sorted timeline and filings by parsed filing date (with filing ID tie-breaker) for accurate reading.',
    })
  }

  if (missingAnnualReturnFys.length > 0) {
    issues.push({
      id: 'missing-annual-returns',
      severity: 'INFO',
      category: 'Missing returns',
      date: `${missingAnnualReturnFys.length} of ${financialSeries.length} FYs`,
      title: `Annual returns missing for ${missingAnnualReturnFys.length} financial ${missingAnnualReturnFys.length === 1 ? 'year' : 'years'}`,
      evidence: `Missing Annual return filings for: ${missingAnnualReturnFys.map((f) => `FY ${f}`).join(', ')}.`,
      handling: 'Marked the latest shareholder figure with the exact year it was last filed so readers do not assume it is current.',
    })
  }

  for (const delay of filingDelays) {
    issues.push({
      id: `delay-${delay.fy}`,
      severity: 'INFO',
      category: 'Filing timing',
      date: `FY ${delay.fy}`,
      title: `FY ${delay.fy} accounts filed ~${delay.daysLateVsMedian} days later than usual`,
      evidence: `${delay.id} was filed on ${delay.filedDate}, noticeably later than the company's typical late-October/November cadence${delay.fy === '2019-20' ? ' (FY 2019-20 overlapped Indian COVID-19 MCA extensions).' : '.'}`,
      handling: 'Noted for completeness without treating a delayed filing as a financial error.',
    })
  }

  if (lossYears.length > 0) {
    issues.push({
      id: 'loss-years',
      severity: 'INFO',
      category: 'Financial health',
      date: lossYears.map((l) => `FY ${l.fy}`).join(', '),
      title: `Reported net losses in ${lossYears.map((l) => `FY ${l.fy}`).join(' & ')}`,
      evidence: lossYears.map((l) => `FY ${l.fy}: ${formatLakhsExact(l.profitLakhs)}`).join('; ') + '.',
      handling: 'Highlighted loss bars in red so unprofitable years stand out immediately alongside revenue.',
    })
  }

  // Corporate master info from filings
  const incorporation = sortedFilings.find((r) => r.form.toLowerCase() === 'incorporation') ?? null
  const foundingDirectors = Array.isArray(incorporation?.raw?.directors)
    ? incorporation.raw.directors.filter((d) => typeof d === 'string' && d.trim()).map((d) => d.trim())
    : []
  const initialCapitalInr = typeof incorporation?.raw?.capital_inr === 'number' ? incorporation.raw.capital_inr : null

  // Latest shareholder count + exact FY
  let latestShareholders = null
  for (let i = sortedFilings.length - 1; i >= 0; i -= 1) {
    const r = sortedFilings[i]
    if (r.form.toLowerCase() === 'annual return' && typeof r.raw.shareholders === 'number') {
      latestShareholders = { count: r.raw.shareholders, fy: r.fy ?? fyFromDate(r.parsedDate) }
      break
    }
  }

  // Track current directors dynamically from incorporation + joined/left events
  const activeDirectors = new Set(foundingDirectors)
  for (const r of sortedFilings) {
    const formLower = r.form.toLowerCase()
    if (formLower === 'director left' && typeof r.raw.name === 'string') activeDirectors.delete(r.raw.name.trim())
    if (formLower === 'director joined' && typeof r.raw.name === 'string') activeDirectors.add(r.raw.name.trim())
  }

  // Build Year-by-Year Story (combining accounts + corporate events)
  const eventsByFy = new Map()
  const addEvent = (fy, ev) => {
    if (!fy) return
    if (!eventsByFy.has(fy)) eventsByFy.set(fy, [])
    eventsByFy.get(fy).push(ev)
  }

  for (const r of sortedFilings) {
    const formLower = r.form.toLowerCase()
    if (formLower === 'accounts' || formLower === 'annual return') continue
    const fy = r.fy ?? fyFromDate(r.parsedDate)
    if (formLower === 'incorporation') {
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: 'incorporation',
        text: `Incorporated with ${formatInr(r.raw.capital_inr)} capital${foundingDirectors.length ? ` by ${foundingDirectors.join(' and ')}` : ''}.`,
      })
    } else if (formLower === 'share allotment') {
      const shares = typeof r.raw.shares === 'number' ? r.raw.shares : null
      const raised = typeof r.raw.raised_inr === 'number' ? r.raw.raised_inr : null
      const perShare = shares && raised ? ` (~₹${round2(raised / shares).toLocaleString('en-IN')}/share)` : ''
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: 'capital',
        text: `Allotted ${shares ? shares.toLocaleString('en-IN') : 'new'} shares, raising ${formatInr(raised)}${perShare}.`,
      })
    } else if (formLower === 'loan registered') {
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: 'loan',
        text: `Loan of ${formatInr(r.raw.amount_inr)} registered with ${r.raw.lender ?? 'a lender'}.`,
      })
    } else if (formLower === 'loan repaid') {
      const hasConflict = loanIssues.some((l) => l.repayId === r.id)
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: hasConflict ? 'warning' : 'loan',
        text: `Loan of ${formatInr(r.raw.amount_inr)} marked repaid (${r.raw.lender ?? 'lender'})${hasConflict ? ' — date contradicts registration!' : '.'}`,
      })
    } else if (formLower === 'director left') {
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: 'governance',
        text: `Director ${r.raw.name ?? 'unknown'} stepped down.`,
      })
    } else if (formLower === 'director joined') {
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: 'governance',
        text: `${r.raw.name ?? 'New director'} joined the board.`,
      })
    } else {
      addEvent(fy, {
        id: r.id,
        date: r.parsedDate.display,
        kind: 'other',
        text: `${r.form}${r.note ? ` — ${r.note}` : ''}`,
      })
    }
  }

  const yearStory = financialSeries.map((row, idx) => {
    const prev = idx > 0 ? financialSeries[idx - 1] : null
    const yoyRevPct =
      row.revenueLakhs !== null &&
      prev &&
      prev.revenueLakhs !== null &&
      prev.revenueLakhs > 0 &&
      !row.suspectedUnitMislabel &&
      !prev.suspectedUnitMislabel
        ? round2(((row.revenueLakhs - prev.revenueLakhs) / prev.revenueLakhs) * 100)
        : null
    const events = eventsByFy.get(row.fy) ?? []
    const flags = []
    if (row.revenueLakhs === null) flags.push('Missing accounts')
    if (row.hasRevision) flags.push('Revised')
    if (row.suspectedUnitMislabel) flags.push('Suspected unit error')
    if (row.profitLakhs !== null && row.profitLakhs < 0) flags.push('Loss year')
    if (filingDelays.some((d) => d.fy === row.fy)) flags.push('Late filing')
    if (unitConversions.some((u) => u.fy === row.fy)) flags.push('Unit converted')
    if (duplicateGroups.size > 0) {
      for (const dup of duplicateGroups.values()) {
        if (dup.fy === row.fy) flags.push(`Deduped ${dup.id}`)
      }
    }
    return {
      fy: row.fy,
      revenueLakhs: row.revenueLakhs,
      profitLakhs: row.profitLakhs,
      marginPct: row.marginPct,
      yoyRevPct,
      suspectedUnitMislabel: row.suspectedUnitMislabel,
      altRevenueLakhs: row.altRevenueLakhs,
      altProfitLakhs: row.altProfitLakhs,
      shareholders: row.shareholders,
      flags,
      events,
    }
  })

  // Summary metrics
  const reportedYears = financialSeries.filter((r) => r.revenueLakhs !== null)
  const latestReported = reportedYears.length ? reportedYears[reportedYears.length - 1] : null
  const firstReported = reportedYears.length ? reportedYears[0] : null
  const growthMultiple =
    firstReported && latestReported && firstReported.revenueLakhs > 0
      ? round2(latestReported.revenueLakhs / firstReported.revenueLakhs)
      : null

  const severityCounts = {
    HIGH: issues.filter((i) => i.severity === 'HIGH').length,
    MEDIUM: issues.filter((i) => i.severity === 'MEDIUM').length,
    INFO: issues.filter((i) => i.severity === 'INFO').length,
  }

  return {
    ok: true,
    company,
    note,
    isLargeDataset: rawFilings.length >= LARGE_DATASET_THRESHOLD,
    counts: {
      raw: rawFilings.length,
      unique: sortedFilings.length,
      activeAccounts: activeAccountsByFy.size,
      duplicatesRemoved: [...duplicateGroups.values()].reduce((acc, g) => acc + g.records.length - 1, 0),
      invalidSkipped: invalidRecords.length,
      issues: issues.length,
    },
    incorporation: incorporation
      ? {
          date: incorporation.parsedDate.display,
          year: incorporation.parsedDate.year,
          initialCapitalInr,
          foundingDirectors,
          currentDirectors: [...activeDirectors],
        }
      : null,
    latestReported,
    firstReported,
    growthMultiple,
    latestShareholders,
    severityCounts,
    financialSeries,
    yearStory,
    issues,
    filings: sortedFilings,
    hasSuspectedUnitMislabel: suspectedUnitMislabels.length > 0,
    suspectedUnitMislabels,
  }
}
