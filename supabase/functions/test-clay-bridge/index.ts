import {createClient} from 'npm:@supabase/supabase-js@2.120.0';

// A per-preview SHA-256 verifier is substituted at deployment. This source contains no token.
const verifier='__LOCAL_PREVIEW_SHA256__';
const table='store_test_clay_quotes',bucket='loop-test-clay-references',rawMax=1048576;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const secret=/^[0-9a-f]{64}$/;
const noStore={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(data:object,status=200)=>Response.json(data,{status,headers:noStore});
const sha=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a:string,b:string)=>{if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;};
const fields='id,idea,state,price_centavos,lead_days,created_at,has_photo';
const number=(value:unknown,lo:number,hi:number)=>typeof value==='number'&&Number.isInteger(value)&&value>=lo&&value<=hi;
async function readBounded(req:Request,cap:number){
 if(Number(req.headers.get('content-length'))>cap)throw RangeError();
 const reader=req.body?.getReader();const parts:Uint8Array[]=[];let total=0;
 if(!reader)throw new Error();
 try{while(true){const value=await reader.read();if(value.done)break;total+=value.value.length;if(total>cap){void reader.cancel().catch(()=>{});throw RangeError();}parts.push(value.value);}}
 finally{reader.releaseLock();}
 const all=new Uint8Array(total);let cursor=0;for(const part of parts){all.set(part,cursor);cursor+=part.length;}
 return JSON.parse(new TextDecoder().decode(all));
}
Deno.serve(async(req)=>{
 if(req.method!=='POST')return json({error:'Not found'},404);
 const token=req.headers.get('x-loop-preview-token')??'';
 if(!secret.test(token)||!eq(await sha(token),verifier))return json({error:'Unauthorized'},401);
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')??''))return json({error:'Use JSON'},415);
 let d;try{d=await readBounded(req,1401000);}catch(e){return json({error:'Invalid request'},e instanceof RangeError?413:400);}
 if(!d||typeof d!=='object'||Array.isArray(d))return json({error:'Invalid request'},400);
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!key)return json({error:'Preview storage unavailable'},503);
 const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),photos=sb.storage.from(bucket);
 try{
  if(d.action==='submit'){
   if(typeof d.idea!=='string'||d.idea!==d.idea.trim()||d.idea.length<3||d.idea.length>2000||!secret.test(String(d.receipt_hash)))return json({error:'Invalid request details'},400);
   const id=crypto.randomUUID(),path=id+'.webp';
   let has=false;
   if(d.image!==null){
    if(typeof d.image!=='string'||d.image.length>1398104||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.image))return json({error:'Invalid photo'},415);
    let bytes;try{bytes=Uint8Array.from(atob(d.image),s=>s.charCodeAt(0));}catch{return json({error:'Invalid photo'},415);}
    if(bytes.length>rawMax||bytes.length<16||String.fromCharCode(...bytes.subarray(0,4))!=='RIFF'||String.fromCharCode(...bytes.subarray(8,12))!=='WEBP')return json({error:'Invalid photo'},415);
    const put=await photos.upload(path,bytes,{contentType:'image/webp',upsert:false});
    if(put.error)return json({error:'Reference storage unavailable'},503);
    has=true;
   }
   const row=await sb.from(table).insert({id,idea:d.idea,receipt_hash:d.receipt_hash,has_photo:has});
   if(row.error){if(has)await photos.remove([path]);return json({error:'Quote storage unavailable'},503);}
   return json({id},201);
  }
  if(d.action==='list'){
   const result=await sb.from(table).select(fields).order('created_at',{ascending:false}).limit(100);
   return result.error?json({error:'Quote storage unavailable'},503):json({quotes:result.data});
  }
  if(d.action==='status'){
   if(!secret.test(String(d.receipt_hash)))return json({error:'Request not found'},404);
   const r=await sb.from(table).select('id,state,price_centavos,lead_days').eq('receipt_hash',d.receipt_hash).maybeSingle();
   if(r.error)return json({error:'Quote storage unavailable'},503);
   if(!r.data)return json({error:'Request not found'},404);
   const {id,state,price_centavos,lead_days}=r.data;
   return json({id,state,price_centavos:state==='quoted'?price_centavos:null,lead_days:state==='quoted'?lead_days:null});
  }
  if(typeof d.id!=='string'||!uuid.test(d.id))return json({error:'Invalid quote reference'},400);
  if(d.action==='update'){
   if(!['new','reviewed','quoted','closed'].includes(d.state)||!(d.price_centavos===null||number(d.price_centavos,100,10000000))||!(d.lead_days===null||number(d.lead_days,1,365))||(d.state==='quoted'&&(d.price_centavos===null||d.lead_days===null)))return json({error:'Invalid quote details'},400);
   const r=await sb.from(table).update({state:d.state,price_centavos:d.price_centavos,lead_days:d.lead_days}).eq('id',d.id).select('id').maybeSingle();
   if(r.error)return json({error:'Quote storage unavailable'},503);
   return r.data?json({ok:true}):json({error:'Request not found'},404);
  }
  if(d.action==='photo'){
   const r=await sb.from(table).select('has_photo').eq('id',d.id).maybeSingle();
   if(r.error)return json({error:'Quote storage unavailable'},503);
   if(!r.data?.has_photo)return json({error:'Photo not found'},404);
   const photo=await photos.download(d.id+'.webp');
   if(photo.error)return json({error:'Reference storage unavailable'},503);
   return new Response(photo.data,{headers:{...noStore,'Content-Type':'image/webp'}});
  }
  return json({error:'Invalid action'},400);
 }catch{return json({error:'Test storage unavailable'},503);}
});
