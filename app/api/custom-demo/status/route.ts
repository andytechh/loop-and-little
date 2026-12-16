import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {adminEnabled,isLocalMutation} from '../../../../lib/admin-auth';
import {clayStatus,connectedClay,receiptSchema} from '../../../../lib/clay-handoff';
import {bad,json,readJson} from '../../../../lib/request-body';
export const runtime='nodejs';
export async function POST(req:NextRequest){
 if(!adminEnabled()||!connectedClay())return json({error:'Quote status is not enabled in this preview.'},404);
 if(!isLocalMutation(req))return json({error:'Open the quote status in this preview.'},403);
 try{
  const p=z.strictObject({receipt:receiptSchema}).safeParse(await readJson(req,1024));
  if(!p.success)return json({error:'Request not found.'},404);
  const q=await clayStatus(p.data.receipt);
  return q?json({quote:q}):json({error:'Request not found.'},404);
 }catch(e){return bad(e,'Could not check the quote status. Try again shortly.');}
}
