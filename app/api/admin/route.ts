import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {ADMIN_COOKIE,ADMIN_TTL,adminEnabled,hasAdminSession,isLocalMutation,localAdminHost,makeAdminSession,passwordMatches} from '../../../lib/admin-auth';
import {listTestOrders,saveListingDetails,setListing,updateFulfillment} from '../../../lib/demo-admin-data';
import {customers,createCustomer,customerState} from '../../../lib/demo-customers';
import {captureQuoteMail,ensureClayCustomer} from '../../../lib/preview-customer';
import {connectedClay,listClay,updateClay} from '../../../lib/clay-handoff';
import {readCatalog} from '../../../lib/supabase';
import {category,displayName,email,issue,price,slug,stock} from '../../../lib/validation';
import {bad,json,InputError,readJson} from '../../../lib/request-body';

export const runtime='nodejs';
const listing={slug,price_centavos:price,stock,is_hidden:z.boolean()};
const details=z.strictObject({name:displayName.min(2,'Enter a product name.'),category,description:z.string().trim().min(5,'Enter at least 5 characters for the description.').max(600)});
const schema=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('login'),password:z.string().min(1).max(160)}),
 z.strictObject({action:z.literal('logout')}),
 z.strictObject({action:z.literal('listing'),...listing,details:details.optional()}),
 z.strictObject({action:z.literal('create-listing'),...listing,details}),
 z.strictObject({action:z.literal('fulfillment'),id:z.string().regex(/^DEMO-[0-9a-f-]{36}$/),stage:z.enum(['unfulfilled','packing','shipped','delivered']),tracking:z.string().trim().max(60).regex(/^[A-Za-z0-9 -]*$/),collect:z.boolean().default(false)}),
 z.strictObject({action:z.literal('quote'),id:z.string().regex(/^QUOTE-[0-9a-f-]{36}$/),state:z.enum(['new','reviewed','quoted','closed']),price_centavos:price.nullable(),lead_days:z.number().int().min(1).max(365).nullable()}),
 z.strictObject({action:z.literal('customer-add'),name:displayName.min(2,'Enter the customer name.'),email:email.refine(v=>v.toLowerCase().endsWith('.test'),'Use a sample email ending in .test.')}),
 z.strictObject({action:z.literal('customer-status'),id:z.uuid(),state:z.enum(['active','suspended'])}),
]);
const error=(message:string,status:number)=>json({error:message},status);
const accessible=(req:NextRequest)=>adminEnabled()&&localAdminHost(req);
const signedIn=(req:NextRequest)=>hasAdminSession(req.cookies.get(ADMIN_COOKIE)?.value);
const statusCookie=(req:NextRequest,maxAge:number)=>({httpOnly:true,secure:req.nextUrl.protocol==='https:',sameSite:'strict' as const,maxAge,path:'/api/admin'});
let failures=0,resetAt=0;
async function dashboard(){
 ensureClayCustomer();
 const [catalog,quotes]=await Promise.all([readCatalog(true),listClay()]);
 return {products:catalog.products,orders:listTestOrders(),quotes,customers:customers(),connectedClay:connectedClay()};
}
export async function GET(req:NextRequest){
 if(!accessible(req))return error('Admin preview is not available.',404);
 if(!signedIn(req))return error('Sign in to view the dashboard.',401);
 try{return json(await dashboard());}catch{return error('The admin data is unavailable.',503);}
}
export async function POST(req:NextRequest){
 if(!accessible(req))return error('Admin preview is not available.',404);
 if(!isLocalMutation(req))return error('Open the preview on this Windows computer and submit the form again.',403);
 try{
  const parsed=schema.safeParse(await readJson(req,12000));
  if(!parsed.success)return error(issue(parsed.error,'Check the field values and try again.'),400);
  const a=parsed.data;
  if(a.action==='login'){
   if(Date.now()>=resetAt){failures=0;resetAt=Date.now()+60000;}
   if(failures>=8)return error('Too many attempts. Wait a minute and try again.',429);
   if(!passwordMatches(a.password)){failures++;return error('Incorrect preview password.',401);}
   failures=0;
   const r=json({ok:true});r.cookies.set(ADMIN_COOKIE,makeAdminSession(),statusCookie(req,ADMIN_TTL));return r;
  }
  if(a.action==='logout'){const r=json({ok:true});r.cookies.set(ADMIN_COOKIE,'',statusCookie(req,0));return r;}
  if(!signedIn(req))return error('Sign in to make changes.',401);
  let previewMailCaptured=false;
  if(a.action==='listing'||a.action==='create-listing'){
   const exists=(await readCatalog(true)).products.some(p=>p.slug===a.slug);
   if(a.action==='create-listing'&&exists)throw new InputError('Another listing already uses that link.',409);
   if(a.action==='listing'&&!exists)throw new InputError('Sample listing not found.',404);
   if(a.details)saveListingDetails({...a,...a.details},a.action==='create-listing');else setListing(a);
  }else if(a.action==='fulfillment'){
   const f=updateFulfillment(a.id,a.stage,a.tracking,a.collect);
   if(f)return error(f,409);
  }else if(a.action==='quote'){
   if(a.state==='quoted'&&(a.price_centavos===null||a.lead_days===null))throw new InputError('Add the quote price and lead time before marking it quoted.');
   if(!await updateClay(a.id,a.state,a.price_centavos,a.lead_days))throw new InputError('Sample request not found.',404);
   if(a.state==='quoted'&&a.price_centavos!==null&&a.lead_days!==null)previewMailCaptured=captureQuoteMail(a.id,a.price_centavos,a.lead_days);
  }else if(a.action==='customer-add'){
   createCustomer(a.name,a.email);
  }else{
   customerState(a.id,a.state);
  }
  return json({...await dashboard(),previewMailCaptured});
 }catch(e){return bad(e,'The admin change could not be saved.');}
}
