import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {getVerifiedShopUser,sameShopOrigin} from '../../../../lib/shop-session';
import {bad,InputError,json,readJson} from '../../../../lib/request-body';
import {price} from '../../../../lib/validation';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const fields='id,description,state,total_centavos,deposit_centavos,lead_days,created_at,revision';
const filter=z.enum(['requested','quoted']);
const publish=z.strictObject({
 id:z.uuid(),
 revision:z.number().int().min(0).max(2147483646),
 total_centavos:price,
 deposit_centavos:price.nullable(),
 lead_days:z.number().int().min(1).max(365)
}).refine(q=>q.deposit_centavos===null||q.deposit_centavos<=q.total_centavos,'Deposit cannot exceed the quote total.');

async function requireStaff(){
 const auth=await getVerifiedShopUser();
 if(auth.response)return auth;
 const {data,error}=await auth.client.from('store_quote_staff').select('user_id').eq('user_id',auth.user.id).maybeSingle();
 if(error)throw new Error('Could not verify quote staff membership.');
 if(!data)return {response:json({error:'This account does not have quote staff access.'},403)} as const;
 return auth;
}

export async function GET(req:NextRequest){
 try{
  const auth=await requireStaff();
  if(auth.response)return auth.response;
  const state=filter.safeParse(req.nextUrl.searchParams.get('state')??'requested');
  if(!state.success)throw new InputError('Choose a valid quote status.');
  const {data,error}=await auth.client.from('store_custom_quotes').select(fields)
   .eq('state',state.data).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
  if(error)throw new Error('Could not load staff quotes.');
  return json({quotes:data});
 }catch(e){return bad(e,'Could not load the staff quote list. Try again.');}
}

export async function PATCH(req:NextRequest){
 if(!sameShopOrigin(req))return json({error:'Open the staff dashboard on this shop and try again.'},403);
 try{
  const auth=await requireStaff();
  if(auth.response)return auth.response;
  const p=publish.safeParse(await readJson(req,2048));
  if(!p.success)throw new InputError('Check the price, optional deposit, and lead time. The deposit must not exceed the price.');
  const {id,revision,...terms}=p.data;
  const {data,error}=await auth.client.from('store_custom_quotes').update({...terms,state:'quoted'})
   .eq('id',id).eq('revision',revision).in('state',['requested','quoted']).select(fields).maybeSingle();
  if(error)throw new Error('Could not publish staff quote.');
  if(!data)return json({error:'This quote changed or can no longer be edited. Refresh the list before publishing.'},409);
  return json({quote:data});
 }catch(e){return bad(e,'Could not publish this quote. Try again.');}
}
