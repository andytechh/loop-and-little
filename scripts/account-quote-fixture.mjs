import {createServer} from 'node:http';
import {readFileSync,readdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {PGlite} from '../.loop-test/account-fixture/node_modules/@electric-sql/pglite/dist/index.js';

const db=new PGlite();
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const c='33333333-3333-4333-8333-333333333333';
const users=['one','two','staff'].map((name,index)=>({id:[a,b,c][index],email:name+'@example.test',aud:'authenticated',role:'authenticated',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}));
await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; create table auth.users(id uuid primary key);
 create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant usage on schema auth to anon,authenticated;
 insert into auth.users values ('${a}'),('${b}'),('${c}');`);
const migrations=new URL('../supabase/migrations/',import.meta.url);
for(const filename of readdirSync(migrations).filter(n=>/store_foundation|customer_quote_history|quote_staff_workflow/.test(n)).sort())await db.exec(readFileSync(new URL(filename,migrations),'utf8'));
await db.query("insert into store_custom_quotes(customer_id,description,state,total_centavos,deposit_centavos,lead_days) values ($1,'Maker quote for a clay fox','quoted',54000,20000,4),($2,'Private clay cat quote','requested',null,null,null)",[a,b]);
await db.query('insert into store_quote_staff(user_id) values ($1)',[c]);
const columns='id,description,state,total_centavos,deposit_centavos,lead_days,created_at,revision';
async function as(user,sql,params=[],anonymous=false){
 return db.transaction(async tx=>{
  await tx.exec('set local role '+(user?'authenticated':'anon'));
  await tx.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user?.id,is_anonymous:anonymous})]);
  return tx.query(sql,params);
 });
}
function assert(ok){if(!ok)throw new Error('Quote ownership assertion failed');}
async function denied(fn){let rejected=false;try{await fn();}catch(e){if(e.code!=='42501')throw e;rejected=true;}assert(rejected);}
const read='select '+columns+' from public.store_custom_quotes';
assert((await as(users[0],read)).rows.every(r=>r.description==='Maker quote for a clay fox'));
assert((await as(users[1],read)).rows.length===1);
assert((await as(users[0],read,[],true)).rows.length===0);
await denied(()=>as(null,read));
await denied(()=>as(users[0],"insert into store_custom_quotes(customer_id,description) values ($1,'Other owner')",[b]));
await denied(()=>as(users[0],"insert into store_custom_quotes(customer_id,description,state) values ($1,'Fake price','quoted')",[a]));
assert((await as(users[0],"update store_custom_quotes set total_centavos=1 returning id")).rows.length===0);
assert((await as(users[2],read)).rows.length===2);
assert((await as(users[2],read,[],true)).rows.length===0);
await denied(()=>as(users[0],'insert into store_quote_staff(user_id) values ($1)',[a]));
await denied(()=>as(users[2],"update store_custom_quotes set state='quoted',total_centavos=50000,deposit_centavos=51000,lead_days=7 where description='Private clay cat quote'"));
await denied(()=>as(users[2],"update store_custom_quotes set customer_id=$1",[c]));
await denied(()=>as(users[0],"select private_reference_path from store_custom_quotes"));
const sessions=new Map();
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,OPTIONS','Access-Control-Expose-Headers':'Content-Range'});res.end(JSON.stringify(value));};
async function body(req){let data='';for await(const chunk of req)data+=chunk;return JSON.parse(data||'{}');}
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),pathname=url.pathname;
 const token=(req.headers.authorization??'').slice(7),user=sessions.get(token);
 try{
  if(req.method==='OPTIONS')return send(res,204,{});
  if(pathname==='/health')return send(res,200,{ok:true});
  if(pathname==='/auth/v1/token'||pathname==='/auth/v1/verify'){
   const credential=await body(req);
   const found=pathname==='/auth/v1/verify'
    ?credential.type==='email'&&credential.token_hash==='fixture-customer-confirmation'?users[0]:null
    :credential.password==='fixture-password-only'?users.find(u=>u.email===credential.email):null;
   if(!found)return send(res,400,{code:'invalid_credentials',message:'Invalid login'});
   const exp=Math.floor(Date.now()/1000)+3600;
   const access=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:found.id,exp,aud:'authenticated',role:'authenticated'})+'.'+randomBytes(32).toString('base64url');
   sessions.set(access,found);
   return send(res,200,{access_token:access,refresh_token:randomBytes(24).toString('hex'),token_type:'bearer',expires_in:3600,expires_at:exp,user:found});
  }
  if(pathname==='/auth/v1/user')return send(res,user?200:401,user??{code:'bad_jwt',message:'Missing session'});
  if(pathname==='/auth/v1/logout'){sessions.delete(token);return send(res,204,{});}
  if(pathname==='/rest/v1/store_products')return send(res,200,[]);
  if(pathname==='/rest/v1/store_quote_staff'){
   if(!user)return send(res,401,{message:'Missing session'});
   return send(res,200,(await as(user,'select user_id from store_quote_staff')).rows);
  }
  if(pathname==='/rest/v1/store_custom_quotes'){
   if(!user)return send(res,401,{message:'Missing session'});
   if(req.method==='GET'){
    const state=url.searchParams.get('state')?.slice(3)??null,customer=url.searchParams.get('customer_id')?.slice(3)??null;
    return send(res,200,(await as(user,read+' where ($1::text is null or state=$1) and ($2::uuid is null or customer_id=$2) order by created_at desc,id desc limit 100',[state,customer])).rows);
   }
   if(req.method==='PATCH'){
    const terms=await body(req),id=url.searchParams.get('id')?.slice(3),revision=Number(url.searchParams.get('revision')?.slice(3));
    const {rows}=await as(user,"update store_custom_quotes set state=$1,total_centavos=$2,deposit_centavos=$3,lead_days=$4 where id=$5 and revision=$6 and state in ('requested','quoted') returning "+columns,[terms.state,terms.total_centavos,terms.deposit_centavos,terms.lead_days,id,revision]);
    return send(res,200,rows);
   }
   if(req.method==='POST'){
    const quote=await body(req);
    await as(user,'insert into store_custom_quotes(customer_id,description) values ($1,$2)',[quote.customer_id,quote.description]);
    return send(res,201,{});
   }
  }
  send(res,404,{message:'Not found'});
 }catch(e){send(res,400,{message:'Database operation refused',code:e.code??'fixture_error'});}
}).listen(3231,'127.0.0.1');
