import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import type {NextRequest} from 'next/server';
import {adminEnabled,localAdminHost} from './admin-auth';
import {withLocalTestDb} from './test-orders';
import {money} from './catalog';

export const CUSTOMER_EMAIL='clay-preview@example.test';
export const CUSTOMER_COOKIE='loop_preview_customer_v1';
export const CUSTOMER_TTL=2*60*60;
const digest=(v:string)=>createHash('sha256').update(v).digest();
const customerId='00000000-0000-4000-8000-000000000003';
export function ensureClayCustomer(){
 if(!customerPreview())return false;
 return withLocalTestDb(db=>{
  db.prepare("INSERT OR IGNORE INTO test_customers(id,name,email,state,created_at) VALUES(?,?,?,'active',?)").run(customerId,'Clay Preview Customer',CUSTOMER_EMAIL,Date.now());
  return db.prepare('SELECT state FROM test_customers WHERE id=? AND email=?').get(customerId,CUSTOMER_EMAIL)?.state==='active';
 });
}
const configured=()=>process.env.SHOP_TEST_CUSTOMER_PASSWORD??'';
export const customerPreview=()=>adminEnabled()&&/^[a-f0-9]{48}$/.test(configured());
function mac(value:string){
 return createHmac('sha256',configured()).update('loop-customer-v1:'+value).digest('base64url');
}
export function customerLogin(email:string,password:string){
 return customerPreview()&&email.toLowerCase()===CUSTOMER_EMAIL&&timingSafeEqual(digest(password),digest(configured()))&&ensureClayCustomer();
}
export function newCustomerSession(){
 const value=(Date.now()+CUSTOMER_TTL*1000)+'.'+randomBytes(24).toString('base64url');
 return value+'.'+mac(value);
}
export function hasCustomer(req:NextRequest){
 if(!customerPreview()||!localAdminHost(req))return false;
 const token=req.cookies.get(CUSTOMER_COOKIE)?.value??'';
 const parts=token.split('.');
 if(parts.length!==3||!/^\d{13}$/.test(parts[0])||!/^[-\w]{32}$/.test(parts[1])||!/^[-\w]{43}$/.test(parts[2])||Number(parts[0])<=Date.now())return false;
 return timingSafeEqual(digest(mac(parts[0]+'.'+parts[1])),digest(parts[2]))&&ensureClayCustomer();
}
export function bindPreviewQuote(id:string){
 withLocalTestDb(db=>db.prepare('INSERT OR IGNORE INTO preview_clay_mail_recipients(quote_id,email) VALUES (?,?)').run(id,CUSTOMER_EMAIL));
}
export function captureQuoteMail(id:string,price:number,lead:number){
 if(!customerPreview())return false;
 return withLocalTestDb(db=>{
  const recipient=db.prepare('SELECT email FROM preview_clay_mail_recipients WHERE quote_id = ?').get(id)?.email;
  if(recipient!==CUSTOMER_EMAIL)return false;
  const subject='Your Loop & Little Custom Clay quote';
  const content=['Hi Clay Preview Customer,','Your Custom Clay quote is ready.','Reference: '+id,'Price for the piece: '+money(price),'Estimated lead time: '+lead+(lead===1?' day':' days'),'This is a preview. No payment is due.'].join('\n\n');
  return Number(db.prepare('INSERT OR IGNORE INTO preview_clay_mail(quote_id,email,price_centavos,lead_days,subject,body,received_at) VALUES (?,?,?,?,?,?,?)').run(id,recipient,price,lead,subject,content,Date.now()).changes)===1;
 });
}
export function customerInbox(){
 return withLocalTestDb(db=>db.prepare('SELECT quote_id,email,price_centavos,lead_days,subject,body,received_at FROM preview_clay_mail WHERE email=? ORDER BY received_at DESC LIMIT 50').all(CUSTOMER_EMAIL));
}
