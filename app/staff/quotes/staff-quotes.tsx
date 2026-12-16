'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {money} from '../../../lib/catalog';

type Terms={id:string;description:string;state:'requested'|'quoted';revision:number;total_centavos:number|null;deposit_centavos:number|null;lead_days:number|null;created_at:string};
type List={quotes:Terms[];access:'loading'|'ready'|'guest'|'denied'|'failed'};
const date=new Intl.DateTimeFormat('en-PH',{dateStyle:'medium',timeZone:'Asia/Manila'});
const amount=(value:number|null)=>value===null?'':(value/100).toFixed(2);
function centavos(value:FormDataEntryValue|null){
 if(typeof value!=='string'||!/^\d{1,6}(?:\.\d{1,2})?$/.test(value.trim()))return NaN;
 const [pesos,fraction='']=value.trim().split('.');
 return Number(pesos)*100+Number(fraction.padEnd(2,'0'));
}

function QuoteForm({quote,onSaved,onReload}:{quote:Terms;onSaved:()=>void;onReload:()=>void}){
 const [pending,setPending]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');
  const values=new FormData(e.currentTarget),total=centavos(values.get('total')),deposit=values.get('deposit')===''?null:centavos(values.get('deposit')),lead=Number(values.get('lead'));
  if(!Number.isSafeInteger(total)||total<100||total>10000000||(deposit!==null&&(!Number.isSafeInteger(deposit)||deposit<100||deposit>total))||!Number.isInteger(lead)||lead<1||lead>365){
   setError('Use a price from ₱1 to ₱100,000, an optional deposit no greater than the price, and 1–365 days.');return;
  }
  setPending(true);
  try{
   const response=await fetch('/api/staff/quotes',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:quote.id,revision:quote.revision,total_centavos:total,deposit_centavos:deposit,lead_days:lead})});
   if(!response.ok){
    if(response.status===409)setStale(true);
    const p=await response.json();throw new Error(p.error||'Could not publish this quote.');
   }
   onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Could not publish this quote.');}
  finally{setPending(false);}
 }
 return <article className="panel section-stack min-w-0">
  <div className="row flex-wrap"><strong>{quote.state==='quoted'?'Published':'Awaiting review'}</strong><time className="note" dateTime={quote.created_at}>{date.format(new Date(quote.created_at))}</time></div>
  <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{quote.description}</p>
  {quote.state==='quoted'&&quote.total_centavos!==null&&<p className="note">Current quote: {money(quote.total_centavos)}</p>}
  <form className="field-stack" onSubmit={save}>
   <div className="field-row">
    <label>Quote price (PHP)<input type="number" inputMode="decimal" name="total" min="1" max="100000" step="0.01" defaultValue={amount(quote.total_centavos)} required/></label>
    <label>Deposit (PHP, optional)<input type="number" inputMode="decimal" name="deposit" min="1" max="100000" step="0.01" defaultValue={amount(quote.deposit_centavos)}/></label>
   </div>
   <label>Lead time (days)<input type="number" inputMode="numeric" name="lead" min="1" max="365" defaultValue={quote.lead_days??''} required/></label>
   {error&&<p className="notice error" role="alert">{error}</p>}
   <div>{stale?<button className="btn secondary" type="button" onClick={onReload}>Refresh requests</button>:<button className="btn" disabled={pending}>{pending?'Publishing…':quote.state==='quoted'?'Update quote':'Publish quote'}</button>}</div>
  </form>
 </article>;
}

const blank:List={quotes:[],access:'loading'};
export function StaffQuotes(){
 const [state,setState]=useState<'requested'|'quoted'>('requested'),[data,setData]=useState<List>(blank),[revision,setRevision]=useState(0),[saved,setSaved]=useState(false);
 const reload=()=>{setData(blank);setRevision(n=>n+1);};
 useEffect(()=>{
  const token=new AbortController();
  fetch('/api/staff/quotes?state='+state,{signal:token.signal,cache:'no-store'}).then(async r=>{
   if(token.signal.aborted)return;
   if(r.status===401){setData({quotes:[],access:'guest'});return;}
   if(r.status===403){setData({quotes:[],access:'denied'});return;}
   if(!r.ok)throw new Error();
   const {quotes}=await r.json() as {quotes:Terms[]};
   if(!token.signal.aborted)setData({quotes,access:'ready'});
  }).catch(()=>{if(!token.signal.aborted)setData({quotes:[],access:'failed'});});
  return ()=>token.abort();
 },[state,revision]);
 if(data.access==='guest')return <div className="panel section-stack"><h2>Staff sign-in required</h2><div><a className="btn" href="/#sign-in?next=staff-quotes">Sign in to continue</a></div></div>;
 if(data.access==='denied')return <div className="panel section-stack"><h2>Staff access required</h2><p>This account is not approved to manage quotes.</p><div><a className="btn secondary" href="/#account">Back to account</a></div></div>;
 if(data.access==='failed')return <div className="panel section-stack"><p role="alert">Could not load the staff requests.</p><div><button className="btn secondary" onClick={reload}>Try again</button></div></div>;
 return <section className="section-stack" aria-label="Staff quote list">
  <div className="chips" aria-label="Filter quote requests">
   {(['requested','quoted'] as const).map(key=><button key={key} className="chip" type="button" aria-pressed={state===key} onClick={()=>{if(state!==key){setSaved(false);setData(blank);setState(key);}}}>{key==='requested'?'Awaiting review':'Published'}</button>)}
  </div>
  {saved&&<p role="status" className="notice">Quote saved. The customer can see it in their account.</p>}
  {data.access==='loading'?<p role="status">Loading requests…</p>:data.quotes.length===0?<p className="muted">{state==='requested'?'No requests awaiting review.':'No published quotes yet.'}</p>:<div className="section-stack">{data.quotes.map(q=><QuoteForm key={q.id+':'+q.revision} quote={q} onSaved={()=>{setSaved(true);reload();}} onReload={reload}/>)}</div>}
  {data.quotes.length===100&&<p className="note">Showing the 100 most recent requests in this status.</p>}
 </section>;
}
