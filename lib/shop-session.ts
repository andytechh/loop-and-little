import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
import type {NextRequest} from 'next/server';
import {json} from './request-body';

export async function getVerifiedShopUser(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(process.env.NEXT_PUBLIC_ENABLE_STORE_AUTH!=='true'||!url||!key)return {response:json({error:'Customer accounts are not enabled.'},404)} as const;
 const jar=await cookies();
 const client=createServerClient(url,key,{cookies:{getAll:()=>jar.getAll(),setAll:values=>values.forEach(({name,value,options})=>jar.set(name,value,options))}});
 const {data:{user},error}=await client.auth.getUser();
 if(error&&error.status&&error.status>=500)return {response:json({error:'Sign-in is temporarily unavailable.'},503)} as const;
 if(!user||error||!user.email_confirmed_at||user.is_anonymous)return {response:json({error:'Sign in with a verified customer account first.'},401)} as const;
 return {client,user} as const;
}

export function sameShopOrigin(req:NextRequest){
 let sameOrigin=false;
 try{
  const origin=new URL(req.headers.get('origin')??'');
  const site=req.headers.get('sec-fetch-site');
  const local=['127.0.0.1','localhost','[::1]'].includes(origin.hostname);
  sameOrigin=origin.host===req.headers.get('host')&&(!site||site==='same-origin')&&(origin.protocol==='https:'||(local&&origin.protocol==='http:'));
 }catch{}
 return sameOrigin;
}
