import {getVerifiedShopUser,sameShopOrigin} from '../../../../lib/shop-session';

import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {bad,InputError,json,readJson} from '../../../../lib/request-body';
import {idea} from '../../../../lib/validation';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const submission=z.strictObject({idea});
const fields='id,description,state,total_centavos,deposit_centavos,lead_days,created_at';

export async function GET(){
 try{
  const auth=await getVerifiedShopUser();
  if(auth.response)return auth.response;
  const {data,error}=await auth.client.from('store_custom_quotes').select(fields).eq('customer_id',auth.user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(50);
  if(error)throw new Error('Could not load quotes.');
  return json({quotes:data});
 }catch(e){return bad(e,'Could not load your quotes. Try again.');}
}
export async function POST(req:NextRequest){
 if(!sameShopOrigin(req))return json({error:'Open Custom Clay on this shop and try again.'},403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return json({error:'Use the Custom Clay request form.'},415);
 try{
  const auth=await getVerifiedShopUser();
  if(auth.response)return auth.response;
  const parsed=submission.safeParse(await readJson(req,12000));
  if(!parsed.success)throw new InputError('Enter a description between 3 and 2,000 characters.');
  const {error}=await auth.client.from('store_custom_quotes').insert({customer_id:auth.user.id,description:parsed.data.idea});
  if(error)throw new Error('Could not create quote.');
  return json({saved:true},201);
 }catch(e){return bad(e,'Could not submit your quote request. Try again.');}
}
