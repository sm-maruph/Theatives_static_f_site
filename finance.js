const KEY='theatives_finance_v1';
const CURRENCY='BDT';
const categories=['Client Revenue','Project / Gig','Contractor / Freelancer','Marketing Commission','Salary / Payroll','Software','Advertising','Marketing','Equipment','Travel','Bank Fees','Office','Tax','Other'];
const seed={invoices:[],transactions:[],subscriptions:[],projects:[]};
const navItems=[['dashboard','⌂','Dashboard'],['invoices','▣','Invoices'],['transactions','↕','Cash Flow'],['subscriptions','◫','Subscriptions'],['projects','◇','Projects']];
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:CURRENCY,maximumFractionDigits:0}).format(Number(n||0));
const id=p=>p+'-'+Date.now().toString(36).toUpperCase();
const norm=s=>String(s||'').trim().toLowerCase();
function sum(a,f){return a.reduce((x,r)=>x+Number(f(r)||0),0)}
function subAnnual(x){return x.billing==='Monthly'?+x.amount*12:x.billing==='Quarterly'?+x.amount*4:x.billing==='Yearly'?+x.amount:0}
function finance(state, selectedMonth) {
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
return {projectById, invCalc, projectCalc, metrics}
}
function monthName(v){if(!v)return '';const [y,m]=v.split('-');return new Date(+y,+m-1,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}
const defs={
 invoices:[['client','Client','text'],['projectId','Project','projectSelect'],['date','Invoice Date','date'],['due','Due Date','date'],['amount','Invoice Total','number'],['paid','Amount Received Against Invoice (manual fallback)','number'],['notes','Notes','textarea']],
 transactions:[['date','Date','date'],['description','Description','text'],['type','Money Direction','select',['Income','Expense']],['category','Category','select',categories],['projectId','Project','projectSelect'],['amount','Amount','number'],['notes','Notes','textarea']],
 subscriptions:[['service','Software / Service','text'],['category','Category','text'],['billing','Billing Cycle','select',['Monthly','Quarterly','Yearly']],['next','Next Payment','date'],['amount','Payment Amount','number'],['active','Active?','select',['Yes','No']],['notes','Notes','textarea']],
 projects:[['name','Project / Client','text'],['fee','Agreed Project Fee','number'],['status','Project Status','select',['Planning','In Progress','On Hold','Completed','Cancelled']],['notes','Notes','textarea']]
};
export {KEY, seed, navItems, money, id, sum, subAnnual, finance, monthName, defs}
