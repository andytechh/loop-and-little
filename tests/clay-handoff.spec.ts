import {expect,test} from '@playwright/test';
import sharp from 'sharp';
import {loadEnvFile} from 'node:process';

test('Supabase Custom Clay handoff: private photo and guest quote status across browser sessions',async({browser,request,baseURL})=>{
 test.skip(process.env.REQUIRE_CLAY!=='1','Requires the isolated Supabase test bridge.');
 try{loadEnvFile('.env.local');}catch{}
 const password=process.env.LOOP_ADMIN_TEST_PASSWORD!;
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const staff=await browser.newContext();
 try{
  const guest=await mobile.newPage();
  const idea='Synthetic test: lilac clay star '+new Date().toISOString();
  await guest.goto('/#custom');
  await guest.getByLabel('Describe your idea').fill(idea);
  const buffer=await sharp({create:{width:24,height:20,channels:3,background:'#a58acc'}}).png().toBuffer();
  await guest.getByLabel('Add a reference photo (optional)').setInputFiles({name:'synthetic-star.png',mimeType:'image/png',buffer});
  const submit=guest.waitForResponse(r=>r.url().endsWith('/api/custom-demo'));
  await guest.getByRole('button',{name:'Try a quote request'}).click();
  const submission=await submit;
  expect(submission.status()).toBe(201);
  const {id}=await submission.json();
  expect(id).toMatch(/^QUOTE-[0-9a-f-]{36}$/);
  const photo='/api/admin/media?quote='+id;
  expect((await guest.request.get(photo)).status()).toBe(401);
  const headers={Origin:baseURL!};
  expect((await guest.request.post('/api/admin',{headers,data:{action:'quote',id,state:'quoted',price_centavos:68000,lead_days:6}})).status()).toBe(401);
  expect((await request.post('/api/custom-demo/status',{headers,data:{receipt:'0'.repeat(64)}})).status()).toBe(404);
  await guest.getByRole('button',{name:'Check quote status'}).click();
  await expect(guest.getByText('Request received',{exact:true})).toBeVisible();

  const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,apikey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const path='/storage/v1/object';
  for(const access of ['/public','/authenticated']){
   const r=await request.get(url+path+access+'/loop-test-clay-references/'+id.slice(6)+'.webp',{headers:{apikey}});
   expect(r.ok()).toBeFalsy();
  }
  const bypass=await request.post(url+'/functions/v1/test-clay-bridge',{headers:{apikey,'X-Loop-Preview-Token':'1'.repeat(64)},data:{action:'photo',id:id.slice(6)}});
  expect(bypass.status()).toBe(401);

  const dashboard=await staff.newPage();await dashboard.goto('/admin');
  await dashboard.getByLabel('Preview password').fill(password);
  await dashboard.getByRole('button',{name:'Sign in',exact:true}).click();
  await dashboard.getByRole('button',{name:'Custom requests',exact:true}).click();
  const form=dashboard.locator('form').filter({hasText:idea});
  await expect(form).toBeVisible();
  await expect.poll(()=>form.getByRole('img',{name:'Custom request reference photo'}).evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(24);
  const staffPhoto=await staff.request.get(photo);expect(staffPhoto.headers()['content-type']).toBe('image/webp');
  await form.getByLabel('Request status').selectOption('quoted');
  await form.getByLabel('Quote price (PHP)').fill('680');
  await form.getByLabel('Lead time (days)').fill('6');
  await form.getByRole('button',{name:'Save request'}).click();
  await expect(dashboard.getByText('Sample request updated.')).toBeVisible();

  await guest.reload();await guest.getByRole('button',{name:'Check quote status'}).click();
  await expect(guest.getByText('Your quote is ready',{exact:true})).toBeVisible();
  await expect(guest.getByText('Estimated lead time: 6 days.',{exact:false})).toBeVisible();
  expect((await guest.request.get(photo)).status()).toBe(401);
  await expect.poll(()=>guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 }finally{await mobile.close();await staff.close();}
});
