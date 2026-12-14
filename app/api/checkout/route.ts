import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {demoMode,readCatalog} from '../../../lib/supabase';
export const runtime='nodejs';
type TestOrder={id:string;plan:'online'|'cod'|'deposit';subtotal:number;shipping:number;total:number;paid:number;status:'unpaid'|'paid'|'pending'|'deposit-paid'|'cod-due';expires:number};
const request=z.discriminatedUnion('action',[
 z.object({action:z.literal('start'),plan:z.enum(['online','cod']),lines:z.array(z.object({slug:z.string().max(80),quantity:z.number().int().min(1).max(10)})).min(1).max(12),zone:z.enum(['metro','other'])}),
 z.object({action:z.literal('sample-quote')}),
 z.object({action:z.literal('payment'),token:z.string().max(2500),method:z.enum(['gcash','maya','card']),outcome:z.enum(['paid','pending','failed'])}),
]);
const signature=(value:string,key:string)=>createHmac('sha256',key).update(value).digest('base64url');
function encode(o:TestOrder,key:string){const s=Buffer.from(JSON.stringify(o)).toString('base64url');return s+'.'+signature(s,key);}
function decode(value:string,key:string):TestOrder|null{
 const [payload,mac,extra]=value.split('.');
 if(!payload||!mac||extra)return null;
 const expected=Buffer.from(signature(payload,key)),actual=Buffer.from(mac);
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;
 try{const o=JSON.parse(Buffer.from(payload,'base64url').toString()) as TestOrder;return o.expires>Date.now()?o:null;}catch{return null;}
}
const reply=(o:TestOrder,key:string)=>Response.json({order:o,token:encode(o,key)},{headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 const key=process.env.SHOP_DEMO_SIGNING_KEY;
 if(!demoMode()||!key||key.length<32)return Response.json({error:'Checkout is not enabled.'},{status:503});
 const suppliedOrigin=req.headers.get('origin');
 const site=req.headers.get('sec-fetch-site');
 let originAllowed=!suppliedOrigin;
 if(suppliedOrigin)try{
  const origin=new URL(suppliedOrigin);
  originAllowed=(origin.protocol==='https:'||origin.protocol==='http:')&&origin.host===req.headers.get('host');
 }catch{}
 if(!originAllowed||(site&&site!=='same-origin'&&site!=='none'))return Response.json({error:'Invalid origin.'},{status:403});
 const raw=await req.text();if(raw.length>4096)return Response.json({error:'Request too large.'},{status:413});
 let body;try{body=request.safeParse(JSON.parse(raw));}catch{return Response.json({error:'Invalid request.'},{status:400});}
 if(!body.success)return Response.json({error:'Invalid checkout details.'},{status:400});
 const a=body.data,id='DEMO-'+randomUUID().slice(0,8).toUpperCase(),expires=Date.now()+30*60*1000;
 if(a.action==='sample-quote')return reply({id,expires,plan:'deposit',subtotal:60000,shipping:6000,total:66000,paid:0,status:'unpaid'},key);
 if(a.action==='start'){
  if(a.plan==='cod'&&a.zone!=='metro')return Response.json({error:'Demo COD is only available for Metro Manila.'},{status:400});
  const {products}=await readCatalog();const lines=new Map<string,number>();let subtotal=0;
  a.lines.forEach(l=>lines.set(l.slug,(lines.get(l.slug)??0)+l.quantity));
  for(const [slug,qty] of lines){const p=products.find(x=>x.slug===slug);if(!p||qty>p.stock||qty>10)return Response.json({error:'An item is unavailable in that quantity.'},{status:409});subtotal+=p.price_centavos*qty;}
  const shipping=a.zone==='metro'?6000:12000;
  return reply({id,expires,plan:a.plan,subtotal,shipping,total:subtotal+shipping,paid:0,status:a.plan==='cod'?'cod-due':'unpaid'},key);
 }
 const o=decode(a.token,key);
 if(!o)return Response.json({error:'This test checkout expired. Please start again.'},{status:400});
 if(o.plan==='cod'||o.status==='paid')return Response.json({error:'No online payment is due.'},{status:409});
 // Simulation only. It never creates, modifies or fulfills a real order.
 if(a.outcome==='failed')return Response.json({error:'Test payment declined. You can try again.'},{status:402});
 if(a.outcome==='pending')return reply({...o,status:'pending'},key);
 const paid=o.plan==='deposit'&&o.paid===0?Math.ceil(o.subtotal/2):o.total;
 return reply({...o,paid,status:paid===o.total?'paid':'deposit-paid'},key);
}
