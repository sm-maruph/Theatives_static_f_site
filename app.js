const KEY='theatives_finance_v1';
const CURRENCY='BDT';
const categories=['Client Revenue','Project / Gig','Contractor / Freelancer','Marketing Commission','Salary / Payroll','Software','Advertising','Marketing','Equipment','Travel','Bank Fees','Office','Tax','Other'];
const seed={invoices:[],transactions:[],subscriptions:[],projects:[]};
let state=JSON.parse(localStorage.getItem(KEY)||'null')||seed;
state={...seed,...state};
let current='dashboard', editing=null, chart=null;
let selectedMonth=new Date().toISOString().slice(0,7);
const navItems=[['dashboard','⌂','Dashboard'],['invoices','▣','Invoices'],['transactions','↕','Cash Flow'],['subscriptions','◫','Subscriptions'],['projects','◇','Projects']];
const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:CURRENCY,maximumFractionDigits:0}).format(Number(n||0));
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
const id=p=>p+'-'+Date.now().toString(36).toUpperCase();
const norm=s=>String(s||'').trim().toLowerCase();
function buildNav(){ $('#nav').innerHTML=navItems.map(([k,ic,l])=>`<button class="nav-btn ${k===current?'active':''}" onclick="go('${k}')"><b>${ic}</b><span class="nav-label">${l}</span></button>`).join('') }
function go(p){current=p;editing=null;buildNav();render()}
function sum(a,f){return a.reduce((x,r)=>x+Number(f(r)||0),0)}
function projectById(pid){return state.projects.find(p=>p.id===pid)}
function linkedToProject(r,p){return r.projectId===p.id || (!r.projectId && norm(r.project)===norm(p.name))}
function linkedInvoices(p){return state.invoices.filter(x=>linkedToProject(x,p))}
function linkedTransactions(p){return state.transactions.filter(x=>linkedToProject(x,p))}
function projectIncome(p){return linkedTransactions(p).filter(t=>t.type==='Income')}
function projectExpenses(p){return linkedTransactions(p).filter(t=>t.type==='Expense')}
function projectReceived(p){const txIncome=sum(projectIncome(p),t=>t.amount);if(txIncome>0)return txIncome;return sum(linkedInvoices(p),i=>i.paid)}
function invoicePaidMap(){
 const result={};
 state.projects.forEach(p=>{
   const invoices=linkedInvoices(p).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));
   const cash=sum(projectIncome(p),t=>t.amount);
   if(cash<=0)return;
   let left=cash;
   invoices.forEach(inv=>{const amount=+inv.amount||0;const paid=Math.max(0,Math.min(amount,left));result[inv.id]=paid;left=Math.max(0,left-paid)});
 });
 return result;
}
function invCalc(x){const amount=+x.amount||0;const auto=invoicePaidMap()[x.id];const paid=auto!==undefined?auto:(+x.paid||0);const rec=Math.max(0,amount-paid);return {...x,paid,receivable:rec,status:!amount?'':rec===0?'Paid':paid===0?'Unpaid':'Part Paid',autoPaid:auto!==undefined}}
function subAnnual(x){return x.billing==='Monthly'?+x.amount*12:x.billing==='Quarterly'?+x.amount*4:x.billing==='Yearly'?+x.amount:0}
function projectCalc(p){
 const invoices=linkedInvoices(p), tx=linkedTransactions(p), incomes=tx.filter(t=>t.type==='Income'), expenses=tx.filter(t=>t.type==='Expense');
 const invoiced=sum(invoices,x=>x.amount);
 const received=projectReceived(p);
 const costs=sum(expenses,x=>x.amount);
 const directCosts=sum(expenses,x=>['Contractor / Freelancer','Project / Gig','Marketing Commission'].includes(x.category)?x.amount:0);
 const otherCosts=Math.max(0,costs-directCosts);
 const remaining=Math.max(0,invoiced-received);
 const unbilled=Math.max(0,(+p.fee||0)-invoiced);
 const profit=received-costs;
 const projectedProfit=(+p.fee||0)-costs;
 const complete=(p.status||'In Progress')==='Completed';
 const settled=complete && remaining<=0 && unbilled<=0;
 return {...p,invoiced,received,gigCosts:directCosts,otherCosts,costs,remaining,unbilled,profit,projectedProfit,complete,settled,invoices,incomes,expenses};
}
function monthRows(month=selectedMonth){return state.transactions.filter(t=>(t.date||'').slice(0,7)===month)}
function metrics(){
 const inv=state.invoices.map(invCalc), tx=state.transactions, mt=monthRows();
 const balance=sum(tx,t=>t.type==='Income'?t.amount:-t.amount);
 const receivable=sum(inv,x=>x.receivable);
 const monthlyRevenue=sum(mt,t=>t.type==='Income'?t.amount:0);
 const monthlyPayroll=sum(mt,t=>t.type==='Expense'&&t.category==='Salary / Payroll'?t.amount:0);
 const monthlyExpenses=sum(mt,t=>t.type==='Expense'?t.amount:0);
 const monthlyNet=monthlyRevenue-monthlyExpenses;
 const invoicedThisMonth=sum(state.invoices.filter(x=>(x.date||'').slice(0,7)===selectedMonth),x=>x.amount);
 return {balance,receivable,monthlyRevenue,monthlyPayroll,monthlyExpenses,monthlyNet,invoicedThisMonth,inv,tx};
}
function render(){
 const titles={dashboard:['Dashboard','See the numbers that matter most, without finance jargon.'],invoices:['Invoices & Receivables','Invoices linked to projects automatically feed project totals and receivables.'],transactions:['Cash Flow','Link income and expenses to a project to update its financial result automatically.'],subscriptions:['Subscriptions','Track recurring software and service costs.'],projects:['Projects','Each project automatically combines its invoices, income and expenses.']};
 $('#pageTitle').textContent=titles[current][0];$('#pageSub').textContent=titles[current][1];
 $('#addBtn').textContent=current==='dashboard'?'+ Add record':'+ Add '+({invoices:'invoice',transactions:'transaction',subscriptions:'subscription',projects:'project'}[current]||'record');
 $('#addBtn').onclick=()=>openForm(current==='dashboard'?'transactions':current);
 if(chart){chart.destroy();chart=null}
 ({dashboard:renderDashboard,invoices:renderInvoices,transactions:renderTransactions,subscriptions:renderSubscriptions,projects:renderProjects}[current])()
}
function kpi(label,value,note=''){return `<div class="card kpi-card"><span class="kpi-accent"></span><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-note">${note}</div></div>`}
function monthName(v){if(!v)return '';const [y,m]=v.split('-');return new Date(+y,+m-1,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}
function renderDashboard(){
 const m=metrics();
 const outstanding=m.inv.filter(x=>x.receivable>0).sort((a,b)=>b.receivable-a.receivable).slice(0,5);
 $('#content').innerHTML=`
 <div class="dashboard-toolbar">
   <div class="month-control"><label>Monthly dashboard</label><input id="monthPicker" type="month" value="${selectedMonth}"></div>
   <div class="quick-actions"><button class="ghost" onclick="quickTransaction('Income')">+ Revenue</button><button class="ghost" onclick="quickTransaction('Expense','Salary / Payroll')">+ Salary</button><button class="ghost" onclick="openForm('invoices')">+ Invoice</button></div>
 </div>
 <div class="kpis">
   ${kpi('Current Balance',money(m.balance),'All recorded money in minus money out')}
   ${kpi('Accounts Receivable',money(m.receivable),'Unpaid customer invoice balances')}
   ${kpi(`${monthName(selectedMonth)} Revenue`,money(m.monthlyRevenue),'Actual income received this month')}
   ${kpi(`${monthName(selectedMonth)} Payroll`,money(m.monthlyPayroll),'Salary / payroll paid this month')}
   ${kpi('Monthly Expenses',money(m.monthlyExpenses),'All expenses recorded this month')}
   ${kpi('Monthly Net Cash',money(m.monthlyNet),'Revenue received minus monthly expenses')}
   ${kpi('Invoices Raised',money(m.invoicedThisMonth),'Invoices issued this month; not necessarily paid')}
   ${kpi('Recurring Cost / Year',money(sum(state.subscriptions.filter(x=>x.active==='Yes'),subAnnual)),'Estimated annual active subscription cost')}
 </div>
 <div class="grid2">
   <div class="card"><div class="section-title"><h3>Revenue vs spending</h3><small>Last 8 months</small></div><div class="chart-wrap"><canvas id="cashChart"></canvas></div></div>
   <div class="card"><div class="section-title"><h3>Top receivables</h3><small>Customers who owe money</small></div>${outstanding.length?`<div class="receivable-list">${outstanding.map(x=>`<div class="receivable-item"><strong>${esc(x.client||'Unnamed client')}</strong><small>${esc(projectLabel(x))}</small><strong class="amount neg">${money(x.receivable)}</strong></div>`).join('')}</div>`:`<div class="empty">No outstanding receivables.</div>`}</div>
 </div>
 ${recentTable()}`;
 $('#monthPicker').onchange=e=>{selectedMonth=e.target.value||selectedMonth;renderDashboard()};
 drawChart();
}
function quickTransaction(type,category=''){openForm('transactions',{type,category,date:new Date().toISOString().slice(0,10)})}
function drawChart(){
 const monthly={};
 state.transactions.forEach(t=>{if(!t.date)return;const k=t.date.slice(0,7);monthly[k]??={revenue:0,payroll:0,other:0};const a=+t.amount||0;if(t.type==='Income')monthly[k].revenue+=a;else if(t.category==='Salary / Payroll')monthly[k].payroll+=a;else monthly[k].other+=a});
 const labels=Object.keys(monthly).sort().slice(-8);
 chart=new Chart($('#cashChart'),{type:'bar',data:{labels:labels.map(monthName),datasets:[{label:'Revenue',data:labels.map(k=>monthly[k].revenue)},{label:'Payroll',data:labels.map(k=>monthly[k].payroll)},{label:'Other expenses',data:labels.map(k=>monthly[k].other)}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#aeb6c1',boxWidth:12}}},scales:{x:{stacked:true,ticks:{color:'#8f98a7',maxRotation:0,autoSkip:true},grid:{color:'#242930'}},y:{stacked:true,ticks:{color:'#8f98a7'},grid:{color:'#242930'}}}}})
}
function td(label,value,cls=''){return `<td data-label="${esc(label)}"${cls?` class="${cls}"`:''}>${value}</td>`}
function projectLabel(r){const p=projectById(r.projectId);return p?p.name:(r.project||'General / No project')}
function recentTable(){const rows=[...state.transactions].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,7);return `<div class="card table-card"><div class="table-tools"><strong>Recent cash activity</strong></div>${rows.length?`<div class="table-scroll"><table class="mobile-cards"><thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Category</th><th>Project</th><th>Amount</th></tr></thead><tbody>${rows.map(t=>`<tr>${td('Date',t.date||'—')}${td('Description',esc(t.description))}${td('Type',`<span class="badge ${t.type==='Income'?'income':'expense'}">${t.type}</span>`)}${td('Category',esc(t.category||''))}${td('Project',esc(projectLabel(t)))}${td('Amount',`${t.type==='Income'?'+':'−'}${money(t.amount)}`,`amount ${t.type==='Income'?'pos':'neg'}`)}</tr>`).join('')}</tbody></table></div>`:`<div class="empty">No transactions yet.</div>`}</div>`}
function tableWrap(type,header,rows,info=''){return `${info?`<div class="info-banner">${info}</div>`:''}<div class="card table-card"><div class="table-tools"><input class="search" placeholder="Search ${type}..." oninput="filterRows(this)"><span>${rows.length} records</span></div>${rows.length?`<div class="table-scroll"><table class="mobile-cards"><thead><tr>${header.map(h=>`<th>${h}</th>`).join('')}<th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:`<div class="empty">No ${type} yet. Use the add button to create the first one.</div>`}</div>`}
function actions(type,id,view=false){return `<div class="actions">${view?`<button class="iconbtn" onclick="viewProject('${id}')">View</button>`:''}<button class="iconbtn" onclick="editRecord('${type}','${id}')">Edit</button><button class="iconbtn" onclick="deleteRecord('${type}','${id}')">Delete</button></div>`}
function renderInvoices(){const rows=state.invoices.map(invCalc).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(x=>`<tr>${td('Invoice ID',esc(x.id))}${td('Client',esc(x.client))}${td('Project',esc(projectLabel(x)))}${td('Invoice Date',x.date||'')}${td('Due Date',x.due||'')}${td('Invoice Total',money(x.amount))}${td('Paid',`${money(x.paid)}${x.autoPaid?' <span class="auto-tag">auto</span>':''}`)}${td('Accounts Receivable',money(x.receivable),'amount '+(x.receivable?'neg':'pos'))}${td('Status',`<span class="badge ${x.status==='Paid'?'paid':x.status==='Unpaid'?'unpaid':'part'}">${x.status}</span>`)}${td('Actions',actions('invoices',x.id))}</tr>`);$('#content').innerHTML=tableWrap('invoices',['Invoice ID','Client','Project','Invoice Date','Due Date','Invoice Total','Paid','Accounts Receivable','Status'],rows,'When a project has linked income transactions, invoice payment status is updated automatically from that project’s received cash. Payments are allocated to the oldest invoice first.')}
function renderTransactions(){const rows=[...state.transactions].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(x=>`<tr>${td('Transaction ID',esc(x.id))}${td('Date',x.date||'')}${td('Description',esc(x.description))}${td('Type',`<span class="badge ${x.type==='Income'?'income':'expense'}">${x.type}</span>`)}${td('Category',esc(x.category))}${td('Project',esc(projectLabel(x)))}${td('Amount',`${x.type==='Income'?'+':'−'}${money(x.amount)}`,`amount ${x.type==='Income'?'pos':'neg'}`)}${td('Notes',esc(x.notes||''))}${td('Actions',actions('transactions',x.id))}</tr>`);$('#content').innerHTML=tableWrap('transactions',['Transaction ID','Date','Description','Type','Category','Project','Amount','Notes'],rows,'Assign a project to client income and project expenses. Those entries will immediately update that project’s received amount, costs, outstanding balance and profit.')}
function renderSubscriptions(){const rows=state.subscriptions.map(x=>({...x,annual:subAnnual(x)})).map(x=>`<tr>${td('Software / Service',esc(x.service))}${td('Category',esc(x.category))}${td('Billing Cycle',x.billing)}${td('Next Payment',x.next||'')}${td('Payment Amount',money(x.amount))}${td('Active?',`<span class="badge ${x.active==='Yes'?'active':'inactive'}">${x.active}</span>`)}${td('Estimated Annual Cost',money(x.annual))}${td('Notes',esc(x.notes||''))}${td('Actions',actions('subscriptions',x.id))}</tr>`);$('#content').innerHTML=tableWrap('subscriptions',['Software / Service','Category','Billing Cycle','Next Payment','Payment Amount','Active?','Estimated Annual Cost','Notes'],rows)}
function renderProjects(){
 const rows=state.projects.map(projectCalc).map(x=>{
   const resultLabel=x.settled?'Final Project Profit':'Cash Profit So Far';
   const status=x.status||'In Progress';
   return `<tr>${td('Project',`<strong>${esc(x.name)}</strong><div class="subtext">${esc(status)}</div>`)}${td('Agreed Project Fee',money(x.fee))}${td('Invoiced',money(x.invoiced))}${td('Cash Received',money(x.received))}${td('Project Expenses',money(x.costs))}${td('Accounts Receivable',money(x.remaining),'amount '+(x.remaining?'neg':'pos'))}${td(resultLabel,`${money(x.profit)}${x.settled?' <span class="auto-tag final">final</span>':''}`,`amount ${x.profit>=0?'pos':'neg'}`)}${td('Actions',actions('projects',x.id,true))}</tr>`
 });
 $('#content').innerHTML=tableWrap('projects',['Project','Agreed Project Fee','Invoiced','Cash Received','Project Expenses','Accounts Receivable','Profit'],rows,'Project financials are automatic. Link invoices and cash-flow records to a project; you do not need to manually update invoiced, received or cost totals.')
}
function esc(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function filterRows(i){const q=i.value.toLowerCase();i.closest('.table-card').querySelectorAll('tbody tr').forEach(r=>r.style.display=r.innerText.toLowerCase().includes(q)?'':'none')}
function projectOptions(v=''){return `<option value="">General / No project</option>${state.projects.map(p=>`<option value="${esc(p.id)}" ${p.id===v?'selected':''}>${esc(p.name)}</option>`).join('')}`}
const defs={
 invoices:[['client','Client','text'],['projectId','Project','projectSelect'],['date','Invoice Date','date'],['due','Due Date','date'],['amount','Invoice Total','number'],['paid','Amount Received Against Invoice (manual fallback)','number'],['notes','Notes','textarea']],
 transactions:[['date','Date','date'],['description','Description','text'],['type','Money Direction','select',['Income','Expense']],['category','Category','select',categories],['projectId','Project','projectSelect'],['amount','Amount','number'],['notes','Notes','textarea']],
 subscriptions:[['service','Software / Service','text'],['category','Category','text'],['billing','Billing Cycle','select',['Monthly','Quarterly','Yearly']],['next','Next Payment','date'],['amount','Payment Amount','number'],['active','Active?','select',['Yes','No']],['notes','Notes','textarea']],
 projects:[['name','Project / Client','text'],['fee','Agreed Project Fee','number'],['status','Project Status','select',['Planning','In Progress','On Hold','Completed','Cancelled']],['notes','Notes','textarea']]
};
function openForm(type,record=null){
 if((type==='invoices'||type==='transactions')&&!state.projects.length){/* General records still allowed */}
 editing={type,id:record?.id||null};
 $('#modalTitle').textContent=(editing.id?'Edit ':'Add ')+({invoices:'Invoice',transactions:'Cash Record',subscriptions:'Subscription',projects:'Project'}[type]);
 const fields=defs[type];
 let hint='';
 if(type==='transactions')hint=`<div class="field full"><div class="hint">For a project payment, select the project. <strong>Income</strong> increases project cash received. <strong>Expense</strong> increases project costs. Salary / Payroll remains available for future employees.</div></div>`;
 if(type==='invoices')hint=`<div class="field full"><div class="hint">Select a project to connect this invoice. Once cash income is recorded against that project, receivables update automatically. The manual paid field is kept as a fallback for older/unlinked records.</div></div>`;
 if(type==='projects')hint=`<div class="field full"><div class="hint">Only enter the agreed fee here. Invoiced, received, expenses and profit are calculated from the other tabs automatically.</div></div>`;
 $('#modalForm').innerHTML=`<div class="form-grid">${fields.map(([k,l,t,opts])=>field(k,l,t,opts,record?.[k])).join('')}${hint}<div class="form-actions"><button type="button" class="ghost" onclick="closeModal()">Cancel</button><button class="primary" type="submit">Save</button></div></div>`;
 $('#modalBackdrop').classList.remove('hidden')
}
function field(k,l,t,opts,v=''){
 if(t==='projectSelect')return `<div class="field"><label>${l}</label><select name="${k}">${projectOptions(v)}</select></div>`;
 if(t==='select')return `<div class="field"><label>${l}</label><select name="${k}" required>${opts.map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('')}</select></div>`;
 if(t==='textarea')return `<div class="field full"><label>${l}</label><textarea name="${k}" rows="3">${esc(v)}</textarea></div>`;
 return `<div class="field"><label>${l}</label><input name="${k}" type="${t}" ${t==='number'?'step="0.01" min="0"':''} value="${esc(v)}" ${['client','date','description','service','name','amount'].includes(k)?'required':''}></div>`
}
function closeModal(){$('#modalBackdrop').classList.add('hidden');editing=null}
$('#modalClose').onclick=closeModal;$('#modalBackdrop').onclick=e=>{if(e.target===e.currentTarget)closeModal()};
$('#modalForm').onsubmit=e=>{
 e.preventDefault();const fd=Object.fromEntries(new FormData(e.target));
 Object.keys(fd).forEach(k=>{if(['amount','paid','fee'].includes(k))fd[k]=Number(fd[k]||0)});
 if(fd.projectId){const p=projectById(fd.projectId);fd.project=p?.name||''}else if('projectId' in fd){fd.project=''}
 const arr=state[editing.type];
 if(editing.id){const i=arr.findIndex(x=>x.id===editing.id);arr[i]={...arr[i],...fd}}
 else{fd.id=editing.type==='invoices'?id('INV'):id(editing.type.slice(0,3).toUpperCase());arr.unshift(fd)}
 save();closeModal();render()
};
function editRecord(type,idv){const r=state[type].find(x=>x.id===idv);openForm(type,r)}
function deleteRecord(type,idv){if(confirm('Delete this record?')){state[type]=state[type].filter(x=>x.id!==idv);save();render()}}
function detailRows(rows,type){
 if(!rows.length)return `<div class="empty compact">No linked ${type} yet.</div>`;
 if(type==='invoices')return `<div class="detail-list">${rows.map(i=>{const x=invCalc(i);return `<div class="detail-line"><div><strong>${esc(i.id)}</strong><small>${i.date||'No date'} · ${esc(i.client||'')}</small></div><div><strong>${money(i.amount)}</strong><small>${x.status}</small></div></div>`}).join('')}</div>`;
 return `<div class="detail-list">${rows.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(t=>`<div class="detail-line"><div><strong>${esc(t.description||t.category)}</strong><small>${t.date||'No date'} · ${esc(t.category||'')}</small></div><strong class="amount ${t.type==='Income'?'pos':'neg'}">${t.type==='Income'?'+':'−'}${money(t.amount)}</strong></div>`).join('')}</div>`
}
function viewProject(pid){
 const p=projectCalc(projectById(pid));if(!p)return;
 editing=null;$('#modalTitle').textContent=p.name;
 const finalLabel=p.settled?'Final Project Profit':'Cash Profit So Far';
 $('#modalForm').innerHTML=`
 <div class="project-detail">
   <div class="detail-status"><span class="badge ${p.settled?'paid':'part'}">${esc(p.status||'In Progress')}</span>${p.settled?'<span class="final-pill">Financially settled</span>':''}</div>
   <div class="detail-kpis">
     ${kpi('Agreed Fee',money(p.fee),'Total agreed project value')}
     ${kpi('Invoiced',money(p.invoiced),p.unbilled?`${money(p.unbilled)} not invoiced yet`:'Fully invoiced')}
     ${kpi('Cash Received',money(p.received),'Income linked to this project')}
     ${kpi('Accounts Receivable',money(p.remaining),'Invoiced amount still outstanding')}
     ${kpi('Project Expenses',money(p.costs),'All linked project expenses')}
     ${kpi(finalLabel,money(p.profit),p.settled?'Completed + fully invoiced + fully received':'Received cash minus project expenses so far')}
   </div>
   <div class="detail-grid">
     <div class="detail-panel"><h3>Invoices</h3>${detailRows(p.invoices,'invoices')}</div>
     <div class="detail-panel"><h3>Cash activity</h3>${detailRows([...p.incomes,...p.expenses],'transactions')}</div>
   </div>
   <div class="form-actions"><button type="button" class="ghost" onclick="closeModal()">Close</button><button type="button" class="primary" onclick="closeModal();editRecord('projects','${p.id}')">Edit project</button></div>
 </div>`;
 $('#modalBackdrop').classList.remove('hidden')
}
$('#backupBtn').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='theatives-finance-backup.json';a.click();URL.revokeObjectURL(a.href)};
$('#restoreInput').onchange=async e=>{try{const data=JSON.parse(await e.target.files[0].text());if(!data.invoices||!data.transactions)throw 0;state={...seed,...data};save();render();alert('Backup imported successfully.')}catch{alert('Invalid backup file.')}};
buildNav();render();
