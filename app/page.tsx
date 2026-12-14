import {adminEnabled} from '../lib/admin-auth';
import {demoMode,isConfigured,readCatalog} from '../lib/supabase';
import {Store} from './store';
export const dynamic='force-dynamic';
export default async function Page(){const {products,source}=await readCatalog();return <Store products={products} source={source} demo={demoMode()} auth={isConfigured()} quoteQueue={adminEnabled()} />;}
