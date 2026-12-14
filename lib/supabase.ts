import {createClient} from '@supabase/supabase-js';
import {demoProducts, type Product} from './catalog';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const isConfigured=()=>Boolean(url && key);
export const demoMode=()=>process.env.SHOP_DEMO_MODE==='true';
export async function readCatalog():Promise<{products:Product[];source:string}> {
 if(url&&key){
  const {data,error}=await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).from('store_products').select('slug,name,category,description,price_centavos,stock').eq('is_demo',demoMode()).order('position');
  if(!error&&data) return {products:data as Product[],source:'Supabase'};
  if(!demoMode()) return {products:[],source:'Unavailable'};
 }
 return {products:demoMode()?demoProducts:[],source:demoMode()?'Local demo':'Not configured'};
}
