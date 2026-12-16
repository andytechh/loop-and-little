import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {adminEnabled,isLocalMutation} from '../../../lib/admin-auth';
import {bindPreviewQuote,hasCustomer} from '../../../lib/preview-customer';
import {submitClay} from '../../../lib/clay-handoff';
import {cleanImage,maxUpload} from '../../../lib/demo-media';
import {bad,InputError,json,readForm,readJson} from '../../../lib/request-body';
import {idea,issue} from '../../../lib/validation';
export const runtime='nodejs';
const schema=z.strictObject({idea});
export async function POST(req:NextRequest){
 if(!adminEnabled())return json({error:'The sample request inbox is not enabled.'},404);
 const multipart=/^multipart\/form-data\s*;/i.test(req.headers.get('content-type')??'');
 if(!isLocalMutation(req,multipart?'multipart':'json'))return json({error:'Open the preview on this Windows computer and try again.'},403);
 try{
  let data:unknown,photo:File|undefined;
  if(multipart){
   const form=await readForm(req,maxUpload);
   if(form.getAll('idea').length!==1||form.getAll('photo').length>1||[...form.keys()].some(k=>k!=='idea'&&k!=='photo'))throw new InputError('Check the request fields.');
   data={idea:form.get('idea')};
   const f=form.get('photo');
   if(f!==null&&!(f instanceof File))throw new InputError('Choose a valid reference image.');
   if(f instanceof File && (f.size||f.name))photo=f;
  }else data=await readJson(req,12000);
  const parsed=schema.safeParse(data);
  if(!parsed.success)throw new InputError(issue(parsed.error,'Enter a short description of your sample request.'));
  const q=await submitClay(parsed.data.idea,photo?await cleanImage(photo):undefined);
  if(q&&hasCustomer(req))bindPreviewQuote(q.id);
  return q?json(q,201):json({error:'The local sample inbox is full.'},409);
 }catch(e){return bad(e,'Could not save the sample request.');}
}
