import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {ADMIN_COOKIE,adminEnabled,hasAdminSession,isLocalMutation,localAdminHost} from '../../../../lib/admin-auth';
import {clayPhoto} from '../../../../lib/clay-handoff';
import {readCatalog} from '../../../../lib/supabase';
import {cleanImage,getPhoto,maxUpload,photoResponse,savePhoto} from '../../../../lib/demo-media';
import {withLocalTestDb} from '../../../../lib/test-orders';
import {slug} from '../../../../lib/validation';
import {bad,InputError,json,readForm} from '../../../../lib/request-body';
export const runtime='nodejs';
const key=z.string().regex(/^QUOTE-[0-9a-f-]{36}$/);
function guard(req:NextRequest){
 if(!adminEnabled()||!localAdminHost(req))return json({error:'Admin preview is not available.'},404);
 if(!hasAdminSession(req.cookies.get(ADMIN_COOKIE)?.value))return json({error:'Sign in to manage images.'},401);
}
export async function GET(req:NextRequest){
 const blocked=guard(req);if(blocked)return blocked;
 const quote=key.safeParse(req.nextUrl.searchParams.get('quote')),product=slug.safeParse(req.nextUrl.searchParams.get('product'));
 if(quote.success===product.success)return json({error:'Invalid image reference.'},400);
 try{const bytes=quote.success?await clayPhoto(quote.data):product.success?getPhoto('product',product.data):undefined;return bytes?photoResponse(bytes):json({error:'Image not found.'},404);}
 catch(e){return bad(e,'Could not load the photo.');}
}
export async function POST(req:NextRequest){
 const blocked=guard(req);if(blocked)return blocked;
 if(!isLocalMutation(req,'multipart'))return json({error:'Submit the photo from this admin preview.'},403);
 try{
  const form=await readForm(req,maxUpload);
  const p=slug.safeParse(form.get('slug')),action=form.get('action'),photo=form.get('photo');
  if(!p.success||!['upload','remove'].some(a=>a===action)||form.getAll('photo').length>1||form.getAll('slug').length!==1||form.getAll('action').length!==1||[...form.keys()].some(k=>!['slug','action','photo'].includes(k)))throw new InputError('Choose a listing and photo action.');
  const {products}=await readCatalog(true);
  if(!products.some(row=>row.slug===p.data))throw new InputError('Listing not found.',404);
  if(action==='remove'){
   if(photo!==null)throw new InputError('Remove does not accept a file.');
   withLocalTestDb(db=>db.prepare("DELETE FROM test_media WHERE kind='product' AND owner_id=?").run(p.data));
  }else{
   if(!(photo instanceof File))throw new InputError('Choose a photo to upload.');
   const bytes=await cleanImage(photo);
   withLocalTestDb(db=>savePhoto(db,'product',p.data,bytes));
  }
  return json({products:(await readCatalog(true)).products});
 }catch(e){return bad(e,'Could not save the product photo.');}
}
