'use client';
import {useEffect,useState} from 'react';
import {money} from '../lib/catalog';

type Quote={id:string;description:string;state:'requested'|'quoted'|'accepted'|'declined'|'expired';total_centavos:number|null;deposit_centavos:number|null;lead_days:number|null;created_at:string};
const labels={requested:'Awaiting review',quoted:'Quote ready',accepted:'Accepted',declined:'Declined',expired:'Expired'};
const date=new Intl.DateTimeFormat('en-PH',{dateStyle:'medium',timeZone:'Asia/Manila'});
export function AccountQuotes(){
 const [quotes,setQuotes]=useState<Quote[]|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const pending=new AbortController();
  fetch('/api/account/quotes',{signal:pending.signal,cache:'no-store'})
   .then(async r=>{if(!r.ok)throw new Error();return r.json() as Promise<{quotes:Quote[]}>;})
   .then(({quotes})=>{if(!pending.signal.aborted)setQuotes(quotes);})
   .catch(()=>{if(!pending.signal.aborted)setFailed(true);});
  return ()=>pending.abort();
 },[attempt]);
 return <div className="section-stack">
  <h2>Your Custom Clay quotes</h2>
  {failed?<div role="alert" className="field-stack"><p>Couldn’t load your quotes.</p><button type="button" className="btn secondary" onClick={()=>{setFailed(false);setAttempt(n=>n+1);}}>Try again</button></div>
   :!quotes?<p className="note" role="status">Loading your quotes…</p>
   :quotes.length===0?<p className="muted">You haven’t requested a quote yet.</p>
   :<><ul className="list" aria-label="Custom Clay quote history">{quotes.map(q=><li className="panel section-stack min-w-0" key={q.id}>
    <div className="row flex-wrap"><strong>{labels[q.state]}</strong><time className="note" dateTime={q.created_at}>{date.format(new Date(q.created_at))}</time></div>
    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{q.description}</p>
    {q.total_centavos!==null&&<div className="row"><span>Quoted price</span><strong>{money(q.total_centavos)}</strong></div>}
    {q.deposit_centavos!==null&&<div className="row"><span>Deposit</span><span>{money(q.deposit_centavos)}</span></div>}
    {q.lead_days!==null&&<p className="note">Estimated lead time: {q.lead_days} {q.lead_days===1?'day':'days'}</p>}
   </li>)}</ul>{quotes.length===50&&<p className="note">Showing your 50 most recent requests.</p>}</>}
  <div><a className="btn" href="#custom">Request a Custom Clay quote</a></div>
 </div>;
}
