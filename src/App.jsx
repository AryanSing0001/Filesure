import { Component, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarDays,
  ChevronRight,
  FileText,
  IndianRupee,
  Moon,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  MAX_INPUT_BYTES,
  MAX_LIST_PREVIEW_DEFAULT,
  analyzeFilingsJson,
  formatInr,
  formatLakhs,
  formatLakhsExact,
  safeText,
} from './lib/filingsEngine.js'
import './App.css'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <section className="panel state-card" role="alert">
          <div className="state-icon">
            <AlertTriangle size={24} />
          </div>
          <h2>Something went wrong while rendering</h2>
          <p>The loaded data triggered an unexpected display error ({this.state.error.message}).</p>
          <div className="state-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                this.setState({ error: null })
                this.props.onReset?.()
              }}
            >
              <RotateCcw size={15} />
              Reset to Official Sample
            </button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}

const TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'financials', label: 'Financials', icon: TrendingUp },
  { id: 'filings', label: 'Filings', icon: FileText },
  { id: 'issues', label: 'Data Issues', shortLabel: 'Issues', icon: AlertTriangle },
]

function buildLongSampleJson() {
  const filings = Array.from({ length: 250 }, (_, idx) => {
    const month = String((idx % 12) + 1).padStart(2, '0')
    const day = String((idx % 27) + 1).padStart(2, '0')
    const year = idx < 125 ? 2023 : 2024
    return {
      id: `L${1000 + idx}`,
      form: idx % 20 === 0 ? 'Director note' : 'Compliance update',
      filed: `${year}-${month}-${day}`,
      financial_year: idx < 125 ? '2023-24' : '2024-25',
      note: `Bulk stress-test record #${idx + 1} with a deliberately long description to confirm mobile wrapping, truncation, and pagination stay responsive.`,
    }
  })
  filings.push(
    {
      id: 'L9001',
      form: 'Accounts',
      filed: '2024-10-25',
      financial_year: '2023-24',
      unit: 'lakhs',
      revenue: 510,
      profit: 44.5,
    },
    {
      id: 'L9002',
      form: 'Accounts',
      filed: '2025-10-29',
      financial_year: '2024-25',
      unit: 'crores',
      revenue: 6.8,
      profit: 0.61,
    },
  )
  return JSON.stringify(
    {
      company:
        'Sri Venkateswara Industrial Precision Packaging & Logistics Solutions (Demonstration Long Name) Private Limited',
      note: 'Synthetic stress-test dataset with 252 filings.',
      filings,
    },
    null,
    2,
  )
}

function RevenueTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="chart-tooltip">
      <strong>FY {label}</strong>
      <div>Revenue: {row.displayRev === null ? 'Not reported' : formatLakhsExact(row.displayRev)}</div>
      {row.suspectedUnitMislabel && (
        <div style={{ color: '#fcd34d', marginTop: 3 }}>
          {row.isAdjusted ? 'Showing hypothetical crores value' : 'As filed — suspected ×100 unit error'}
        </div>
      )}
    </div>
  )
}

function ProfitTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="chart-tooltip">
      <strong>FY {label}</strong>
      <div>Net profit: {row.displayProfit === null ? 'Not reported' : formatLakhsExact(row.displayProfit)}</div>
      {row.displayMargin !== null && <div>Margin: {row.displayMargin}%</div>}
      {row.suspectedUnitMislabel && (
        <div style={{ color: '#fcd34d', marginTop: 3 }}>
          {row.isAdjusted ? 'Showing hypothetical crores value' : 'As filed — suspected ×100 unit error'}
        </div>
      )}
    </div>
  )
}

function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem('filesure-theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function App() {
  const [theme, setTheme] = useState(getInitialTheme)
  const [activeTab, setActiveTab] = useState('overview')
  const [rawJson, setRawJson] = useState('')
  const [sampleJson, setSampleJson] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [adjustSuspectedUnit, setAdjustSuspectedUnit] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [formFilter, setFormFilter] = useState('ALL')
  const [showSuperseded, setShowSuperseded] = useState(true)
  const [visibleFilingsCount, setVisibleFilingsCount] = useState(MAX_LIST_PREVIEW_DEFAULT)
  const [severityFilter, setSeverityFilter] = useState('ALL')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [draftJson, setDraftJson] = useState('')
  const drawerRef = useRef(null)
  const loadBtnRef = useRef(null)

  useEffect(() => {
    if (!drawerOpen) return undefined
    const prevOverflow = document.body.style.overflow
    const prevActive = document.activeElement
    const fallbackBtn = loadBtnRef.current
    document.body.style.overflow = 'hidden'
    const focusables = () =>
      drawerRef.current?.querySelectorAll('button, input, textarea, summary, [tabindex]:not([tabindex="-1"])') ?? []
    const first = focusables()[0]
    first?.focus?.()

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setDrawerOpen(false)
        return
      }
      if (e.key !== 'Tab') return
      const list = [...focusables()].filter((el) => !el.disabled)
      if (!list.length) return
      const head = list[0]
      const tail = list[list.length - 1]
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault()
        tail.focus()
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault()
        head.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
      ;(prevActive instanceof HTMLElement ? prevActive : fallbackBtn)?.focus?.()
    }
  }, [drawerOpen])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem('filesure-theme', theme)
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }, [theme])

  useEffect(() => {
    let active = true
    fetch('./data/filings.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.text()
      })
      .then((text) => {
        if (!active) return
        setSampleJson(text)
        setRawJson(text)
        setDraftJson(text)
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setLoadError(`Could not load default sample data (${err.message}).`)
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const analysis = useMemo(() => {
    if (loading) return null
    if (loadError && !rawJson) {
      return { ok: false, kind: 'load_error', title: 'Could not load file', message: loadError }
    }
    return analyzeFilingsJson(rawJson)
  }, [rawJson, loading, loadError])

  const chartData = useMemo(() => {
    if (!analysis?.ok) return []
    return analysis.financialSeries.map((row) => {
      const useAlt = adjustSuspectedUnit && row.suspectedUnitMislabel
      const displayRev = useAlt ? row.altRevenueLakhs : row.revenueLakhs
      const displayProfit = useAlt ? row.altProfitLakhs : row.profitLakhs
      const displayMargin =
        displayRev !== null && displayRev > 0 && displayProfit !== null
          ? Math.round((displayProfit / displayRev) * 10000) / 100
          : null
      return {
        ...row,
        displayRev,
        displayProfit,
        displayMargin,
        isAdjusted: useAlt,
      }
    })
  }, [analysis, adjustSuspectedUnit])

  const formOptions = useMemo(() => {
    if (!analysis?.ok) return []
    return [...new Set(analysis.filings.map((f) => f.form))].sort()
  }, [analysis])

  const filteredFilings = useMemo(() => {
    if (!analysis?.ok) return []
    const q = searchQuery.trim().toLowerCase()
    return analysis.filings.filter((f) => {
      if (!showSuperseded && f.status === 'superseded') return false
      if (formFilter !== 'ALL' && f.form !== formFilter) return false
      if (!q) return true
      return f.searchText.includes(q)
    })
  }, [analysis, searchQuery, formFilter, showSuperseded])

  const filteredIssues = useMemo(() => {
    if (!analysis?.ok) return []
    if (severityFilter === 'ALL') return analysis.issues
    return analysis.issues.filter((i) => i.severity === severityFilter)
  }, [analysis, severityFilter])

  function applyJson(text) {
    setLoadError(null)
    setRawJson(text)
    setDraftJson(text)
    setVisibleFilingsCount(MAX_LIST_PREVIEW_DEFAULT)
    setAdjustSuspectedUnit(false)
    setSearchQuery('')
    setFormFilter('ALL')
    setShowSuperseded(true)
    setSeverityFilter('ALL')
    setActiveTab('overview')
    setDrawerOpen(false)
  }

  function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > MAX_INPUT_BYTES) {
      setLoadError(`File "${file.name}" is too large (${Math.round(file.size / (1024 * 1024))} MB). Max supported size is ${Math.round(MAX_INPUT_BYTES / (1024 * 1024))} MB.`)
      setRawJson('')
      setDrawerOpen(false)
      setActiveTab('overview')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : ''
      applyJson(content)
    }
    reader.readAsText(file)
  }

  function resetToSample() {
    if (sampleJson) applyJson(sampleJson)
  }

  function openDataDrawer() {
    setDraftJson(rawJson)
    setDrawerOpen(true)
  }

  function renderSummaryText(data) {
    const parts = []
    if (data.incorporation?.date) {
      parts.push(`Incorporated ${data.incorporation.date}${data.incorporation.initialCapitalInr ? ` with ${formatInr(data.incorporation.initialCapitalInr)} capital` : ''}.`)
    }
    if (data.latestReported) {
      parts.push(
        `Latest accounts (FY ${data.latestReported.fy}) report ${formatLakhs(data.latestReported.revenueLakhs)} revenue and ${formatLakhs(data.latestReported.profitLakhs)} profit${data.growthMultiple ? ` (${data.growthMultiple}× FY ${data.firstReported.fy} revenue)` : ''}.`,
      )
    }
    if (data.severityCounts.HIGH > 0) {
      parts.push(
        `${data.severityCounts.HIGH} high-priority data ${data.severityCounts.HIGH === 1 ? 'issue needs' : 'issues need'} verification before relying on the figures.`,
      )
    }
    return parts.join(' ') || 'Summary derived directly from the supplied filings JSON.'
  }

  const actionableIssueCount = analysis?.ok
    ? analysis.severityCounts.HIGH + analysis.severityCounts.MEDIUM
    : 0
  const unitToggleLabel = analysis?.ok && analysis.hasSuspectedUnitMislabel
    ? `If FY ${analysis.suspectedUnitMislabels.map((s) => s.fy.slice(2)).join(', ')} = Cr`
    : 'Hypothetical Cr'

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand">
          <div className="brand-mark">
            <Building2 size={21} />
          </div>
          <div>
            <div className="brand-title">FileSure</div>
            <div className="brand-sub">Company Story</div>
          </div>
        </div>

        <div className="nav-label">Workspace</div>
        <nav className="nav-list">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={activeTab === tab.id ? 'page' : undefined}
                className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={18} />
                <span>{tab.label}</span>
                {tab.id === 'issues' && actionableIssueCount > 0 && (
                  <span className="nav-badge" title={`${actionableIssueCount} high & medium issues`}>
                    {actionableIssueCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-foot-title">
            <ShieldCheck size={16} />
            Transparent data
          </div>
          Contradictory values are never silently rewritten. Both raw and normalized figures remain visible.
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <div className="mobile-brand">
              <Building2 size={19} color="var(--primary-text)" />
              <span>FileSure</span>
              {analysis?.ok && activeTab !== 'overview' && (
                <span className="mobile-company" title={analysis.company}>
                  · {analysis.company}
                </span>
              )}
            </div>
            <div className="breadcrumb">
              <span>Companies</span>
              <ChevronRight size={14} />
              <strong title={analysis?.ok ? analysis.company : undefined}>
                {analysis?.ok ? analysis.company : 'Load Filings'}
              </strong>
            </div>
          </div>

          <div className="topbar-actions">
            {analysis?.ok && (
              <label className="search-wrap" aria-label="Search filings (press Enter to view ledger)">
                <Search size={15} />
                <input
                  type="search"
                  placeholder="Search filings (Enter)…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) setActiveTab('filings')
                  }}
                />
              </label>
            )}
            <button
              type="button"
              className="btn btn-icon"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button ref={loadBtnRef} type="button" className="btn" onClick={openDataDrawer}>
              <Upload size={15} />
              <span>Load JSON</span>
            </button>
          </div>
        </header>

        <main className="content">
          <ErrorBoundary onReset={resetToSample}>
          {loading && (
            <div className="panel state-card" role="status" aria-live="polite">
              <h2>Loading company filings…</h2>
              <p>Parsing dates, normalizing units, and checking for hidden issues.</p>
            </div>
          )}

          {!loading && analysis && !analysis.ok && (
            <section className="panel state-card" role="alert">
              <div className="state-icon">
                <AlertTriangle size={24} />
              </div>
              <h2>{analysis.title}</h2>
              <p>{analysis.message}</p>
              <div className="state-actions">
                <button type="button" className="btn btn-primary" onClick={openDataDrawer}>
                  <Upload size={15} />
                  Paste or Upload JSON
                </button>
                {sampleJson && (
                  <button type="button" className="btn" onClick={resetToSample}>
                    <RotateCcw size={15} />
                    Load Official Sample
                  </button>
                )}
              </div>
            </section>
          )}

          {!loading && analysis?.ok && (
            <>
              {analysis.isLargeDataset && (
                <div className="notice-bar info">
                  <Activity size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <strong>Large dataset mode:</strong> Loaded {analysis.counts.raw.toLocaleString('en-IN')} filings. The ledger shows {MAX_LIST_PREVIEW_DEFAULT} rows at a time so phone and laptop scrolling stay fast.
                  </div>
                </div>
              )}

              {activeTab === 'overview' && (
                <>
                  <section className="panel hero">
                    <div>
                      <div className="hero-eyebrow">
                        <span className="dot" />
                        One-minute company story
                      </div>
                      <h1>{analysis.company}</h1>
                      <p className="hero-summary">{renderSummaryText(analysis)}</p>
                      <div className="meta-row">
                        {analysis.incorporation?.date && (
                          <span className="meta-chip">
                            <CalendarDays size={15} />
                            Incorporated {analysis.incorporation.date}
                          </span>
                        )}
                        {analysis.incorporation?.currentDirectors?.length > 0 && (
                          <span className="meta-chip">
                            <Users size={15} />
                            Directors: {analysis.incorporation.currentDirectors.join(', ')}
                          </span>
                        )}
                        <span className="meta-chip">
                          <FileText size={15} />
                          {analysis.counts.unique} unique filings ({analysis.counts.raw} raw)
                        </span>
                      </div>
                      {analysis.note && (
                        <p className="note-text">{analysis.note}</p>
                      )}
                    </div>

                    <div className="hero-aside">
                      <div>
                        <div className="aside-label">Initial Capital</div>
                        <div className="aside-value tabular">
                          {analysis.incorporation?.initialCapitalInr
                            ? formatInr(analysis.incorporation.initialCapitalInr)
                            : 'Not reported'}
                        </div>
                        <div className="aside-note">At incorporation</div>
                      </div>
                      <div>
                        <div className="aside-label">Quality Check</div>
                        <div className="aside-value tabular">
                          {analysis.severityCounts.HIGH} High · {analysis.severityCounts.MEDIUM} Med
                        </div>
                        <div className="aside-note">{analysis.counts.issues} total notes logged</div>
                      </div>
                    </div>
                  </section>

                  <section className="kpi-grid">
                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Latest Revenue</span>
                        <div className="kpi-icon blue">
                          <IndianRupee size={17} />
                        </div>
                      </div>
                      <div className="kpi-value tabular">
                        {analysis.latestReported ? formatLakhs(analysis.latestReported.revenueLakhs) : '—'}
                      </div>
                      <div className="kpi-sub">
                        {analysis.latestReported
                          ? `FY ${analysis.latestReported.fy} · ${formatLakhsExact(analysis.latestReported.revenueLakhs)}`
                          : 'No accounts filed'}
                      </div>
                    </article>

                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Latest Net Profit</span>
                        <div className={`kpi-icon ${(analysis.latestReported?.profitLakhs ?? 0) < 0 ? 'red' : 'green'}`}>
                          <TrendingUp size={17} />
                        </div>
                      </div>
                      <div className="kpi-value tabular">
                        {analysis.latestReported ? formatLakhs(analysis.latestReported.profitLakhs) : '—'}
                      </div>
                      <div className="kpi-sub">
                        {analysis.latestReported?.marginPct !== null && analysis.latestReported?.marginPct !== undefined
                          ? `${formatLakhsExact(analysis.latestReported.profitLakhs)} · ${analysis.latestReported.marginPct}% margin`
                          : 'Margin unavailable'}
                      </div>
                    </article>

                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Shareholders</span>
                        <div className="kpi-icon blue">
                          <Users size={17} />
                        </div>
                      </div>
                      <div className="kpi-value tabular">{analysis.latestShareholders?.count ?? '—'}</div>
                      <div className="kpi-sub">
                        {analysis.latestShareholders
                          ? `Last filed FY ${analysis.latestShareholders.fy} (check newer returns)`
                          : 'No annual return supplied'}
                      </div>
                    </article>

                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Data Issues Found</span>
                        <div className="kpi-icon amber">
                          <AlertTriangle size={17} />
                        </div>
                      </div>
                      <div className="kpi-value tabular">{analysis.counts.issues}</div>
                      <div className="kpi-sub">
                        {analysis.severityCounts.HIGH} high · {analysis.severityCounts.MEDIUM} medium · {analysis.severityCounts.INFO} info
                      </div>
                    </article>
                  </section>

                  {adjustSuspectedUnit && analysis.hasSuspectedUnitMislabel && (
                    <div className="notice-bar">
                      <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                      <div>
                        <strong>Hypothetical view active:</strong> FY {analysis.suspectedUnitMislabels.map((s) => s.fy).join(', ')} is shown ×100 assuming “lakhs” was meant to be “crores”. Verify against the original MCA filing before using this figure.
                      </div>
                    </div>
                  )}

                  {chartData.length > 0 && (
                    <section className="charts-grid">
                      <div className="panel">
                        <div className="panel-head">
                          <div>
                            <h2>Revenue over time</h2>
                            <p>Normalized to ₹ lakhs (gaps left blank, never guessed)</p>
                          </div>
                          {analysis.hasSuspectedUnitMislabel && (
                            <div className="toggle-group" role="group" aria-label="Unit assumption toggle">
                              <button
                                type="button"
                                aria-pressed={!adjustSuspectedUnit}
                                className={`toggle-btn ${!adjustSuspectedUnit ? 'active' : ''}`}
                                onClick={() => setAdjustSuspectedUnit(false)}
                              >
                                As filed
                              </button>
                              <button
                                type="button"
                                aria-pressed={adjustSuspectedUnit}
                                className={`toggle-btn ${adjustSuspectedUnit ? 'active' : ''}`}
                                onClick={() => setAdjustSuspectedUnit(true)}
                              >
                                {unitToggleLabel}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="chart-box">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 10, right: 24, left: 6, bottom: 4 }}>
                              <defs>
                                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#25344f' : '#e2e8f0'} />
                              <XAxis dataKey="fy" padding={{ left: 6, right: 12 }} tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#526071' }} axisLine={false} tickLine={false} />
                              <YAxis tickFormatter={(v) => v.toLocaleString('en-IN')} tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#526071' }} axisLine={false} tickLine={false} width={54} />
                              <Tooltip content={<RevenueTooltip />} />
                              <Area
                                type="monotone"
                                dataKey="displayRev"
                                stroke="#2563eb"
                                strokeWidth={2.5}
                                fill="url(#revFill)"
                                connectNulls={false}
                                dot={(props) => {
                                  const { cx, cy, payload, index } = props
                                  if (cx == null || cy == null || payload?.displayRev === null) return null
                                  const isFlagged = payload.suspectedUnitMislabel && !payload.isAdjusted
                                  return (
                                    <circle
                                      key={payload.fy ?? index}
                                      cx={cx}
                                      cy={cy}
                                      r={isFlagged ? 5 : 3.5}
                                      fill={isFlagged ? '#d97706' : '#2563eb'}
                                      stroke={theme === 'dark' ? '#111c30' : '#ffffff'}
                                      strokeWidth={1.5}
                                    />
                                  )
                                }}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="panel">
                        <div className="panel-head">
                          <div>
                            <h2>Profit &amp; loss by year</h2>
                            <p>Green = net profit, red = net loss (₹ lakhs)</p>
                          </div>
                          <span className="pill">₹ Lakhs</span>
                        </div>
                        <div className="chart-box">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 10, right: 18, left: 6, bottom: 4 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#25344f' : '#e2e8f0'} />
                              <XAxis dataKey="fy" padding={{ left: 4, right: 8 }} tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#526071' }} axisLine={false} tickLine={false} />
                              <YAxis tickFormatter={(v) => v.toLocaleString('en-IN')} tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#526071' }} axisLine={false} tickLine={false} width={48} />
                              <ReferenceLine y={0} stroke="#94a3b8" />
                              <Tooltip content={<ProfitTooltip />} />
                              <Bar dataKey="displayProfit" radius={[4, 4, 0, 0]}>
                                {chartData.map((entry) => (
                                  <Cell
                                    key={entry.fy}
                                    fill={
                                      entry.displayProfit === null
                                        ? 'transparent'
                                        : entry.displayProfit < 0
                                          ? '#dc2626'
                                          : entry.suspectedUnitMislabel && !adjustSuspectedUnit
                                            ? '#d97706'
                                            : '#059669'
                                    }
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="chart-footnote">
                          <span><i className="legend-dot" style={{ background: '#059669' }} />Profit</span>
                          <span><i className="legend-dot" style={{ background: '#dc2626' }} />Loss</span>
                          {analysis.hasSuspectedUnitMislabel && (
                            <span><i className="legend-dot" style={{ background: '#d97706' }} />Suspected unit error</span>
                          )}
                        </div>
                      </div>
                    </section>
                  )}

                  <section className="split-grid">
                    <div className="panel">
                      <div className="panel-head">
                        <div>
                          <h3>Year-by-year story</h3>
                          <p>Financials and key corporate events sorted chronologically</p>
                        </div>
                      </div>
                      <div className="timeline">
                        {analysis.yearStory.map((y) => {
                          const useAlt = adjustSuspectedUnit && y.suspectedUnitMislabel
                          const rev = useAlt ? y.altRevenueLakhs : y.revenueLakhs
                          const prof = useAlt ? y.altProfitLakhs : y.profitLakhs
                          return (
                            <div className="year-row" key={y.fy}>
                              <div className="year-label">
                                FY {y.fy}
                                {y.shareholders !== null && <span>{y.shareholders} shareholders</span>}
                              </div>
                              <div>
                                <div className="year-metrics tabular">
                                  {rev === null ? (
                                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>No accounts supplied</span>
                                  ) : (
                                    <>
                                      <span>Rev: {formatLakhsExact(rev)}</span>
                                      <span className={prof < 0 ? 'neg' : 'pos'}>
                                        Profit: {formatLakhsExact(prof)}
                                      </span>
                                      {y.yoyRevPct !== null && (
                                        <span className={y.yoyRevPct < 0 ? 'neg' : 'pos'} style={{ fontSize: 12 }}>
                                          ({y.yoyRevPct >= 0 ? '+' : ''}{y.yoyRevPct}% YoY)
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                                {y.events.length > 0 && (
                                  <ul className="year-events">
                                    {y.events.slice(0, 8).map((ev) => (
                                      <li key={ev.id}>
                                        <strong>{ev.date}:</strong> {ev.text}
                                      </li>
                                    ))}
                                    {y.events.length > 8 && (
                                      <li>
                                        <button
                                          type="button"
                                          className="btn btn-sm"
                                          style={{ marginTop: 4 }}
                                          onClick={() => {
                                            setSearchQuery(y.fy)
                                            setActiveTab('filings')
                                          }}
                                        >
                                          + {y.events.length - 8} more filings in FY {y.fy} (view ledger)
                                        </button>
                                      </li>
                                    )}
                                  </ul>
                                )}
                                {y.flags.length > 0 && (
                                  <div className="flag-row">
                                    {y.flags.map((flag) => (
                                      <span
                                        key={flag}
                                        className={`pill ${
                                          flag.includes('unit error')
                                            ? 'high'
                                            : flag.includes('Missing') || flag.includes('Revised') || flag.includes('Deduped')
                                              ? 'medium'
                                              : flag.includes('Loss')
                                                ? 'high'
                                                : 'info'
                                        }`}
                                      >
                                        {flag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="panel">
                      <div className="panel-head">
                        <div>
                          <h2>Top data issues</h2>
                          <p>Hidden problems found and how each was handled</p>
                        </div>
                      </div>
                      <div className="issue-list issues-preview-list">
                        {analysis.issues.slice(0, 6).map((item) => (
                          <article className={`issue-card ${item.severity.toLowerCase()}`} key={item.id}>
                            <div className="issue-head">
                              <h4>
                                <span className={`issue-dot ${item.severity.toLowerCase()}`} aria-hidden="true" />
                                {item.title}
                              </h4>
                              <span className={`pill ${item.severity.toLowerCase()}`}>{item.severity}</span>
                            </div>
                            <p className="issue-body">{item.evidence}</p>
                            <p className="issue-handling"><strong>Handled:</strong> {item.handling}</p>
                          </article>
                        ))}
                      </div>
                      <div className="panel-foot-cta">
                        <span>
                          {analysis.counts.issues > 6
                            ? `+ ${analysis.counts.issues - 6} more audit notes`
                            : 'Full audit trail'}
                        </span>
                        <button type="button" className="btn btn-sm" onClick={() => setActiveTab('issues')}>
                          View all ({analysis.counts.issues})
                        </button>
                      </div>
                    </div>
                  </section>
                </>
              )}

              {activeTab === 'financials' && (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h1>Normalized financial performance</h1>
                      <p>All reported accounts converted to ₹ lakhs, preserving raw values and units</p>
                    </div>
                    {analysis.hasSuspectedUnitMislabel && (
                      <div className="toggle-group" role="group" aria-label="Unit assumption toggle">
                        <button
                          type="button"
                          aria-pressed={!adjustSuspectedUnit}
                          className={`toggle-btn ${!adjustSuspectedUnit ? 'active' : ''}`}
                          onClick={() => setAdjustSuspectedUnit(false)}
                        >
                          As filed
                        </button>
                        <button
                          type="button"
                          aria-pressed={adjustSuspectedUnit}
                          className={`toggle-btn ${adjustSuspectedUnit ? 'active' : ''}`}
                          onClick={() => setAdjustSuspectedUnit(true)}
                        >
                          {unitToggleLabel}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>FY</th>
                          <th>Filing</th>
                          <th className="num">Revenue (₹ L)</th>
                          <th className="num">Profit (₹ L)</th>
                          <th className="num">Margin</th>
                          <th>Raw Reported</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartData.map((r) => (
                          <tr key={r.fy}>
                            <td><strong>{r.fy}</strong></td>
                            <td>
                              {r.filingId ? (
                                <>
                                  <strong>{r.filingId}</strong>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.filedDate}</div>
                                </>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="num">{r.displayRev === null ? 'Not reported' : r.displayRev.toLocaleString('en-IN')}</td>
                            <td className={`num ${r.displayProfit !== null && r.displayProfit < 0 ? 'neg' : r.displayProfit > 0 ? 'pos' : ''}`}>
                              {r.displayProfit === null ? 'Not reported' : r.displayProfit.toLocaleString('en-IN')}
                            </td>
                            <td className="num">{r.displayMargin === null ? '—' : `${r.displayMargin}%`}</td>
                            <td>
                              {r.unitRaw ? `${r.revenueRaw} / ${r.profitRaw} (${r.unitRaw})` : 'Missing accounts'}
                            </td>
                            <td>
                              <div className="flag-row" style={{ marginTop: 0 }}>
                                {r.hasRevision && <span className="pill medium">Revised</span>}
                                {r.suspectedUnitMislabel && (
                                  <span className="pill high">{r.isAdjusted ? 'Hypothetical ×100' : 'Suspected unit error'}</span>
                                )}
                                {r.unitRaw && !['lakh', 'lakhs', 'lac', 'lacs'].includes(r.unitRaw.toLowerCase()) && (
                                  <span className="pill info">Converted</span>
                                )}
                                {r.displayProfit !== null && r.displayProfit < 0 && <span className="pill high">Loss</span>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {activeTab === 'filings' && (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h1>Chronological filings ledger</h1>
                      <p>
                        Showing {Math.min(visibleFilingsCount, filteredFilings.length)} of {filteredFilings.length} filings (duplicates removed: {analysis.counts.duplicatesRemoved})
                      </p>
                    </div>
                  </div>
                  <div className="filter-row">
                    <label className="search-wrap" aria-label="Filter filings" style={{ display: 'flex', width: 'min(260px, 100%)' }}>
                      <Search size={15} />
                      <input
                        type="search"
                        placeholder="Filter by ID, form, FY, note..."
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value)
                          setVisibleFilingsCount(MAX_LIST_PREVIEW_DEFAULT)
                        }}
                      />
                    </label>
                    <select
                      className="btn"
                      aria-label="Filter by form type"
                      value={formFilter}
                      onChange={(e) => {
                        setFormFilter(e.target.value)
                        setVisibleFilingsCount(MAX_LIST_PREVIEW_DEFAULT)
                      }}
                    >
                      <option value="ALL">All forms</option>
                      {formOptions.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                    <label className="meta-chip checkbox-label" style={{ fontSize: 12 }}>
                      <input
                        type="checkbox"
                        checked={showSuperseded}
                        onChange={(e) => setShowSuperseded(e.target.checked)}
                      />
                      Show superseded
                    </label>
                    {(searchQuery.trim() || formFilter !== 'ALL' || !showSuperseded) && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setSearchQuery('')
                          setFormFilter('ALL')
                          setShowSuperseded(true)
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>

                  {filteredFilings.length === 0 ? (
                    <div style={{ padding: '20px 0', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
                      <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                        No filings match your search or filter.
                      </p>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setSearchQuery('')
                          setFormFilter('ALL')
                          setShowSuperseded(true)
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th className="nowrap">ID</th>
                              <th className="nowrap">Filed Date</th>
                              <th className="nowrap">Form</th>
                              <th className="nowrap">FY</th>
                              <th>Details</th>
                              <th className="nowrap">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredFilings.slice(0, visibleFilingsCount).map((f) => (
                              <tr key={`${f.id}-${f.rawIndex}`} className={f.status === 'superseded' ? 'superseded' : ''}>
                                <td className="nowrap mono-id"><strong>{f.id}</strong></td>
                                <td className="nowrap">
                                  {f.parsedDate.display}
                                  {f.parsedDate.format !== 'iso' && (
                                    <div style={{ fontSize: 11, color: 'var(--warning)' }}>Raw: {f.parsedDate.raw}</div>
                                  )}
                                </td>
                                <td className="nowrap">{f.form}</td>
                                <td className="nowrap">{f.fy ?? '—'}</td>
                                <td className="details-col">
                                  {f.form.toLowerCase() === 'accounts' && (
                                    <span>
                                      Rev {typeof f.raw.revenue === 'number' ? f.raw.revenue.toLocaleString('en-IN') : safeText(f.raw.revenue) || '—'} / Profit {typeof f.raw.profit === 'number' ? f.raw.profit.toLocaleString('en-IN') : safeText(f.raw.profit) || '—'} <em>({safeText(f.raw.unit) || 'unknown'})</em>
                                    </span>
                                  )}
                                  {f.form.toLowerCase() === 'annual return' && <span>Shareholders: {safeText(f.raw.shareholders) || '—'}</span>}
                                  {f.form.toLowerCase() === 'share allotment' && (
                                    <span>{typeof f.raw.shares === 'number' ? f.raw.shares.toLocaleString('en-IN') : '—'} shares · {formatInr(f.raw.raised_inr)}</span>
                                  )}
                                  {f.form.toLowerCase().includes('loan') && (
                                    <span>{safeText(f.raw.lender) || 'Unknown lender'} · {formatInr(f.raw.amount_inr)}</span>
                                  )}
                                  {f.form.toLowerCase().includes('director') && safeText(f.raw.name) && <span>{safeText(f.raw.name)}</span>}
                                  {f.form.toLowerCase() === 'incorporation' && (
                                    <span>Capital {formatInr(f.raw.capital_inr)}</span>
                                  )}
                                  {f.note && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>{f.note}</div>}
                                </td>
                                <td className="nowrap">
                                  {f.status === 'superseded' ? (
                                    <span className="pill medium">Superseded</span>
                                  ) : (
                                    <span className="pill good">Active</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {filteredFilings.length > visibleFilingsCount && (
                        <div style={{ marginTop: 14, textAlign: 'center' }}>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => setVisibleFilingsCount((n) => n + MAX_LIST_PREVIEW_DEFAULT)}
                          >
                            Show more ({filteredFilings.length - visibleFilingsCount} remaining)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {activeTab === 'issues' && (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h1>Data quality audit ({analysis.counts.issues} items)</h1>
                      <p>Every anomaly found in the JSON, with evidence and exact handling decision</p>
                    </div>
                  </div>
                  <div className="filter-row" role="group" aria-label="Filter issues by severity">
                    {['ALL', 'HIGH', 'MEDIUM', 'INFO'].map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        aria-pressed={severityFilter === sev}
                        className={`chip-btn ${severityFilter === sev ? 'active' : ''}`}
                        onClick={() => setSeverityFilter(sev)}
                      >
                        {sev === 'ALL'
                          ? `All (${analysis.counts.issues})`
                          : `${sev} (${analysis.severityCounts[sev]})`}
                      </button>
                    ))}
                  </div>
                  {filteredIssues.length === 0 ? (
                    <div style={{ padding: '20px 0', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
                      <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                        No {severityFilter === 'ALL' ? '' : `${severityFilter} `}issues found in this dataset.
                      </p>
                      {severityFilter !== 'ALL' && (
                        <button type="button" className="btn btn-sm" onClick={() => setSeverityFilter('ALL')}>
                          Show all issues
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="issue-list">
                      {filteredIssues.map((item) => (
                        <article className={`issue-card ${item.severity.toLowerCase()}`} key={item.id}>
                          <div className="issue-head">
                            <div>
                              <h4>
                                <span className={`issue-dot ${item.severity.toLowerCase()}`} aria-hidden="true" />
                                {item.title}
                              </h4>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                {item.category} · {item.date}
                              </div>
                            </div>
                            <span className={`pill ${item.severity.toLowerCase()}`}>{item.severity}</span>
                          </div>
                          <p className="issue-body"><strong>What we found:</strong> {item.evidence}</p>
                          <p className="issue-handling"><strong>How we handled it:</strong> {item.handling}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
          </ErrorBoundary>
        </main>

        <footer className="footer">
          <span>FileSure — Company Story</span>
          <span>All figures shown come directly from the loaded JSON and should be verified against original filings.</span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className={activeTab === tab.id ? 'active' : ''}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={19} />
              <span>{tab.shortLabel ?? tab.label}</span>
              {tab.id === 'issues' && actionableIssueCount > 0 && (
                <span className="mobile-badge">{actionableIssueCount}</span>
              )}
            </button>
          )
        })}
      </nav>

      {drawerOpen && (
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div
            ref={drawerRef}
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Load filings JSON"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-head" style={{ marginBottom: 0 }}>
              <div>
                <h2>Load filings JSON</h2>
                <p>Upload a .json file or paste JSON below. Everything stays in your browser.</p>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setDrawerOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="preset-row">
              <label className="btn btn-primary btn-sm">
                <Upload size={14} />
                Upload .json
                <input className="sr-only" type="file" accept=".json,application/json" onChange={handleFileUpload} />
              </label>
              <button type="button" className="btn btn-sm" onClick={resetToSample}>
                Official Sample
              </button>
            </div>

            <details className="dev-presets">
              <summary>Test edge cases (empty, broken, very long)</summary>
              <div className="preset-row">
                <button type="button" className="btn btn-sm" onClick={() => applyJson('')}>
                  Test Empty
                </button>
                <button type="button" className="btn btn-sm" onClick={() => applyJson('{ "company": "Broken", filings: [ }')}>
                  Test Broken JSON
                </button>
                <button type="button" className="btn btn-sm" onClick={() => applyJson(buildLongSampleJson())}>
                  Test Long (252 rows)
                </button>
              </div>
            </details>

            <textarea
              aria-label="Filings JSON input"
              value={draftJson}
              onChange={(e) => setDraftJson(e.target.value)}
              placeholder='{ "company": "...", "filings": [ ... ] }'
            />

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setDrawerOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={() => applyJson(draftJson)}>
                Analyze JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
