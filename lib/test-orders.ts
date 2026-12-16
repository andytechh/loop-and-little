import {mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createClient} from '@supabase/supabase-js';

export type Status='unpaid'|'paid'|'pending'|'deposit-paid'|'cod-due';
export type TestOrder={id:string;plan:'online'|'cod'|'deposit';subtotal:number;shipping:number;total:number;paid:number;status:Status;expires:number;version:number;fulfillment?:'unfulfilled'|'packing'|'shipped'|'delivered';tracking?:string;items?:{name:string;slug:string;quantity:number;price_centavos:number}[]};
export interface CheckoutStore {
 create(order:TestOrder):Promise<void>;
 get(id:string):Promise<TestOrder|null>;
 update(order:TestOrder,priorVersion:number):Promise<boolean>;
}

export function withLocalTestDb<T>(fn:(db:DatabaseSync)=>T):T {
 const path=resolve(/* turbopackIgnore: true */ process.env.SHOP_TEST_ORDER_FILE||'.loop-test/orders.sqlite');
  mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path);
  try {
   db.exec("PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS test_checkouts (id text primary key, revision integer not null, state text not null, expires integer not null); CREATE TABLE IF NOT EXISTS test_catalog_overrides (slug text primary key, price_centavos integer not null, stock integer not null, is_hidden integer not null); CREATE TABLE IF NOT EXISTS test_custom_quotes (id text primary key, idea text not null, state text not null, created_at integer not null, price_centavos integer, lead_days integer); CREATE TABLE IF NOT EXISTS test_media (kind text not null, owner_id text not null, bytes blob not null, PRIMARY KEY(kind,owner_id)); CREATE TABLE IF NOT EXISTS test_listings (slug text primary key, name text not null, category text not null, description text not null); CREATE TABLE IF NOT EXISTS test_customers (email text primary key COLLATE NOCASE, name text not null, state text not null, created_at integer not null, id text not null unique); CREATE TABLE IF NOT EXISTS preview_clay_mail_recipients (quote_id text primary key, email text not null); CREATE TABLE IF NOT EXISTS preview_clay_mail (quote_id text not null, email text not null, price_centavos integer not null, lead_days integer not null, subject text not null, body text not null, received_at integer not null, PRIMARY KEY (quote_id,price_centavos,lead_days));");
   return fn(db);
  } finally {db.close();}
}

function localStore():CheckoutStore {
 const run=withLocalTestDb;
 return {
  async create(o){run(db=>db.prepare('INSERT INTO test_checkouts(id,revision,state,expires) VALUES(?,?,?,?)').run(o.id,o.version,JSON.stringify(o),o.expires));},
  async get(id){return run(db=>{const row=db.prepare('SELECT state FROM test_checkouts WHERE id=? AND expires>?').get(id,Date.now());return row?JSON.parse(String(row.state)) as TestOrder:null;});},
  async update(o,v){return run(db=>Number(db.prepare('UPDATE test_checkouts SET revision=?, state=? WHERE id=? AND revision=? AND expires>?').run(o.version,JSON.stringify(o),o.id,v,Date.now()).changes)===1);},
 };
}

function supabaseStore():CheckoutStore {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;
 if(!url||!key?.startsWith('sb_secret_'))throw new Error('Supabase test order persistence is not configured.');
 const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const table='store_test_checkouts';
 return {
  async create(o){const result=await sb.from(table).insert({id:o.id,revision:o.version,state:o,expires_at:new Date(o.expires).toISOString()});if(result.error)throw new Error('Could not store test checkout.');},
  async get(id){const r=await sb.from(table).select('state').eq('id',id).gt('expires_at',new Date().toISOString()).maybeSingle();if(r.error)throw new Error('Could not read test checkout.');return r.data?.state as TestOrder||null;},
  async update(o,v){const r=await sb.from(table).update({revision:o.version,state:o}).eq('id',o.id).eq('revision',v).gt('expires_at',new Date().toISOString()).select('id');if(r.error)throw new Error('Could not update test checkout.');return r.data.length===1;},
 };
}

export function checkoutStore():CheckoutStore {
 const mode=process.env.SHOP_TEST_ORDER_BACKEND||'local';
 if(mode==='supabase')return supabaseStore();
 if(mode!=='local'||process.env.VERCEL)throw new Error('Hosted previews require durable test-order storage.');
 return localStore();
}
