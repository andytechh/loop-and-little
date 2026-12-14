'use client';
import {useState,type FormEvent} from 'react';
import type {Product} from '../../lib/catalog';
import type {Customer} from '../../lib/demo-customers';
import {acceptImage,imageError} from '../../lib/validation';

type Act=(payload:object,notice:string)=>Promise<boolean>;
const classes='panel field-stack';
const options=<><option value="small">Small Hirono</option><option value="large">Large Hirono</option><option value="random">Random Designs</option></>;

export function ListingFields({p,busy,action}:{p?:Product;busy:boolean;action:Act}){
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,v=new FormData(form);
  const success=await action({action:p?'listing':'create-listing',slug:p?.slug??String(v.get('slug')).trim(),price_centavos:Math.round(Number(v.get('price'))*100),stock:Number(v.get('stock')),is_hidden:v.has('hidden'),details:{name:v.get('name'),category:v.get('category'),description:v.get('description')}},p?'Sample listing updated.':'Sample listing created.');
  if(success&&!p)form.reset();
 }
 return <form className={p?'field-stack':classes} onSubmit={submit}>
  <h3>{p?.name??'Add a listing'}</h3>
  {!p&&<label>Listing link<input name="slug" placeholder="lavender-cat" required maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Lowercase letters, numbers and single hyphens"/></label>}
  <label>Product name<input name="name" required minLength={2} maxLength={80} defaultValue={p?.name}/></label>
  <label>Category<select name="category" defaultValue={p?.category??'random'}>{options}</select></label>
  <label>Description<textarea name="description" required minLength={5} maxLength={600} rows={3} defaultValue={p?.description}/></label>
  <div className="admin-quote-fields"><label>Price (PHP)<input name="price" type="number" min="1" max="100000" step=".01" required defaultValue={p?p.price_centavos/100:undefined}/></label>
  <label>Stock<input name="stock" type="number" min="0" max="10000" step="1" required defaultValue={p?.stock??0}/></label></div>
  <label className="admin-check"><input name="hidden" type="checkbox" defaultChecked={p?.is_hidden??true}/> Hide listing</label>
  <button className="btn secondary" disabled={busy}>{p?'Save listing':'Add listing'}</button>
 </form>;
}

export function ProductPhoto({p,refresh}:{p:Product;refresh:(products:Product[])=>void}){
 const [working,setWorking]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(''),[version,setVersion]=useState(0);
 async function send(form:FormData){
  setError('');setStatus('');setWorking(true);
  try{
   const r=await fetch('/api/admin/media',{method:'POST',body:form});
   const j=await r.json();
   if(!r.ok)throw Error(j.error??'Could not save the photo.');
   setVersion(v=>v+1);refresh(j.products);
   setStatus(form.get('action')==='remove'?'Product photo removed.':'Product photo uploaded.');
   return true;
  }catch(e){setError(e instanceof Error?e.message:'Could not save the photo.');return false;}finally{setWorking(false);}
 }
 async function upload(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,data=new FormData(form),file=data.get('photo');
  const invalid=file instanceof File?imageError(file):'Choose a photo.';
  if(invalid){setError(invalid);return;}
  data.set('action','upload');data.set('slug',p.slug);
  if(await send(data))form.reset();
 }
 function remove(){
  const form=new FormData();form.set('action','remove');form.set('slug',p.slug);void send(form);
 }
 return <div className="field-stack admin-photo">
  {p.photo&&<a href={'/api/admin/media?product='+p.slug} target="_blank" rel="noreferrer"><img src={'/api/admin/media?product='+p.slug+'&v='+version} alt={'Product photo: '+p.name} loading="lazy"/></a>}
  {error&&<p className="notice error" role="alert">{error}</p>}{status&&<p className="notice" role="status">{status}</p>}
  <form className="field-stack" onSubmit={upload}>
   <label>Product photo<input name="photo" type="file" accept={acceptImage} required/></label>
   <p className="note">JPG, PNG or WebP, up to 4 MB. Visible on the shop when the listing is shown.</p>
   <div className="admin-actions"><button className="btn secondary" disabled={working}>{p.photo?'Replace photo':'Upload photo'}</button>{p.photo&&<button className="btn link" type="button" disabled={working} onClick={remove}>Remove photo</button>}</div>
  </form>
 </div>;
}

export function Customers({rows,busy,action}:{rows:Customer[];busy:boolean;action:Act}){
 const [query,setQuery]=useState(''),[state,setState]=useState('all'),[selected,setSelected]=useState<Customer|null>(null);
 const matching=rows.filter(c=>(state==='all'||c.state===state)&&[c.name,c.email].some(s=>s.toLowerCase().includes(query.trim().toLowerCase())));
 async function add(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,data=new FormData(form);
  if(await action({action:'customer-add',name:data.get('name'),email:data.get('email')},'Sample customer added.'))form.reset();
 }
 return <section className="section-stack">
  <div><h2>Customers</h2><p className="note">Sample records only. No real accounts, passwords or emails are accessed.</p></div>
  <form className={classes} onSubmit={add}><h3>Add a sample customer</h3>
   <div className="admin-quote-fields"><label>Customer name<input name="name" required minLength={2} maxLength={80}/></label>
   <label>Sample email<input name="email" type="email" required maxLength={254} placeholder="name@example.test"/></label></div>
   <div><button className="btn secondary" disabled={busy}>Add customer</button></div>
  </form>
  <div className="admin-quote-fields"><label>Search customers<input type="search" maxLength={254} value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <label>Account status<select value={state} onChange={e=>setState(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label></div>
  {!matching.length&&<p className="panel muted">No customers match this view.</p>}
  {matching.map(c=><article key={c.id} className="panel section-stack">
   <div className="admin-section-top row"><div className="admin-break"><h3>{c.name}</h3><p className="note">{c.email}</p></div><span className="admin-tag">{c.state==='active'?'Active':'Suspended'}</span></div>
   {selected?.id===c.id?<div className="field-stack"><p className="note">{c.state==='active'?'Suspend':'Reactivate'} this sample customer?</p><div className="admin-actions"><button className="btn secondary" disabled={busy} onClick={async()=>{if(await action({action:'customer-status',id:c.id,state:c.state==='active'?'suspended':'active'},c.state==='active'?'Sample customer suspended.':'Sample customer reactivated.'))setSelected(null);}}>Confirm</button><button className="btn link" disabled={busy} onClick={()=>setSelected(null)}>Cancel</button></div></div>:
   <div><button className="btn secondary" disabled={busy} onClick={()=>setSelected(c)}>{c.state==='active'?'Suspend':'Reactivate'}</button></div>}
  </article>)}
 </section>;
}
