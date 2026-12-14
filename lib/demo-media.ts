import sharp from 'sharp';
import type {DatabaseSync} from 'node:sqlite';
import {imageError,maxImage} from './validation';
import {InputError} from './request-body';
import {withLocalTestDb} from './test-orders';

export const maxUpload=maxImage+32*1024;
type Kind='product'|'quote';
export async function cleanImage(file:File){
 const error=imageError(file);
 if(error)throw new InputError(error,file.size>maxImage?413:415);
 try{
  const input=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:16000000,failOn:'warning'});
  const meta=await input.metadata();
  const types={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'} as const;
  if(!meta.format||!Object.hasOwn(types,meta.format)||types[meta.format as keyof typeof types]!==file.type||(meta.pages??1)>1)throw new Error();
  return await input.rotate().resize(1280,1280,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
 }catch{throw new InputError('Use a readable, still JPG, PNG or WebP image up to 16 megapixels.',415);}
}
export function savePhoto(db:DatabaseSync,kind:Kind,id:string,bytes:Buffer){
 db.prepare('INSERT INTO test_media(kind,owner_id,bytes) VALUES(?,?,?) ON CONFLICT(kind,owner_id) DO UPDATE SET bytes=excluded.bytes').run(kind,id,bytes);
}
export function getPhoto(kind:Kind,id:string){
 return withLocalTestDb(db=>db.prepare('SELECT bytes FROM test_media WHERE kind=? AND owner_id=?').get(kind,id)?.bytes as Uint8Array<ArrayBuffer>|undefined);
}
export function photoResponse(bytes:Uint8Array<ArrayBuffer>){
 return new Response(bytes,{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; sandbox"}});
}
