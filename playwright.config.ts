import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'tests',
 use:{baseURL:'http://127.0.0.1:3210',browserName:'chromium',launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:undefined},
 webServer:{command:'npm start -- --hostname 127.0.0.1 --port 3210',url:'http://127.0.0.1:3210',reuseExistingServer:!process.env.CI,timeout:120000},
});
