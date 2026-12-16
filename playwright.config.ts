import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {defineConfig} from '@playwright/test';
const port=Number(process.env.PLAYWRIGHT_PORT??3210);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('PLAYWRIGHT_PORT must be between 1024 and 65535.');
const baseURL='http://127.0.0.1:'+port;
const testAdminPassword=process.env.LOOP_ADMIN_TEST_PASSWORD??randomBytes(24).toString('hex');
process.env.LOOP_ADMIN_TEST_PASSWORD=testAdminPassword;
const realClay=process.env.REQUIRE_CLAY==='1';
const testCustomerPassword=process.env.LOOP_TEST_CUSTOMER_PASSWORD??randomBytes(24).toString('hex');
process.env.LOOP_TEST_CUSTOMER_PASSWORD=testCustomerPassword;
const connected=realClay||process.env.REQUIRE_SUPABASE==='1';
const cloudClayToken=realClay?readFileSync('.loop-test/clay-bridge-token','utf8').trim():'';
export default defineConfig({
 testDir:'tests',timeout:60000,
 use:{baseURL,browserName:'chromium',launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:undefined},
 webServer:{
  command:'node node_modules/next/dist/bin/next '+(process.env.PLAYWRIGHT_TEST_BUILD==='1'?'start':'dev')+' --hostname 127.0.0.1 --port '+port,
  url:baseURL,reuseExistingServer:false,timeout:120000,
  env:{SHOP_DEMO_MODE:'true',SHOP_DEMO_ADMIN_ENABLED:'true',SHOP_DEMO_ADMIN_PASSWORD:testAdminPassword,SHOP_TEST_CUSTOMER_PASSWORD:testCustomerPassword,SHOP_DEMO_SIGNING_KEY:randomBytes(40).toString('hex'),NEXT_PUBLIC_ENABLE_STORE_AUTH:'',NEXT_TELEMETRY_DISABLED:'1',LOOP_DEV_TEST_DIST:process.env.PLAYWRIGHT_TEST_BUILD==='1'?'0':'1',SHOP_TEST_ORDER_BACKEND:'local',SHOP_TEST_CLAY_BACKEND:realClay?'supabase':'local',SHOP_TEST_CLAY_TOKEN:cloudClayToken,SHOP_TEST_ORDER_FILE:join(mkdtempSync(join(tmpdir(),'loop-playwright-')),'orders.sqlite'),
   ...(!connected?{NEXT_PUBLIC_SUPABASE_URL:'',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:''}:{})}
 },
});
