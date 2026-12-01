import './styles.css'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { seed, navItems, money, id, sum, subAnnual, finance, monthName, defs } from './finance'

const titles = {
  dashboard: ['Dashboard', 'See the numbers that matter most, without finance jargon.'],
  invoices: ['Invoices & Receivables', 'Invoices linked to projects automatically feed project totals and receivables.'],
  transactions: ['Cash Flow', 'Link income and expenses to a project to update its financial result automatically.'],
  subscriptions: ['Subscriptions', 'Track recurring software and service costs.'],
  projects: ['Projects', 'Each project automatically combines its invoices, income and expenses.'],
}
const singular = { invoices: 'Invoice', transactions: 'Cash Record', subscriptions: 'Subscription', projects: 'Project' }
const addLabels = { dashboard: 'record', invoices: 'invoice', transactions: 'transaction', subscriptions: 'subscription', projects: 'project' }
const banners = {
  invoices: 'When a project has linked income transactions, invoice payment status is updated automatically from that project’s received cash. Payments are allocated to the oldest invoice first.',
  transactions: 'Assign a project to client income and project expenses. Those entries will immediately update that project’s received amount, costs, outstanding balance and profit.',
  projects: 'Project financials are automatic. Link invoices and cash-flow records to a project; you do not need to manually update invoiced, received or cost totals.',
}
const hints = {
  transactions: <>For a project payment, select the project. <strong>Income</strong> increases project cash received. <strong>Expense</strong> increases project costs. Salary / Payroll remains available for future employees.</>,
  invoices: 'Select a project to connect this invoice. Once cash income is recorded against that project, receivables update automatically. The manual paid field is kept as a fallback for older/unlinked records.',
  projects: 'Only enter the agreed fee here. Invoiced, received, expenses and profit are calculated from the other tabs automatically.',
}
const newest = (a,b) => (b.date || '').localeCompare(a.date || '')
const direction = type => type === 'Income' ? 'pos' : 'neg'
const signed = t => (t.type === 'Income' ? '+' : '−') + money(t.amount)
const profitLabel = p => p.settled ? 'Final Project Profit' : 'Cash Profit So Far'

function Kpi({label, value, note}) {
  return <div className="card kpi-card">
    <span className="kpi-accent" />
    <div className="kpi-label">{label}</div>
    <div className="kpi-value">{money(value)}</div>
    <div className="kpi-note">{note}</div>
  </div>
}

function CashChart({transactions}) {
  const canvas = useRef(null)
  useEffect(() => {
    if (!window.Chart) return
    const monthly = {}
    for (const t of transactions) {
      if (!t.date) continue
      const month = t.date.slice(0, 7)
      monthly[month] ??= {revenue: 0, payroll: 0, other: 0}
      const group = t.type === 'Income' ? 'revenue' : t.category === 'Salary / Payroll' ? 'payroll' : 'other'
      monthly[month][group] += Number(t.amount) || 0
    }
    const labels = Object.keys(monthly).sort().slice(-8)
    const chart = new window.Chart(canvas.current, {
      type: 'bar',
      data: {
        labels: labels.map(monthName),
        datasets: [['Revenue', 'revenue'], ['Payroll', 'payroll'], ['Other expenses', 'other']]
          .map(([label, group]) => ({label, data: labels.map(month => monthly[month][group])})),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {legend: {labels: {color: '#aeb6c1', boxWidth: 12}}},
        scales: {
          x: {stacked: true, ticks: {color: '#8f98a7', maxRotation: 0, autoSkip: true}, grid: {color: '#242930'}},
          y: {stacked: true, ticks: {color: '#8f98a7'}, grid: {color: '#242930'}},
        },
      },
    })
    return () => chart.destroy()
  }, [transactions])
  return <div className="chart-wrap"><canvas id="cashChart" ref={canvas} /></div>
}

function Badge({kind, children}) {
  return <span className={'badge ' + kind}>{children}</span>
}

function Table({headings, rows, query = ''}) {
  return <div className="table-scroll"><table className="mobile-cards">
    <thead><tr>{headings.map(heading => <th key={heading}>{heading}</th>)}</tr></thead>
    <tbody>{rows.map(({id, cells, actions}, index) => {
      const searchable = cells.map(([, value, , searchText]) => searchText ?? value).join(' ') + (actions?.text || '')
      return <tr key={id + ':' + index} style={query && !searchable.toLowerCase().includes(query) ? {display: 'none'} : undefined}>
        {cells.map(([label, value, className]) => <td key={label} data-label={label} className={className}>{value}</td>)}
        {actions && <td data-label="Actions">{actions.element}</td>}
      </tr>
    })}</tbody>
  </table></div>
}

function cashCells(t, projectLabel, fallback = '') {
  return [
    ['Date', t.date || fallback], ['Description', t.description],
    ['Type', <Badge kind={t.type === 'Income' ? 'income' : 'expense'}>{t.type}</Badge>, undefined, t.type || ''],
    ['Category', t.category], ['Project', projectLabel(t)],
    ['Amount', signed(t), 'amount ' + direction(t.type)],
  ]
}

function Dashboard({data, model, month, setMonth, openForm, projectLabel}) {
  const m = model.metrics()
  const outstanding = m.inv.filter(x => x.receivable > 0).sort((a,b) => b.receivable - a.receivable).slice(0,5)
  const recent = [...data.transactions].sort(newest).slice(0,7)
  const kpis = [
    ['Current Balance', m.balance, 'All recorded money in minus money out'],
    ['Accounts Receivable', m.receivable, 'Unpaid customer invoice balances'],
    [monthName(month) + ' Revenue', m.monthlyRevenue, 'Actual income received this month'],
    [monthName(month) + ' Payroll', m.monthlyPayroll, 'Salary / payroll paid this month'],
    ['Monthly Expenses', m.monthlyExpenses, 'All expenses recorded this month'],
    ['Monthly Net Cash', m.monthlyNet, 'Revenue received minus monthly expenses'],
    ['Invoices Raised', m.invoicedThisMonth, 'Invoices issued this month; not necessarily paid'],
    ['Recurring Cost / Year', sum(data.subscriptions.filter(x => x.active === 'Yes'), subAnnual), 'Estimated annual active subscription cost'],
  ]
  function quick(type, category = '') {
    openForm('transactions', {type, category, date: new Date().toISOString().slice(0,10)})
  }
  return <>
    <div className="dashboard-toolbar">
      <div className="month-control"><label htmlFor="monthPicker">Monthly dashboard</label><input id="monthPicker" type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></div>
      <div className="quick-actions">
        <button className="ghost" onClick={() => quick('Income')}>+ Revenue</button>
        <button className="ghost" onClick={() => quick('Expense', 'Salary / Payroll')}>+ Salary</button>
        <button className="ghost" onClick={() => openForm('invoices')}>+ Invoice</button>
      </div>
    </div>
    <div className="kpis">{kpis.map(([label,value,note]) => <Kpi key={label} {...{label,value,note}} />)}</div>
    <div className="grid2">
      <div className="card"><div className="section-title"><h3>Revenue vs spending</h3><small>Last 8 months</small></div><CashChart transactions={data.transactions} /></div>
      <div className="card"><div className="section-title"><h3>Top receivables</h3><small>Customers who owe money</small></div>
        {outstanding.length ? <div className="receivable-list">{outstanding.map(x => <div className="receivable-item" key={x.id}>
          <strong>{x.client || 'Unnamed client'}</strong><small>{projectLabel(x)}</small><strong className="amount neg">{money(x.receivable)}</strong>
        </div>)}</div> : <div className="empty">No outstanding receivables.</div>}
      </div>
    </div>
    <div className="card table-card">
      <div className="table-tools"><strong>Recent cash activity</strong></div>
      {recent.length ? <Table headings={['Date','Description','Type','Category','Project','Amount']} rows={recent.map(t => ({id:t.id, cells:cashCells(t, projectLabel, '—')}))} /> : <div className="empty">No transactions yet.</div>}
    </div>
  </>
}

function Records({type, data, model, projectLabel, openForm, view, remove}) {
  const [query, setQuery] = useState('')
  const records = {
    invoices: () => data.invoices.map(model.invCalc).sort(newest).map(x => ({...x, cells: [
      ['Invoice ID',x.id], ['Client',x.client], ['Project',projectLabel(x)], ['Invoice Date',x.date], ['Due Date',x.due],
      ['Invoice Total',money(x.amount)],
      ['Paid',<>{money(x.paid)}{x.autoPaid && <> <span className="auto-tag">auto</span></>}</>, undefined, money(x.paid) + (x.autoPaid ? ' auto' : '')],
      ['Accounts Receivable',money(x.receivable),'amount ' + (x.receivable ? 'neg' : 'pos')],
      ['Status',<Badge kind={x.status === 'Paid' ? 'paid' : x.status === 'Unpaid' ? 'unpaid' : 'part'}>{x.status}</Badge>, undefined, x.status],
    ]})),
    transactions: () => [...data.transactions].sort(newest).map(x => ({...x, cells: [
      ['Transaction ID',x.id], ...cashCells(x, projectLabel), ['Notes',x.notes],
    ]})),
    subscriptions: () => data.subscriptions.map(x => ({...x, cells: [
      ['Software / Service',x.service], ['Category',x.category], ['Billing Cycle',x.billing], ['Next Payment',x.next],
      ['Payment Amount',money(x.amount)], ['Active?',<Badge kind={x.active === 'Yes' ? 'active' : 'inactive'}>{x.active}</Badge>,undefined,x.active || ''],
      ['Estimated Annual Cost',money(subAnnual(x))], ['Notes',x.notes],
    ]})),
    projects: () => data.projects.map(model.projectCalc).map(x => ({...x, cells: [
      ['Project',<><strong>{x.name}</strong><div className="subtext">{x.status || 'In Progress'}</div></>,undefined,[x.name,x.status || 'In Progress'].join(' ')],
      ['Agreed Project Fee',money(x.fee)], ['Invoiced',money(x.invoiced)], ['Cash Received',money(x.received)], ['Project Expenses',money(x.costs)],
      ['Accounts Receivable',money(x.remaining),'amount ' + (x.remaining ? 'neg' : 'pos')],
      [profitLabel(x),<>{money(x.profit)}{x.settled && <> <span className="auto-tag final">final</span></>}</>,'amount ' + (x.profit >= 0 ? 'pos' : 'neg'),money(x.profit) + (x.settled ? ' final' : '')],
    ]})),
  }
  const rows = records[type]().map(x => ({
    id: x.id, cells: x.cells,
    actions: {
      text: type === 'projects' ? ' View Edit Delete' : ' Edit Delete',
      element: <div className="actions">
        {type === 'projects' && <button className="iconbtn" onClick={() => view(x.id)}>View</button>}
        <button className="iconbtn" onClick={() => openForm(type, data[type].find(record => record.id === x.id))}>Edit</button>
        <button className="iconbtn" onClick={() => remove(type, x.id)}>Delete</button>
      </div>,
    },
  }))
  const headings = rows[0]?.cells.map(([label]) => label) || []
  if (type === 'projects' && headings.length) headings[headings.length - 1] = 'Profit'
  return <>
    {banners[type] && <div className="info-banner">{banners[type]}</div>}
    <div className="card table-card">
      <div className="table-tools"><input className="search" placeholder={'Search ' + type + '...'} value={query} onChange={e => setQuery(e.target.value)} /><span>{rows.length} records</span></div>
      {rows.length ? <Table headings={[...headings, '']} rows={rows} query={query.toLowerCase()} /> : <div className="empty">No {type} yet. Use the add button to create the first one.</div>}
    </div>
  </>
}

function RecordForm({editing, projects, close, submit}) {
  const {type, record} = editing
  return <form id="modalForm" onSubmit={submit}><div className="form-grid">
    {defs[type].map(([name,label,kind,options]) => {
      const value = record?.[name] ?? ''
      return <div className={'field' + (kind === 'textarea' ? ' full' : '')} key={name}>
        <label htmlFor={'field-' + name}>{label}</label>
        {kind === 'textarea' ? <textarea id={'field-' + name} name={name} rows={3} defaultValue={value} />
          : kind === 'projectSelect' ? <select id={'field-' + name} name={name} defaultValue={projects.some(p => p.id === value) ? value : ''}>
            <option value="">General / No project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          : kind === 'select' ? <select id={'field-' + name} name={name} defaultValue={options.includes(value) ? value : options[0]} required>
            {options.map(option => <option key={option}>{option}</option>)}
          </select>
          : <input id={'field-' + name} name={name} type={kind} defaultValue={value}
            step={kind === 'number' ? '0.01' : undefined} min={kind === 'number' ? '0' : undefined}
            required={['client','date','description','service','name','amount'].includes(name)} />}
      </div>
    })}
    {hints[type] && <div className="field full"><div className="hint">{hints[type]}</div></div>}
    <div className="form-actions"><button type="button" className="ghost" onClick={close}>Cancel</button><button className="primary" type="submit">Save</button></div>
  </div></form>
}

function DetailRows({rows, type, invCalc}) {
  if (!rows.length) return <div className="empty compact">No linked {type} yet.</div>
  return <div className="detail-list">{type === 'invoices'
    ? rows.map(i => <div className="detail-line" key={i.id}>
      <div><strong>{i.id}</strong><small>{i.date || 'No date'} · {i.client}</small></div>
      <div><strong>{money(i.amount)}</strong><small>{invCalc(i).status}</small></div>
    </div>)
    : [...rows].sort(newest).map(t => <div className="detail-line" key={t.id}>
      <div><strong>{t.description || t.category}</strong><small>{t.date || 'No date'} · {t.category}</small></div>
      <strong className={'amount ' + direction(t.type)}>{signed(t)}</strong>
    </div>)}</div>
}

function ProjectDetail({project: p, model, close, edit}) {
  const kpis = [
    ['Agreed Fee',p.fee,'Total agreed project value'],
    ['Invoiced',p.invoiced,p.unbilled ? money(p.unbilled) + ' not invoiced yet' : 'Fully invoiced'],
    ['Cash Received',p.received,'Income linked to this project'],
    ['Accounts Receivable',p.remaining,'Invoiced amount still outstanding'],
    ['Project Expenses',p.costs,'All linked project expenses'],
    [profitLabel(p),p.profit,p.settled ? 'Completed + fully invoiced + fully received' : 'Received cash minus project expenses so far'],
  ]
  return <form id="modalForm" onSubmit={e => e.preventDefault()}><div className="project-detail">
    <div className="detail-status"><Badge kind={p.settled ? 'paid' : 'part'}>{p.status || 'In Progress'}</Badge>{p.settled && <span className="final-pill">Financially settled</span>}</div>
    <div className="detail-kpis">{kpis.map(([label,value,note]) => <Kpi key={label} {...{label,value,note}} />)}</div>
    <div className="detail-grid">
      <div className="detail-panel"><h3>Invoices</h3><DetailRows rows={p.invoices} type="invoices" invCalc={model.invCalc} /></div>
      <div className="detail-panel"><h3>Cash activity</h3><DetailRows rows={[...p.incomes,...p.expenses]} type="transactions" /></div>
    </div>
    <div className="form-actions"><button type="button" className="ghost" onClick={close}>Close</button><button type="button" className="primary" onClick={edit}>Edit project</button></div>
  </div></form>
}

const apiOrigin = document.querySelector('meta[name=finance-api-origin]')?.content || ''

async function financeRequest(options) {
  const response = await fetch(apiOrigin + '/admin/api/finance', { ...options, credentials: 'include' })
  if (response.status === 401) {
    window.location.replace('/admin/')
    throw new Error('Session expired. Sign in again.')
  }
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Finance API unavailable.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Finance request failed.')
  return result
}

function App() {
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const revision = useRef(0)
  const saving = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    financeRequest({signal: controller.signal}).then(book => {
      revision.current = book.revision
      setData({...seed, ...book.data})
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(error.message)
    })
    return () => controller.abort()
  }, [])
  const [page, setPage] = useState('dashboard')
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0,7))
  const [modal, setModal] = useState(null)
  const [tableVersion, setTableVersion] = useState(0)
  const model = finance(data ?? seed, month)
  const viewedRecord = modal?.projectId ? model.projectById(modal.projectId) : null
  const viewed = viewedRecord ? model.projectCalc(viewedRecord) : null
  const close = () => setModal(null)
  const openForm = (type, record) => setModal({type, record})
  const projectLabel = r => model.projectById(r.projectId)?.name ?? (r.project || 'General / No project')

  async function save(next) {
    if (saving.current) return false
    saving.current = true
    try {
      const result = await financeRequest({
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({data: next, revision: revision.current}),
      })
      revision.current = result.revision
      setData(next)
      setTableVersion(version => version + 1)
      return true
    } catch (error) {
      window.alert(error.message)
      return false
    } finally {
      saving.current = false
    }
  }

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    for (const name of ['amount','paid','fee']) {
      if (name in fields) fields[name] = Number(fields[name] || 0)
    }
    if ('projectId' in fields) fields.project = model.projectById(fields.projectId)?.name || ''
    const {type, record} = modal
    const rows = record?.id
      ? data[type].map(row => row.id === record.id ? {...row, ...fields} : row)
      : [{...fields, id: id(type === 'invoices' ? 'INV' : type.slice(0,3).toUpperCase())}, ...data[type]]
    if (await save({...data, [type]: rows})) close()
  }

  function remove(type, recordId) {
    if (window.confirm('Delete this record?')) save({...data, [type]: data[type].filter(row => row.id !== recordId)})
  }

  function exportBackup() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}))
    link.download = 'theatives-finance-backup.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  async function importBackup(event) {
    const input = event.currentTarget
    const file = input.files[0]
    if (!file) return
    try {
      const backup = JSON.parse(await file.text())
      if (!Array.isArray(backup?.invoices) || !Array.isArray(backup.transactions)
          || ['projects','subscriptions'].some(key => key in backup && !Array.isArray(backup[key]))) {
        throw new Error('Invalid backup')
      }
      if (await save({...seed, ...backup})) window.alert('Backup imported successfully.')
    } catch {
      window.alert('Invalid backup file.')
    } finally {
      input.value = ''
    }
  }

  async function logout() {
    try {
      const response = await fetch(apiOrigin + '/admin/api/logout', {method: 'POST', credentials: 'include'})
      if (!response.ok) throw new Error('Logout failed')
      window.location.replace('/admin/')
    } catch {
      window.alert('Could not log out. Try again.')
    }
  }

  if (!data) return <main><p role={loadError ? 'alert' : 'status'}>{loadError || 'Loading finance records…'}</p></main>

  return <>
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">T</div><div><strong>THEATIVES</strong><span>Finance</span></div></div>
        <nav id="nav">{navItems.map(([key,icon,label]) => <button key={key} className={key === page ? 'nav-btn active' : 'nav-btn'}
          onClick={() => {setPage(key); setTableVersion(version => version + 1); close()}}>
          <b>{icon}</b><span className="nav-label">{label}</span>
        </button>)}</nav>
        <div className="sidebar-foot">
          <button className="ghost" id="backupBtn" onClick={exportBackup}>Export backup</button>
          <label className="ghost file-label">Import backup<input id="restoreInput" type="file" accept="application/json" hidden onChange={importBackup} /></label>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div><h1 id="pageTitle">{titles[page][0]}</h1><p id="pageSub">{titles[page][1]}</p></div>
          <div className="admin-actions">
            <button className="primary" id="addBtn" onClick={() => openForm(page === 'dashboard' ? 'transactions' : page)}>+ Add {addLabels[page]}</button>
            <button type="button" className="ghost" onClick={logout}>Log out</button>
          </div>
        </header>
        <section id="content">
          {page === 'dashboard' ? <Dashboard {...{data, model, month, setMonth, openForm, projectLabel}} />
            : <Records key={page + tableVersion} type={page} {...{data, model, projectLabel, openForm, remove}} view={projectId => setModal({projectId})} />}
        </section>
      </main>
    </div>
    <div className={'modal-backdrop' + (modal ? '' : ' hidden')} id="modalBackdrop" onClick={e => {if (e.target === e.currentTarget) close()}}>
      <div className="modal">
        <div className="modal-head">
          <h2 id="modalTitle">{viewed?.name ?? (modal?.type ? (modal.record?.id ? 'Edit ' : 'Add ') + singular[modal.type] : 'Add')}</h2>
          <button id="modalClose" onClick={close} aria-label="Close">×</button>
        </div>
        {viewed ? <ProjectDetail project={viewed} model={model} close={close} edit={() => openForm('projects', viewedRecord)} />
          : modal?.type ? <RecordForm editing={modal} projects={data.projects} close={close} submit={submit} /> : null}
      </div>
    </div>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
