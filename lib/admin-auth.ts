import {createHmac,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import type {NextRequest} from 'next/server';

export const ADMIN_COOKIE='loop_demo_admin';
export const ADMIN_TTL=2*60*60;
export function adminEnabled(){
 return process.env.SHOP_DEMO_MODE==='true' &&
 process.env.SHOP_DEMO_ADMIN_ENABLED==='true' &&
 !process.env.VERCEL &&
 (process.env.SHOP_TEST_ORDER_BACKEND??'local')==='local' &&
 (process.env.SHOP_DEMO_ADMIN_PASSWORD?.length??0)>=18 &&
 (process.env.SHOP_DEMO_SIGNING_KEY?.length??0)>=32;
}
export function localAdminHost(req:NextRequest){
 return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.get('host')??'');
}
export function isLocalMutation(req:NextRequest,format:'json'|'multipart'='json'){
 if(!localAdminHost(req))return false;
 if(!(format==='json'?/^application\/json(?:\s*;|$)/i:/^multipart\/form-data\s*;/i).test(req.headers.get('content-type')??''))return false;
 try{
  const origin=new URL(req.headers.get('origin')??'');
  return ['http:','https:'].includes(origin.protocol)&&origin.host===req.headers.get('host')&&
   (!req.headers.get('sec-fetch-site')||req.headers.get('sec-fetch-site')==='same-origin');
 }catch{return false;}
}
const digest=(v:string)=>createHash('sha256').update(v).digest();
export function passwordMatches(password:string){
 return adminEnabled()&&timingSafeEqual(digest(password),digest(process.env.SHOP_DEMO_ADMIN_PASSWORD!));
}
function mac(v:string){
 const secret=createHmac('sha256',process.env.SHOP_DEMO_SIGNING_KEY!).update('admin-v1:'+process.env.SHOP_DEMO_ADMIN_PASSWORD).digest();
 return createHmac('sha256',secret).update(v).digest('base64url');
}
export function makeAdminSession(){
 const v=(Date.now()+ADMIN_TTL*1000)+'.'+randomBytes(24).toString('base64url');
 return v+'.'+mac(v);
}
export function hasAdminSession(value?:string){
 if(!adminEnabled()||!value||value.length>160)return false;
 const [expires,nonce,signature,extra]=value.split('.');
 if(extra||!signature||!nonce||!/^[0-9]+$/.test(expires)||Number(expires)<=Date.now())return false;
 const expected=Buffer.from(mac(expires+'.'+nonce)),actual=Buffer.from(signature);
 return expected.length===actual.length&&timingSafeEqual(expected,actual);
}
