import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  MAX_FY_SPAN,
  analyzeFilingsJson,
  parseFilingDate,
  parseFinancialYearStart,
  safeText,
  toLakhs,
  formatLakhsExact,
} from './filingsEngine.js'

const sampleRaw = readFileSync(resolve('public/data/filings.json'), 'utf8')

describe('parseFilingDate', () => {
  it('parses ISO and DD/MM/YYYY formats strictly', () => {
    const iso = parseFilingDate('2019-10-29')
    assert.equal(iso.valid, true)
    assert.equal(iso.iso, '2019-10-29')
    assert.equal(iso.format, 'iso')

    const dmy = parseFilingDate('29/10/2019')
    assert.equal(dmy.valid, true)
    assert.equal(dmy.iso, '2019-10-29')
    assert.equal(dmy.format, 'dmy')
  })

  it('rejects impossible calendar dates instead of rolling over', () => {
    assert.equal(parseFilingDate('2021-02-30').valid, false)
    assert.equal(parseFilingDate('32/01/2020').valid, false)
    assert.equal(parseFilingDate('not-a-date').valid, false)
    assert.equal(parseFilingDate(null).valid, false)
  })
})

describe('toLakhs', () => {
  it('converts rupees, lakhs, and crores cleanly', () => {
    assert.equal(toLakhs(1840000, 'rupees'), 18.4)
    assert.equal(toLakhs(-310000, 'rupees'), -3.1)
    assert.equal(toLakhs(96.4, 'lakhs'), 96.4)
    assert.equal(toLakhs(6.38, 'crores'), 638)
    assert.equal(toLakhs(0.54, 'crores'), 54)
    assert.equal(toLakhs(10, 'unknown'), null)
    assert.equal(toLakhs('10', 'lakhs'), null)
  })
})

describe('analyzeFilingsJson — official Tarangini sample', () => {
  const result = analyzeFilingsJson(sampleRaw)

  it('parses company metadata and deduplicates S1081', () => {
    assert.equal(result.ok, true)
    assert.equal(result.company, 'Tarangini Packaging Private Limited')
    assert.equal(result.counts.raw, 19)
    assert.equal(result.counts.unique, 18)
    assert.equal(result.counts.duplicatesRemoved, 1)
    assert.equal(result.incorporation.initialCapitalInr, 100000)
    assert.deepEqual(result.incorporation.currentDirectors, ['Meera Joshi', 'Farah Khan'])
  })

  it('normalizes mixed units and uses revised FY 2021-22 accounts', () => {
    const byFy = Object.fromEntries(result.financialSeries.map((r) => [r.fy, r]))
    assert.equal(byFy['2016-17'].revenueLakhs, 18.4)
    assert.equal(byFy['2016-17'].profitLakhs, -3.1)
    assert.equal(byFy['2020-21'].revenueLakhs, null)
    assert.equal(byFy['2021-22'].revenueLakhs, 412.9)
    assert.equal(byFy['2021-22'].profitLakhs, 29.8)
    assert.equal(byFy['2021-22'].filingId, 'S1171')
    assert.equal(byFy['2021-22'].hasRevision, true)
    assert.equal(byFy['2022-23'].revenueLakhs, 638)
    assert.equal(byFy['2022-23'].profitLakhs, 54)
    assert.equal(byFy['2024-25'].revenueLakhs, 1124.6)
  })

  it('flags suspected FY 2023-24 unit mislabel without mutating default values', () => {
    const byFy = Object.fromEntries(result.financialSeries.map((r) => [r.fy, r]))
    assert.equal(byFy['2023-24'].revenueLakhs, 8.91)
    assert.equal(byFy['2023-24'].profitLakhs, 0.77)
    assert.equal(byFy['2023-24'].suspectedUnitMislabel, true)
    assert.equal(byFy['2023-24'].altRevenueLakhs, 891)
    assert.equal(byFy['2023-24'].altProfitLakhs, 77)
    assert.ok(result.issues.some((i) => i.id === 'unit-mislabel-2023-24' && i.severity === 'HIGH'))
  })

  it('detects all hidden anomalies in filings.json', () => {
    const ids = new Set(result.issues.map((i) => i.id))
    assert.ok(ids.has('unit-mislabel-2023-24'), 'missing suspected unit error')
    assert.ok(ids.has('loan-order-S1190'), 'missing loan chronology contradiction')
    assert.ok(ids.has('dup-S1081'), 'missing duplicate S1081')
    assert.ok(ids.has('mixed-dates'), 'missing mixed date format')
    assert.ok(ids.has('revised-2021-22'), 'missing revised FY 2021-22 accounts')
    assert.ok(ids.has('missing-fy'), 'missing FY 2020-21 gap')
    assert.ok(ids.has('mixed-units'), 'missing mixed unit normalization note')
    assert.ok(ids.has('out-of-order'), 'missing out-of-order input note')
    assert.ok(ids.has('missing-annual-returns'), 'missing annual return gap')
    assert.ok(ids.has('delay-2019-20'), 'missing late FY 2019-20 note')
    assert.ok(ids.has('loss-years'), 'missing loss years note')
  })

  it('tracks stale shareholder count accurately', () => {
    assert.deepEqual(result.latestShareholders, { count: 5, fy: '2022-23' })
  })

  it('formats negative values safely', () => {
    assert.equal(formatLakhsExact(-22.6), '−₹22.6 L')
    assert.equal(formatLakhsExact(null), 'Not reported')
  })
})

describe('analyzeFilingsJson — empty, invalid, and very long inputs', () => {
  it('handles empty string and whitespace', () => {
    assert.equal(analyzeFilingsJson('').kind, 'empty')
    assert.equal(analyzeFilingsJson('   \n  ').kind, 'empty')
  })

  it('handles invalid JSON and wrong schemas', () => {
    assert.equal(analyzeFilingsJson('{ broken json').kind, 'invalid_json')
    assert.equal(analyzeFilingsJson('[]').kind, 'invalid_schema')
    assert.equal(analyzeFilingsJson('{"company":"X"}').kind, 'invalid_schema')
    assert.equal(analyzeFilingsJson('{"company":"X","filings":[]}').kind, 'empty_filings')
  })

  it('isolates malformed rows inside an otherwise valid dataset', () => {
    const res = analyzeFilingsJson(
      JSON.stringify({
        company: 'Edge Case Co',
        filings: [
          null,
          { id: 'A1', form: 'Accounts', filed: '2024-02-30', financial_year: '2022-23', unit: 'lakhs', revenue: 100, profit: 10 },
          { id: 'A2', form: 'Accounts', filed: '2025-10-10', financial_year: '2023-24', unit: 'lakhs', revenue: 150, profit: 15 },
        ],
      }),
    )
    assert.equal(res.ok, true)
    assert.equal(res.counts.invalidSkipped, 2)
    assert.equal(res.counts.unique, 1)
    assert.equal(res.financialSeries.length, 1)
    assert.equal(res.latestReported.revenueLakhs, 150)
  })

  it('handles very long datasets and long company names cleanly', () => {
    const longCompany = 'A'.repeat(240) + ' Private Limited'
    const filings = Array.from({ length: 250 }, (_, idx) => ({
      id: `F${1000 + idx}`,
      form: 'Other filing',
      filed: `2024-${String((idx % 12) + 1).padStart(2, '0')}-${String((idx % 27) + 1).padStart(2, '0')}`,
      financial_year: '2023-24',
      note: 'Very long note '.repeat(20),
    }))
    const res = analyzeFilingsJson(JSON.stringify({ company: longCompany, filings }))
    assert.equal(res.ok, true)
    assert.equal(res.isLargeDataset, true)
    assert.equal(res.counts.unique, 250)
    assert.ok(res.filings[0].searchText.includes('f1000'))
  })

  it('rejects malformed financial years and caps oversized FY spans', () => {
    assert.equal(parseFinancialYearStart('0000-01'), null)
    assert.equal(parseFinancialYearStart('9999-00'), null)
    assert.equal(parseFinancialYearStart('2023-25'), null)
    assert.equal(parseFinancialYearStart('2023-24'), 2023)

    const res = analyzeFilingsJson(
      JSON.stringify({
        company: 'Span Attack Co',
        filings: [
          { id: 'S1', form: 'Accounts', filed: '1802-10-01', financial_year: '1801-02', unit: 'lakhs', revenue: 10, profit: 1 },
          { id: 'S2', form: 'Accounts', filed: '2199-10-01', financial_year: '2198-99', unit: 'lakhs', revenue: 20, profit: 2 },
        ],
      }),
    )
    assert.equal(res.ok, true)
    assert.ok(res.financialSeries.length <= MAX_FY_SPAN + 1)
    assert.ok(res.issues.some((i) => i.id === 'fy-span-capped'))
  })

  it('sanitizes non-primitive raw fields via safeText and filters non-string directors', () => {
    assert.equal(safeText('ok'), 'ok')
    assert.equal(safeText(42), '42')
    assert.equal(safeText({ bad: 1 }), '')
    assert.equal(safeText(['x']), '')

    const res = analyzeFilingsJson(
      JSON.stringify({
        company: 'Bad Fields Co',
        filings: [
          { id: 'I1', form: 'Incorporation', filed: '2022-04-01', financial_year: null, capital_inr: 100000, directors: ['Real Name', { bad: true }, 123] },
          { id: 'L1', form: 'Loan registered', filed: '2023-01-01', financial_year: null, lender: { nested: 'obj' }, amount_inr: 500000 },
        ],
      }),
    )
    assert.equal(res.ok, true)
    assert.deepEqual(res.incorporation.currentDirectors, ['Real Name'])
    assert.equal(res.filings[1].searchText.includes('[object'), false)
  })
})
