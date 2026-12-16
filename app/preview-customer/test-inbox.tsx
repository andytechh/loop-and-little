'use client';
import {useEffect,useState,type FormEvent} from 'react';
type Message={quote_id:string;email:string;price_centavos:number;lead_days:number;subject:string;body:string;received_at:number};

export function TestInbox({email}:{email:string}){
 const [mode,setMode]=useState<'loading'|'login'|'inbox'>('loading');
 const [messages,setMessages]=useState<Message[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function refresh(){
  setError('');
  try{
   const r=await fetch('/api/preview-customer',{cache:'no-store'});
   if(r.status===401){setMode('login');return;}
   const d=await r.json();if(!r.ok)throw Error(d.error);
   setMessages(d.messages);setMode('inbox');
  }catch(e){setError(e instanceof Error?e.message:'Could not open the inbox.');setMode('login');}
 }
 useEffect(()=>{void refresh();},[]);
 async function action(payload:object){
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/preview-customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   if(!r.ok){const d=await r.json();throw Error(d.error);}
   await refresh();
  }catch(e){setError(e instanceof Error?e.message:'Try again.');}finally{setBusy(false);}
 }
 function login(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const d=new FormData(e.currentTarget);
  void action({action:'login',email:d.get('email'),password:d.get('password')});
 }
 return <main className="narrow section-stack">
  <a className="brand" href="/">LOOP &amp; LITTLE</a>
  <div><span className="eyebrow">Local delivery preview</span><h1>{mode==='inbox'?'Test customer inbox':'Test customer sign-in'}</h1><p className="note">Messages stay on this laptop. No external email is sent.</p></div>
  {error&&<p className="notice error" role="alert">{error}</p>}
  {mode==='loading'&&<p>Opening test inbox...</p>}
  {mode==='login'&&<form className="panel field-stack" onSubmit={login}>
   <label>Test email<input name="email" type="email" defaultValue={email} required maxLength={254} autoComplete="username"/></label>
   <label>Test customer password<input name="password" type="password" required maxLength={160} autoComplete="current-password"/></label>
   <button className="btn" disabled={busy}>Sign in</button>
  </form>}
  {mode==='inbox'&&<>
   <p>{email}</p><div className="actions"><a className="btn" href="/#custom">Request a Custom Clay quote</a><button className="btn secondary" disabled={busy} onClick={()=>void refresh()}>Refresh inbox</button><button className="btn secondary" disabled={busy} onClick={()=>void action({action:'logout'})}>Sign out</button></div>
   {!messages.length&&<p className="panel muted">No test emails yet.</p>}
   {messages.map(m=><article className="panel section-stack" key={m.quote_id+':'+m.price_centavos+':'+m.lead_days}>
    <h2>{m.subject}</h2><p className="note">From: Loop &amp; Little preview &lt;quotes@example.test&gt;<br/>To: {m.email}<br/>{new Date(m.received_at).toLocaleString()}</p>
    <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{m.body}</p>
   </article>)}
  </>}
 </main>;
}
