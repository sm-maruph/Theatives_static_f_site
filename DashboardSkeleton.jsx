import React from 'react'

function Placeholder({width, height = 12}) {
  return <span className="skeleton-block" style={{width, height}} />
}

export default function DashboardSkeleton({navItems}) {
  return <>
    <span className="loading-status" role="status">Loading finance records…</span>
    <div className="app-shell dashboard-skeleton" aria-hidden="true">
      <aside className="sidebar">
        <div className="brand">
          <Placeholder width={38} height={38} />
          <div className="skeleton-stack"><Placeholder width={80} /><Placeholder width={48} height={9} /></div>
        </div>
        <nav>{navItems.map(([key]) => <div className="nav-btn" key={key}>
          <Placeholder width={16} height={16} /><Placeholder width={80} height={10} />
        </div>)}</nav>
        <div className="sidebar-foot"><Placeholder width="100%" height={40} /><Placeholder width="100%" height={38} /></div>
      </aside>

      <main>
        <header className="topbar">
          <div className="skeleton-stack"><Placeholder width={140} height={27} /><Placeholder width={290} /></div>
          <div className="admin-actions"><Placeholder width={116} height={40} /><Placeholder width={72} height={40} /></div>
        </header>
        <div className="dashboard-toolbar">
          <div className="month-control"><Placeholder width={108} /><Placeholder width={150} height={36} /></div>
          <div className="quick-actions">{[0, 1, 2].map(key => <Placeholder key={key} width={84} height={32} />)}</div>
        </div>
        <div className="kpis">
          {[0, 1, 2, 3, 4, 5, 6, 7].map(key => <div className="card kpi-card skeleton-stack" key={key}>
            <span className="kpi-accent" />
            <Placeholder width="65%" height={10} />
            <Placeholder width="42%" height={26} />
            <Placeholder width="85%" height={10} />
          </div>)}
        </div>
        <div className="grid2">
          <div className="card">
            <div className="section-title"><Placeholder width={148} /><Placeholder width={74} height={10} /></div>
            <div className="chart-wrap skeleton-chart">
              {[32, 48, 40, 68, 55, 76, 65, 83].map(height => <Placeholder key={height} width="8%" height={height + '%'} />)}
            </div>
          </div>
          <div className="card">
            <div className="section-title"><Placeholder width={130} /><Placeholder width={95} height={10} /></div>
            <div className="receivable-list">
              {[0, 1, 2].map(key => <div className="receivable-item" key={key}>
                <Placeholder width="68%" /><Placeholder width="68%" height={18} /><Placeholder width="44%" height={10} />
              </div>)}
            </div>
          </div>
        </div>
        <div className="card table-card">
          <div className="table-tools"><Placeholder width={154} /></div>
          {[0, 1, 2].map(key => <div className="skeleton-table-row" key={key}>
            {[54, 84, 46, 67, 58, 50].map(width => <Placeholder key={width} width={width + '%'} />)}
          </div>)}
        </div>
      </main>
    </div>
  </>
}
