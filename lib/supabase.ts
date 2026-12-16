import {createClient} from '@supabase/supabase-js';
import {demoProducts, type Product} from './catalog';
import {adminEnabled} from './admin-auth';
import {localDemoCatalog} from './demo-admin-data';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const isConfigured=()=>Boolean(url && key);
export const demoMode=()=>process.env.SHOP_DEMO_MODE==='true';
export const accountPreviewCatalog=()=>!process.env.VERCEL&&process.env.LOOP_ADMIN_PREVIEW_DIST==='1'&&process.env.LOOP_ADMIN_PREVIEW_SLOT==='b'&&process.env.NEXT_PUBLIC_ENABLE_STORE_AUTH==='true'&&!demoMode();
export async function readCatalog(includeHidden=false):Promise<{products:Product[];source:string}> {
 const samples=demoMode()||accountPreviewCatalog();
 const project=(products:Product[])=>adminEnabled()?localDemoCatalog(products,includeHidden):products;
 if(url&&key){
  const {data,error}=await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).from('store_products').select('slug,name,category,description,price_centavos,stock').eq('is_demo',samples).order('position');
  if(!error&&data) return {products:project(data as Product[]),source:'Supabase'};
  if(!samples) return {products:[],source:'Unavailable'};
 }
 return {products:project(samples?demoProducts:[]),source:samples?'Local demo':'Not configured'};
}
