import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';

if(process.env.VERCEL)throw new Error('The account preview is local-only.');
const next=resolve('node_modules','next','dist','bin','next');
const env={...process.env,NEXT_PUBLIC_ENABLE_STORE_AUTH:'true',SHOP_DEMO_MODE:'false',SHOP_DEMO_ADMIN_ENABLED:'false',LOOP_ADMIN_PREVIEW_DIST:'1',LOOP_ADMIN_PREVIEW_SLOT:'b',NEXT_TELEMETRY_DISABLED:'1'};
const result=spawnSync(process.execPath,[next,'dev','--hostname','127.0.0.1','--port','3003'],{env,stdio:'inherit'});
if(result.error)throw result.error;
process.exit(result.status??1);
