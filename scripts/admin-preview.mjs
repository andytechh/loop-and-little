import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

if(process.env.VERCEL)throw new Error('This demo admin must not run on hosted deployments.');
if(!['--build','--serve','--all'].includes(process.argv[2]??'--all'))throw new Error('Use --build, --serve, or --all.');
const action=process.argv[2]??'--all';
const dir=resolve('.loop-test'), file=join(dir,'admin-password');
mkdirSync(dir,{recursive:true,mode:0o700});
try{writeFileSync(file,randomBytes(24).toString('hex')+'\n',{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
const password=readFileSync(file,'utf8').trim();
if(!/^[a-f0-9]{48}$/.test(password))throw new Error('Unexpected local preview password format.');
const customerFile=join(dir,'customer-preview-password');
try{writeFileSync(customerFile,randomBytes(24).toString('hex')+'\n',{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
const customerPassword=readFileSync(customerFile,'utf8').trim();
if(!/^[a-f0-9]{48}$/.test(customerPassword))throw new Error('Invalid test customer password format.');
const clayFile=join(dir,'clay-bridge-token');
let clayToken='';
try{clayToken=readFileSync(clayFile,'utf8').trim();}catch(e){if(e.code!=='ENOENT')throw e;}
if(clayToken&&!/^[a-f0-9]{64}$/.test(clayToken))throw new Error('Invalid local Custom Clay preview credential.');
const options={stdio:'inherit',env:{...process.env,SHOP_DEMO_MODE:'true',SHOP_DEMO_ADMIN_ENABLED:'true',SHOP_DEMO_ADMIN_PASSWORD:password,SHOP_TEST_CUSTOMER_PASSWORD:customerPassword,SHOP_TEST_ORDER_BACKEND:'local',SHOP_TEST_CLAY_BACKEND:clayToken?'supabase':'local',SHOP_TEST_CLAY_TOKEN:clayToken,NEXT_PUBLIC_ENABLE_STORE_AUTH:'',LOOP_ADMIN_PREVIEW_DIST:'1',NEXT_TELEMETRY_DISABLED:'1'}};
const next=resolve('node_modules','next','dist','bin','next');
function run(args){
 const r=spawnSync(process.execPath,[next,...args],options);
 if(r.error)throw r.error;
 if(r.status!==0)process.exit(r.status??1);
}
if(action!=='--serve')run(['build']);
if(action!=='--build')run(['start','--hostname','127.0.0.1','--port','3002']);
