import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'tests',testMatch:'account-quotes.account.ts',timeout:60000,
 use:{baseURL:'http://127.0.0.1:3230',browserName:'chromium'},
 webServer:[
  {command:'node scripts/account-quote-fixture.mjs',url:'http://127.0.0.1:3231/health',timeout:60000},
  {command:'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3230',url:'http://127.0.0.1:3230',timeout:120000,env:{
   NEXT_PUBLIC_ENABLE_STORE_AUTH:'true',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3231',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'account-test-fixture',
   SHOP_DEMO_MODE:'false',SHOP_DEMO_ADMIN_ENABLED:'false',LOOP_DEV_TEST_DIST:'1',NEXT_TELEMETRY_DISABLED:'1'
  }}
 ],
});
