import {NextResponse} from 'next/server';
export class InputError extends Error{
 constructor(message:string,readonly status=400){super(message);}
}
export const json=(data:object,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export const bad=(error:unknown,fallback:string)=>error instanceof InputError?json({error:error.message},error.status):json({error:fallback},503);
export async function bounded(req:Request,limit:number){
 const len=req.headers.get('content-length');
 if(len!==null&&Number(len)>limit)throw new InputError('Request too large.',413);
 const reader=req.body?.getReader();
 const chunks:Uint8Array<ArrayBufferLike>[]=[];let size=0;
 if(reader)try{
  while(true){const p=await reader.read();if(p.done)break;
   size+=p.value.length;
   if(size>limit){void reader.cancel().catch(()=>{});throw new InputError('Request too large.',413);}
   chunks.push(p.value);
  }
 }finally{reader.releaseLock();}
 return Buffer.concat(chunks,size);
}
export async function readJson(req:Request,limit:number){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))throw new InputError('Use JSON for this request.',415);
 const raw=await bounded(req,limit);
 try{return JSON.parse(raw.toString('utf8')) as unknown;}catch{throw new InputError('Invalid JSON request.');}
}
export async function readForm(req:Request,limit:number){
 const type=req.headers.get('content-type')??'';
 if(!/^multipart\/form-data\s*;/i.test(type))throw new InputError('Use the image upload form.',415);
 const raw=await bounded(req,limit);
 try{return await new Response(Uint8Array.from(raw),{headers:{'content-type':type}}).formData();}catch{throw new InputError('Invalid upload form.');}
}
