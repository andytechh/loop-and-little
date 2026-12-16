import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {isLocalMutation,localAdminHost} from '../../../lib/admin-auth';
import {bad,json,readJson} from '../../../lib/request-body';
import {CUSTOMER_COOKIE,CUSTOMER_EMAIL,CUSTOMER_TTL,customerInbox,customerLogin,customerPreview,hasCustomer,newCustomerSession} from '../../../lib/preview-customer';

export const runtime='nodejs';
const schema=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('login'),email:z.string().trim().max(254),password:z.string().min(1).max(160)}),
 z.strictObject({action:z.literal('logout')}),
]);
const enabled=(req:NextRequest)=>customerPreview()&&localAdminHost(req);
const cookie=(req:NextRequest,maxAge:number)=>({httpOnly:true,secure:req.nextUrl.protocol==='https:',sameSite:'strict' as const,maxAge,path:'/'});
let failures=0,resetAt=0;

export async function GET(req:NextRequest){
 if(!enabled(req))return json({error:'Test inbox is not available.'},404);
 if(!hasCustomer(req))return json({error:'Sign in to see test emails.'},401);
 try{return json({email:CUSTOMER_EMAIL,messages:customerInbox()});}catch(e){return bad(e,'Could not load the test inbox.');}
}
export async function POST(req:NextRequest){
 if(!enabled(req))return json({error:'Test inbox is not available.'},404);
 if(!isLocalMutation(req))return json({error:'Use the local preview to sign in.'},403);
 try{
  const p=schema.safeParse(await readJson(req,2048));
  if(!p.success)return json({error:'Check your test sign-in details.'},400);
  if(p.data.action==='logout'){
   const r=json({ok:true});r.cookies.set(CUSTOMER_COOKIE,'',cookie(req,0));return r;
  }
  if(Date.now()>=resetAt){failures=0;resetAt=Date.now()+60000;}
  if(failures>=8)return json({error:'Too many attempts. Wait a minute and try again.'},429);
  if(!customerLogin(p.data.email,p.data.password)){failures++;return json({error:'Incorrect test email or password.'},401);}
  failures=0;
  const r=json({ok:true});r.cookies.set(CUSTOMER_COOKIE,newCustomerSession(),cookie(req,CUSTOMER_TTL));return r;
 }catch(e){return bad(e,'Could not sign in to the test inbox.');}
}
