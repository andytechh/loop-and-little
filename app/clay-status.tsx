'use client';
import {useEffect,useState} from 'react';
import {money} from '../lib/catalog';
type Quote={id:string;state:'new'|'reviewed'|'quoted'|'closed';price_centavos:number|null;lead_days:number|null};
const label={new:'Request received',reviewed:'Under review',quoted:'Your quote is ready',closed:'Request closed'};
const key='loop-clay-preview-receipt';
export function rememberClayReceipt(receipt:string){
 if(!/^[0-9a-f]{64}$/.test(receipt))return;
 try{sessionStorage.setItem(key,receipt);}catch{}
}
export function ClayStatus({newReceipt}:{newReceipt:string}){
 const [receipt,setReceipt]=useState(newReceipt),[quote,setQuote]=useState<Quote|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{try{setReceipt(newReceipt||sessionStorage.getItem(key)||'');}catch{}setQuote(null);setMessage('');},[newReceipt]);
 if(!receipt)return null;
 async function check(){
  setBusy(true);setMessage('');
  try{
   const r=await fetch('/api/custom-demo/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt})});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Could not load the quote.');
   setQuote(data.quote);
  }catch(e){setMessage(e instanceof Error?e.message:'Could not load the quote.');}finally{setBusy(false);}
 }
 return <section className="section-stack" aria-label="Your test quote">
  <h2>Your test quote</h2><p className="note">Keep this tab to check your quote later. This test doesn’t send emails or collect payment.</p>
  <div><button className="btn secondary" type="button" disabled={busy} onClick={()=>void check()}>{busy?'Checking...':'Check quote status'}</button></div>
  {message&&<p className="notice error" role="alert">{message}</p>}
  {quote&&<div role="status" className="notice"><strong>{label[quote.state]}</strong>{quote.state==='quoted'&&quote.price_centavos!==null&&quote.lead_days!==null&&<p>{money(quote.price_centavos)} for the piece. Estimated lead time: {quote.lead_days} {quote.lead_days===1?'day':'days'}.</p>}</div>}
 </section>;
}
