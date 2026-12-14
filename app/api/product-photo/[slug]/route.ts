import type {NextRequest} from 'next/server';
import {adminEnabled,localAdminHost} from '../../../../lib/admin-auth';
import {readCatalog} from '../../../../lib/supabase';
import {getPhoto,photoResponse} from '../../../../lib/demo-media';
import {slug} from '../../../../lib/validation';
import {json} from '../../../../lib/request-body';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{slug:string}>}){
 if(!adminEnabled()||!localAdminHost(req))return json({error:'Photo not found.'},404);
 const p=slug.safeParse((await params).slug);
 if(!p.success)return json({error:'Photo not found.'},404);
 const {products}=await readCatalog();
 if(!products.some(row=>row.slug===p.data))return json({error:'Photo not found.'},404);
 const bytes=getPhoto('product',p.data);
 return bytes?photoResponse(bytes):json({error:'Photo not found.'},404);
}
