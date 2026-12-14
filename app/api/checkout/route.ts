import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {demoMode,readCatalog} from '../../../lib/supabase';
import {checkoutStore,type TestOrder} from '../../../lib/test-orders';
import {bad,readJson} from '../../../lib/request-body';
import {slug,zone} from '../../../lib/validation';
export const runtime='nodejs';
type Token={id:string;version:number;expires:number};
const request=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('start'),plan:z.enum(['online','cod']),lines:z.array(z.strictObject({slug,quantity:z.number().int().min(1).max(10)})).min(1).max(12),zone}),
 z.strictObject({action:z.literal('sample-quote')}),
 z.strictObject({action:z.literal('status'),token:z.string().min(1).max(512)}),
 z.strictObject({action:z.literal('payment'),token:z.string().min(1).max(512),method:z.enum(['gcash','maya','card']),outcome:z.enum(['paid','pending','failed'])}),
]);
const signature=(value:string,key:string)=>createHmac('sha256',key).update(value).digest('base64url');
function encode({id,version,expires}:Token,key:string){const s=Buffer.from(JSON.stringify({id,version,expires})).toString('base64url');return s+'.'+signature(s,key);}
function decode(value:string,key:string):Token|null{
 const [payload,mac,extra]=value.split('.');
 if(!payload||!mac||extra)return null;
 const expected=Buffer.from(signature(payload,key)),actual=Buffer.from(mac);
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;
 try{const o=JSON.parse(Buffer.from(payload,'base64url').toString()) as Token;return o.expires>Date.now()?o:null;}catch{return null;}
}
const headers={'Cache-Control':'no-store'};
const reply=(o:TestOrder,key:string)=>Response.json({order:o,token:encode(o,key)},{headers});
const error=(message:string,status:number)=>Response.json({error:message},{status,headers});
export async function POST(req:Request){
 const key=process.env.SHOP_DEMO_SIGNING_KEY;
 if(!demoMode()||!key||key.length<32)return error('Checkout is not enabled.',503);
 const suppliedOrigin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site');
 let originAllowed=!suppliedOrigin;
 if(suppliedOrigin)try{
  const origin=new URL(suppliedOrigin);
  originAllowed=(origin.protocol==='https:'||origin.protocol==='http:')&&origin.host===req.headers.get('host');
 }catch{}
 if(!originAllowed||(site&&site!=='same-origin'&&site!=='none'))return error('Invalid origin.',403);
 let body;try{body=request.safeParse(await readJson(req,4096));}catch(e){return bad(e,'Could not read the checkout request.');}
 if(!body.success)return error('Invalid checkout details.',400);
 const a=body.data,id='DEMO-'+randomUUID(),expires=Date.now()+30*60*1000;
 try{
  const orders=checkoutStore();
  if(a.action==='sample-quote'){
   const o:TestOrder={id,expires,version:0,plan:'deposit',subtotal:60000,shipping:6000,total:66000,paid:0,status:'unpaid'};
   await orders.create(o);return reply(o,key);
  }
  if(a.action==='start'){
   if(a.plan==='cod'&&a.zone!=='metro')return error('Demo COD is only available for Metro Manila.',400);
   const {products}=await readCatalog();const lines=new Map<string,number>();let subtotal=0;
   const items:{name:string;slug:string;quantity:number;price_centavos:number}[]=[];
   a.lines.forEach(l=>lines.set(l.slug,(lines.get(l.slug)??0)+l.quantity));
   for(const [slug,qty] of lines){const p=products.find(x=>x.slug===slug);if(!p||qty>p.stock||qty>10)return error('An item is unavailable in that quantity.',409);subtotal+=p.price_centavos*qty;items.push({name:p.name,slug:p.slug,quantity:qty,price_centavos:p.price_centavos});}
   const shipping=a.zone==='metro'?6000:12000;
   const o:TestOrder={id,expires,version:0,plan:a.plan,items,subtotal,shipping,total:subtotal+shipping,paid:0,status:a.plan==='cod'?'cod-due':'unpaid'};
   await orders.create(o);return reply(o,key);
  }
  const ticket=decode(a.token,key);
  if(!ticket)return error('This test checkout expired. Please start again.',400);
  const o=await orders.get(ticket.id);
  if(!o)return error('This test checkout could not be found.',404);
  if(a.action==='status')return reply(o,key);
  if(ticket.version!==o.version)return error('The test order changed. Reload to see its current status.',409);
  if(o.plan==='cod'||o.status==='paid')return error('No online payment is due.',409);
  // Simulation only. It never charges money or fulfills an order.
  if(a.outcome==='failed')return error('Test payment declined. You can try again.',402);
  const paid=a.outcome==='pending'?o.paid:o.plan==='deposit'&&o.paid===0?Math.ceil(o.subtotal/2):o.total;
  const next:TestOrder={...o,paid,version:o.version+1,status:a.outcome==='pending'?'pending':paid===o.total?'paid':'deposit-paid'};
  if(!await orders.update(next,o.version))return error('The test order changed. Reload to see its current status.',409);
  return reply(next,key);
 }catch{return error('Test order storage is unavailable. No payment was taken.',503);}
}
