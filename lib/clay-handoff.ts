import {createHash,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {addDemoQuote,listDemoQuotes,updateDemoQuote,type DemoQuote,type QuoteState} from './demo-admin-data';
import {getPhoto} from './demo-media';
import {InputError} from './request-body';
import {price} from './validation';

const secret=/^[0-9a-f]{64}$/;
const state=z.enum(['new','reviewed','quoted','closed']);
const fields={id:z.uuid(),state,price_centavos:price.nullable(),lead_days:z.number().int().min(1).max(365).nullable()};
const row=z.object({...fields,idea:z.string().max(2000),created_at:z.iso.datetime({offset:true}),has_photo:z.boolean()});
export const receiptSchema=z.string().regex(secret);
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const connectedClay=()=>process.env.SHOP_TEST_CLAY_BACKEND==='supabase';
const full=(id:string)=>'QUOTE-'+id;
async function bridge(action:string,args:Record<string,unknown>={}){
 const key=process.env.SHOP_TEST_CLAY_TOKEN,url=process.env.NEXT_PUBLIC_SUPABASE_URL,api=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!key||!secret.test(key)||!url||!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)||!api||process.env.VERCEL)throw new Error('Local Supabase quote preview not configured.');
 const r=await fetch(new URL('/functions/v1/test-clay-bridge',url),{method:'POST',headers:{'Content-Type':'application/json','X-Loop-Preview-Token':key,apikey:api},body:JSON.stringify({action,...args}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok&&r.status!==404)throw new Error('Supabase quote preview unavailable.');
 return r;
}
export async function submitClay(idea:string,photo?:Buffer){
 if(!connectedClay()){
  const q=addDemoQuote(idea,photo);return q?{id:q.id}:null;
 }
 if(photo&&photo.length>1048576)throw new InputError('This photo is still too large after processing. Try a smaller image.',413);
 const receipt=randomBytes(32).toString('hex');
 const r=await bridge('submit',{idea,receipt_hash:hash(receipt),image:photo?.toString('base64')??null});
 if(!r.ok)throw new Error('Quote bridge unavailable.');
 const created=z.object({id:z.uuid()}).parse(await r.json());
 return {id:full(created.id),receipt};
}
export async function listClay():Promise<DemoQuote[]>{
 if(!connectedClay())return listDemoQuotes();
 const r=await bridge('list');if(!r.ok)throw new Error('Quote bridge unavailable.');
 const {quotes}=z.object({quotes:z.array(row).max(100)}).parse(await r.json());
 return quotes.map(q=>({...q,id:full(q.id),created_at:Date.parse(q.created_at)}));
}
export async function updateClay(id:string,state:QuoteState,price:number|null,lead:number|null){
 if(!connectedClay())return updateDemoQuote(id,state,price,lead);
 return (await bridge('update',{id:id.slice(6),state,price_centavos:price,lead_days:lead})).ok;
}
export async function clayPhoto(id:string){
 if(!connectedClay())return getPhoto('quote',id);
 const r=await bridge('photo',{id:id.slice(6)});
 if(!r.ok)return undefined;
 if(r.headers.get('content-type')!=='image/webp')throw new Error('Invalid quote image.');
 const bytes=await r.arrayBuffer();
 if(!bytes.byteLength||bytes.byteLength>1048576)throw new Error('Invalid quote image.');
 return new Uint8Array(bytes);
}
export async function clayStatus(receipt:string){
 if(!connectedClay())return null;
 const r=await bridge('status',{receipt_hash:hash(receipt)});
 if(!r.ok)return null;
 const q=z.object(fields).parse(await r.json());
 return {...q,id:full(q.id)};
}
