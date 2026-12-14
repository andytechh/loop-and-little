import {randomUUID} from 'node:crypto';
import {withLocalTestDb,type TestOrder} from './test-orders';
import type {Product} from './catalog';
import {savePhoto} from './demo-media';
import {InputError} from './request-body';

export type Fulfillment='unfulfilled'|'packing'|'shipped'|'delivered';
export type QuoteState='new'|'reviewed'|'quoted'|'closed';
export type ListingOverride={slug:string;price_centavos:number;stock:number;is_hidden:boolean};
export type DemoQuote={id:string;idea:string;state:QuoteState;price_centavos:number|null;lead_days:number|null;created_at:number;has_photo?:boolean};

export function localDemoCatalog(products:Product[],includeHidden:boolean){
 const {rows,items,photos}=withLocalTestDb(db=>({rows:db.prepare('SELECT slug,price_centavos,stock,is_hidden FROM test_catalog_overrides').all(),items:db.prepare('SELECT slug,name,category,description FROM test_listings ORDER BY name').all() as unknown as Pick<Product,'slug'|'name'|'category'|'description'>[],photos:new Set(db.prepare("SELECT owner_id FROM test_media WHERE kind='product'").all().map(r=>r.owner_id))}));
 const listings=new Map(products.map(p=>[p.slug,p]));
 for(const p of items)listings.set(p.slug,{price_centavos:100,stock:0,...p});
 const map=new Map(rows.map(r=>[String(r.slug),r]));
 return [...listings.values()].map(p=>{
  const r=map.get(p.slug);
  return {...p,...(r?{price_centavos:Number(r.price_centavos),stock:Number(r.stock),is_hidden:Boolean(r.is_hidden)}:{is_hidden:false}),...(photos.has(p.slug)?{photo:'/api/product-photo/'+p.slug}:{})};
 }).filter(p=>includeHidden||!p.is_hidden);
}
export function setListing(p:ListingOverride){
 withLocalTestDb(db=>db.prepare('INSERT INTO test_catalog_overrides(slug,price_centavos,stock,is_hidden) VALUES(?,?,?,?) ON CONFLICT(slug) DO UPDATE SET price_centavos=excluded.price_centavos,stock=excluded.stock,is_hidden=excluded.is_hidden').run(p.slug,p.price_centavos,p.stock,Number(p.is_hidden)));
}
export function saveListingDetails(p:ListingOverride&Pick<Product,'name'|'category'|'description'>,create:boolean){
 withLocalTestDb(db=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   if(create&&db.prepare('SELECT 1 FROM test_listings WHERE slug=?').get(p.slug))throw new InputError('Another listing already uses that link.',409);
   if(create&&Number(db.prepare('SELECT count(*) AS n FROM test_listings').get()?.n)>=200)throw new InputError('The local listing limit has been reached.',409);
   db.prepare('INSERT INTO test_listings(slug,name,category,description) VALUES(?,?,?,?) ON CONFLICT(slug) DO UPDATE SET name=excluded.name,category=excluded.category,description=excluded.description').run(p.slug,p.name,p.category,p.description);
   db.prepare('INSERT INTO test_catalog_overrides(slug,price_centavos,stock,is_hidden) VALUES(?,?,?,?) ON CONFLICT(slug) DO UPDATE SET price_centavos=excluded.price_centavos,stock=excluded.stock,is_hidden=excluded.is_hidden').run(p.slug,p.price_centavos,p.stock,Number(p.is_hidden));
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
 });
}
export function listTestOrders(){
 return withLocalTestDb(db=>db.prepare('SELECT state FROM test_checkouts ORDER BY expires DESC LIMIT 100').all().map(r=>JSON.parse(String(r.state)) as TestOrder));
}
export function updateFulfillment(id:string,stage:Fulfillment,tracking:string,collect:boolean){
 return withLocalTestDb(db=>{
  const r=db.prepare('SELECT state,revision FROM test_checkouts WHERE id=?').get(id);
  if(!r)return 'Test order not found.';
  const previous=JSON.parse(String(r.state)) as TestOrder;
  const current=previous.fulfillment??'unfulfilled';
  const stages:Fulfillment[]=['unfulfilled','packing','shipped','delivered'];
  if(collect && (previous.plan!=='cod'||previous.status!=='cod-due'||current!=='delivered'||stage!=='delivered'))return 'COD can be marked collected only on a delivered, unpaid test COD order.';
  if(stage!==current&&(stages.indexOf(stage)!==stages.indexOf(current)+1))return 'Move the order one fulfillment step at a time.';
  if(stage!=='unfulfilled'&&previous.plan!=='cod'&&previous.status!=='paid')return 'Only fully paid test orders or COD orders can be fulfilled.';
  if(['shipped','delivered'].includes(stage)&&!tracking)return 'Add a tracking reference before shipping.';
  const next:TestOrder={...previous,fulfillment:stage,tracking:tracking||undefined,version:previous.version+1,...(collect?{status:'paid',paid:previous.total}:{})};
  const changed=db.prepare('UPDATE test_checkouts SET revision=?,state=? WHERE id=? AND revision=?').run(next.version,JSON.stringify(next),id,Number(r.revision)).changes;
  return Number(changed)===1?null:'The order changed. Refresh and try again.';
 });
}
export function addDemoQuote(idea:string,photo?:Buffer){
 const q:DemoQuote={id:'QUOTE-'+randomUUID(),idea,state:'new',price_centavos:null,lead_days:null,created_at:Date.now()};
 return withLocalTestDb(db=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   const r=db.prepare('INSERT INTO test_custom_quotes(id,idea,state,created_at) SELECT ?,?,?,? WHERE (SELECT count(*) FROM test_custom_quotes WHERE state!=?)<100 AND (SELECT count(*) FROM test_custom_quotes)<500').run(q.id,q.idea,q.state,q.created_at,'closed');
   const inserted=Number(r.changes)===1;
   if(inserted&&photo)savePhoto(db,'quote',q.id,photo);
   db.exec('COMMIT');return inserted?q:null;
  }catch(e){db.exec('ROLLBACK');throw e;}
 });
}
export function listDemoQuotes(){
 return withLocalTestDb(db=>db.prepare('SELECT id,idea,state,price_centavos,lead_days,created_at,EXISTS(SELECT 1 FROM test_media WHERE kind=? AND owner_id=test_custom_quotes.id) AS has_photo FROM test_custom_quotes ORDER BY CASE WHEN state=? THEN 1 ELSE 0 END, created_at DESC LIMIT 100').all('quote','closed').map(r=>({...r,has_photo:Boolean(r.has_photo)})) as unknown as DemoQuote[]);
}
export function updateDemoQuote(id:string,state:QuoteState,price:number|null,lead:number|null){
 return withLocalTestDb(db=>Number(db.prepare('UPDATE test_custom_quotes SET state=?,price_centavos=?,lead_days=? WHERE id=?').run(state,price,lead,id).changes)===1);
}
