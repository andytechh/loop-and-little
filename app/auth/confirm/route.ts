import {createServerClient} from '@supabase/ssr';
import {NextResponse,type NextRequest} from 'next/server';

export async function GET(req:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 // A relative location keeps the browser on the exact host used to sign up
 // (for example localhost versus 127.0.0.1) and drops the one-time code.
 const result=new NextResponse(null,{status:303,headers:{
  Location:'/?auth=failed#sign-in',
  'Cache-Control':'no-store',
  'Referrer-Policy':'no-referrer'
 }});
 if(process.env.NEXT_PUBLIC_ENABLE_STORE_AUTH!=='true'||!url||!key)return result;
 const jar=new Map(req.cookies.getAll().map(({name,value})=>[name,value]));
 const client=createServerClient(url,key,{cookies:{
  getAll:()=>[...jar].map(([name,value])=>({name,value})),
  setAll:values=>values.forEach(({name,value,options})=>{jar.set(name,value);result.cookies.set(name,value,options);})
 }});
 const code=req.nextUrl.searchParams.get('code');
 const hash=req.nextUrl.searchParams.get('token_hash');
 const kind=req.nextUrl.searchParams.get('type');
 const recovery=req.nextUrl.searchParams.get('mode')==='recovery'||kind==='recovery';
 try{
  const response=code?await client.auth.exchangeCodeForSession(code)
   :hash&&(kind==='email'||kind==='signup'||kind==='recovery')?await client.auth.verifyOtp({token_hash:hash,type:kind}):null;
  if(response&&!response.error&&response.data.session)result.headers.set('Location',recovery?'/#reset-password':'/#account');
 }catch{}
 return result;
}
