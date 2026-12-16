import {customerPreview} from '../lib/preview-customer';
import {connectedClay} from '../lib/clay-handoff';
import {adminEnabled} from '../lib/admin-auth';
import {accountPreviewCatalog,demoMode,isConfigured,readCatalog} from '../lib/supabase';
import {Store} from './store';
export const dynamic='force-dynamic';
export default async function Page(){const {products,source}=await readCatalog();return <Store products={products} source={source} demo={demoMode()} sampleCatalog={accountPreviewCatalog()} auth={isConfigured()} quoteQueue={adminEnabled()} connectedClay={adminEnabled()&&connectedClay()} previewCustomer={customerPreview()} />;}
