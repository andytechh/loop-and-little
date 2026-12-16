'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {money,type Product} from '../../lib/catalog';
import type {Customer} from '../../lib/demo-customers';
import {Customers,ListingFields,ProductPhoto} from './management';
import type {DemoQuote,Fulfillment} from '../../lib/demo-admin-data';
import type {TestOrder} from '../../lib/test-orders';

type Dashboard={products:Product[];orders:TestOrder[];quotes:DemoQuote[];customers:Customer[];connectedClay?:boolean};
const emptyDashboard:Dashboard={products:[],orders:[],quotes:[],customers:[]};
const stages:Fulfillment[]=['unfulfilled','packing','shipped','delivered'];
const names={unfulfilled:'Not packed',packing:'Packing',shipped:'Shipped',delivered:'Delivered'};
const plans={online:'Online',deposit:'Deposit + balance',cod:'Cash on delivery'};
const statusLabels={unpaid:'Unpaid',pending:'Pending','deposit-paid':'Deposit paid','cod-due':'COD due',paid:'Paid'};
const tabs=['Orders','Products','Custom requests','Customers'] as const;
const units=(value:FormDataEntryValue|null)=>Math.round(Number(value)*100);
const displayId=(value:string)=>value.slice(0,13).toUpperCase();
async function call(data?:object){
 const r=await fetch('/api/admin',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
 const j=await r.json();
 return {status:r.status,ok:r.ok,data:j};
}
export function Admin(){
 const [mode,setMode]=useState<'loading'|'login'|'admin'|'unavailable'>('loading');
 const [data,setData]=useState<Dashboard>(emptyDashboard);
 const [tab,setTab]=useState<(typeof tabs)[number]>('Orders');
 const [paidFilter,setPaidFilter]=useState('all');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 async function refresh(){
  try{
   const r=await call();
   if(r.status===401){setMode('login');return;}
   if(!r.ok)throw Error(r.data.error);
   setData(r.data);setMode('admin');
  }catch(e){setError(e instanceof Error?e.message:'Could not reach the admin preview.');setMode('unavailable');}
 }
 useEffect(()=>{void refresh();},[]);
 async function action(payload:object,notice:string){
  setBusy(true);setError('');setMessage('');
  try{
   const r=await call(payload);
   if(!r.ok){
    if(r.status===401 && !('password' in payload))setMode('login');
    throw new Error(r.data.error||'Could not save the change.');
   }
   if('products' in r.data)setData(r.data);
   if('password' in payload)await refresh();
   if((payload as {action?:string}).action==='logout'){setData(emptyDashboard);setMode('login');}
   if(notice)setMessage(notice+(r.data.previewMailCaptured?' Test email added to the customer inbox.':''));
   return true;
  }catch(e){setError(e instanceof Error?e.message:'Try again.');return false;}finally{setBusy(false);}
 }
 function login(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget);void action({action:'login',password:String(form.get('password')||'')},'');
 }
 return <main className="admin-shell">
  <div className="admin-top"><a href="/" className="brand">LOOP &amp; LITTLE</a><span className="admin-tag">Local test workspace</span></div>
  {error&&<p className="notice error mb-3" role="alert">{error}</p>}
  {message&&<p className="notice mb-3" role="status">{message}</p>}
  {mode==='loading'&&<p>Opening admin preview...</p>}
  {mode==='unavailable'&&<button className="btn secondary" onClick={refresh}>Try again</button>}
  {mode==='login'&&<form onSubmit={login} className="panel field-stack admin-login">
   <span className="eyebrow">Staff preview</span><h1>Admin sign-in</h1><p className="muted">Use the local preview password. This is separate from a customer account.</p>
   <label>Preview password<input name="password" type="password" required autoComplete="current-password" maxLength={160}/></label>
   <button disabled={busy} className="btn">{busy?'Signing in...':'Sign in'}</button>
  </form>}
  {mode==='admin'&&<>
   <header className="admin-heading row"><div className="heading"><span className="eyebrow">Store management</span><h1>Admin dashboard</h1><p className="muted">Sample orders and catalog changes only. Nothing is charged or shipped.</p></div><button className="btn secondary" disabled={busy} onClick={()=>void action({action:'logout'},'')}>Sign out</button></header>
   <div className="admin-stats">
    <div className="panel"><span>Test orders</span><strong>{data.orders.length}</strong></div>
    <div className="panel"><span>Visible listings</span><strong>{data.products.filter(x=>!x.is_hidden).length}</strong></div>
    <div className="panel"><span>New requests</span><strong>{data.quotes.filter(x=>x.state==='new').length}</strong></div>
   </div>
   <div className="chips" aria-label="Admin sections">{tabs.map(t=><button className="chip" key={t} aria-pressed={t===tab} onClick={()=>{setTab(t);setMessage('');setError('');}}>{t}</button>)}</div>
   {tab==='Orders'&&<section className="section-stack">
    <div className="row admin-section-top"><div><h2>Test orders</h2><p className="note">Review payment separately from fulfillment.</p></div><label>Payment filter<select value={paidFilter} onChange={e=>setPaidFilter(e.target.value)}><option value="all">All statuses</option><option value="paid">Paid</option><option value="cod-due">COD due</option><option value="pending">Pending</option><option value="deposit-paid">Deposit paid</option><option value="unpaid">Unpaid</option></select></label></div>
    {!data.orders.some(o=>paidFilter==='all'||o.status===paidFilter)&&<p className="panel muted">No test orders match this view.</p>}
    {data.orders.filter(o=>paidFilter==='all'||o.status===paidFilter).map(o=>{
     const stage=o.fulfillment??'unfulfilled',next=stages[stages.indexOf(stage)+1];
     const eligible=o.plan==='cod'||o.status==='paid';
     const advance=next==='packing'?'Start packing':next==='shipped'?'Mark shipped':'Mark delivered';
     return <article className="panel section-stack" key={o.id+':'+o.version}>
      <div className="row admin-section-top"><h3>{displayId(o.id)} <span className="note">/ {plans[o.plan]}</span></h3><span className="admin-tag">{statusLabels[o.status]} / {names[stage]}</span></div>
      <div className="admin-facts"><span>Total <strong>{money(o.total)}</strong></span><span>Paid <strong>{money(o.paid)}</strong></span><span>Due <strong>{money(o.total-o.paid)}</strong></span></div>
      {!!o.items?.length&&<ul className="admin-order-items">{o.items.map(i=><li key={i.slug}>{i.quantity} × {i.name} <span className="note">{money(i.quantity*i.price_centavos)}</span></li>)}</ul>}
      {eligible&&next&&<form className="admin-inline" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void action({action:'fulfillment',id:o.id,stage:next,tracking:String(form.get('tracking')||o.tracking||''),collect:false},'Test fulfillment updated.');}}>
       {(next==='shipped'||next==='delivered')&&<label>Test tracking reference<input name="tracking" defaultValue={o.tracking??''} required maxLength={60} pattern={'[A-Za-z0-9 \\-]*'}/></label>}
       <button className="btn secondary" disabled={busy}>{advance}</button>
      </form>}
      {!eligible&&<p className="note">Fulfillment unlocks after the full test payment.</p>}
      {o.plan==='cod'&&o.status==='cod-due'&&stage==='delivered'&&<div><button className="btn secondary" disabled={busy} onClick={()=>void action({action:'fulfillment',id:o.id,stage,tracking:o.tracking??'',collect:true},'Simulated COD marked collected.')}>Mark test COD collected</button></div>}
     </article>;
    })}
   </section>}
   {tab==='Products'&&<section className="section-stack"><div><h2>Sample listings</h2><p className="note">Changes affect only this local preview, not the Supabase catalog.</p></div>
    <details><summary>Add a product</summary><ListingFields busy={busy} action={action}/></details>
    <div className="admin-product-grid">{data.products.map(p=><article className="panel field-stack admin-listing" key={p.slug}>
     <ListingFields key={JSON.stringify([p.name,p.description,p.category,p.stock,p.price_centavos,p.is_hidden])} p={p} busy={busy} action={action}/>
     <ProductPhoto p={p} refresh={products=>setData(d=>({...d,products}))}/>
    </article>)}</div>
   </section>}
   {tab==='Customers'&&<Customers rows={data.customers} busy={busy} action={action}/>}
   {tab==='Custom requests'&&<section className="section-stack"><div><h2>Sample requests</h2><p className="note">{data.connectedClay?'Test requests and private photos are stored in Supabase. Mark a quote Quoted to show the price and lead time in the shopper’s test status. No email is sent.':'Quotes stay in this preview. Saving a quote does not notify the shopper.'}</p></div>
    {data.quotes.length===0&&<p className="panel muted">No sample requests yet. Send one from Custom Clay in this preview.</p>}
    {data.quotes.map(q=><form key={q.id+q.state+q.price_centavos+q.lead_days} className="panel field-stack" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action({action:'quote',id:q.id,state:f.get('state'),price_centavos:f.get('price')?units(f.get('price')):null,lead_days:f.get('lead')?Number(f.get('lead')):null},'Sample request updated.');}}>
     <div className="row admin-section-top"><h3>{displayId(q.id)}</h3><span className="admin-tag">{q.state}</span></div><p className="admin-idea">{q.idea}</p>
     {q.has_photo&&<a className="admin-photo" href={'/api/admin/media?quote='+q.id} target="_blank" rel="noreferrer"><img src={'/api/admin/media?quote='+q.id} alt="Custom request reference photo" loading="lazy"/><span className="note">Open reference photo</span></a>}
     <div className="admin-quote-fields"><label>Request status<select name="state" defaultValue={q.state}><option value="new">New</option><option value="reviewed">Reviewed</option><option value="quoted">Quoted</option><option value="closed">Closed</option></select></label>
     <label>Quote price (PHP)<input name="price" type="number" min="1" max="100000" step=".01" defaultValue={q.price_centavos===null?'':q.price_centavos/100}/></label>
     <label>Lead time (days)<input name="lead" type="number" min="1" max="365" step="1" defaultValue={q.lead_days??''}/></label></div>
     <div><button className="btn secondary" disabled={busy}>Save request</button></div>
    </form>)}
   </section>}
  </>}
 </main>;
}
