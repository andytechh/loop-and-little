import {join} from 'node:path';
import {expect,test,type Page} from '@playwright/test';
async function cart(page:Page){
 await page.goto('/#shop');
 await expect(page.getByRole('heading',{name:'Shop keychains'})).toBeVisible();
 await page.getByRole('button',{name:'Add to cart'}).first().click();
 await page.getByRole('link',{name:'Cart, 1 items'}).click();
 await page.getByRole('link',{name:'Continue to checkout'}).click();
}
async function delivery(page:Page,zone='metro'){
 for(const [name,text] of Object.entries({'Full name':'Demo Buyer','Email':'buyer@example.invalid','Mobile number':'09170000000','Street address / barangay':'1 Demo Street','City or municipality':'Quezon City','Province or region':'Metro Manila','Postal code':'1100'}))await page.getByLabel(name,{exact:true}).fill(text);
 await page.getByLabel('Demo delivery zone').selectOption(zone);
 await page.getByRole('button',{name:'Review order'}).click();
}
for(const [device,width,height] of [['phone',375,812],['tablet',768,950],['desktop',1440,1000]] as const){
 test(device+': page sizing, search, and online test checkout',async({page})=>{
  await page.setViewportSize({width,height});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Small charms, big character.'})).toBeVisible();
  for(const hash of ['home','shop','custom','search','cart','sign-in','sign-up']){
   await page.goto('/#'+hash);
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }
  await page.getByRole('link',{name:'Search',exact:true}).click();
  await page.getByRole('searchbox').fill('hirono');await expect(page.getByText('2 results')).toBeVisible();
  await cart(page);await delivery(page);
  await expect(page.getByRole('complementary').getByText('\u20B1309')).toBeVisible();
  await page.getByRole('button',{name:'Continue to test payment'}).click();
  await page.getByLabel('Test result').selectOption('pending');await page.getByRole('button',{name:'Simulate payment'}).click();
  await expect(page.getByRole('heading',{name:'Test payment pending'})).toBeVisible();
  await page.getByRole('button',{name:'Reopen test payment'}).click();
  await page.getByRole('button',{name:'Simulate payment'}).click();
  await expect(page.getByRole('heading',{name:'Test payment received'})).toBeVisible();
  await expect(page.getByText('\u20B10')).toBeVisible();
 });
}
test('COD shows amount due and checks demo delivery eligibility',async({page})=>{
 await cart(page);await delivery(page,'other');await expect(page.getByRole('radio',{name:'Cash on delivery'})).toBeDisabled();
 await page.getByRole('link',{name:'Edit delivery'}).click();await page.getByLabel('Demo delivery zone').selectOption('metro');
 await page.getByRole('button',{name:'Review order'}).click();await page.getByRole('radio',{name:'Cash on delivery'}).check();
 await page.getByRole('button',{name:'Place test COD order'}).click();await expect(page.getByRole('heading',{name:'Test COD order placed'})).toBeVisible();
 await expect(page.getByText('Due on delivery')).toBeVisible();await expect(page.getByText('\u20B10')).toBeVisible();
});
test('custom demo quote collects deposit then balance',async({page})=>{
 await page.goto('/#custom');
 await page.getByLabel('Describe your idea').fill('A small clay dog');
 await page.getByRole('button',{name:'Try a quote request'}).click();
 await expect(page.getByText('Sample request received locally.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Try a sample deposit'}).click();
 await expect(page.getByText('\u20B1300',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Simulate deposit'}).click();
 await expect(page.getByRole('heading',{name:'Test deposit received'})).toBeVisible();
 await expect(page.getByText('\u20B1360',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Try paying the balance'}).click();
 await page.getByRole('button',{name:'Simulate balance'}).click();await expect(page.getByRole('heading',{name:'Test payment received'})).toBeVisible();
});
test('catalog comes from Supabase when testing a connected preview',async({page})=>{
 test.skip(process.env.REQUIRE_SUPABASE !== '1','Optional connected Supabase catalog check.');
 await page.goto('/#shop');
 await expect(page.getByText('Catalog: Supabase',{exact:true})).toBeVisible();
});
test('delivery checks Philippine mobile number and postal code before review',async({page})=>{
 await cart(page);await delivery(page);
 await page.getByRole('link',{name:'Edit delivery'}).click();
 await page.getByLabel('Mobile number').fill('12345');
 await page.getByRole('button',{name:'Review order'}).click();
 await expect(page.locator('main').getByRole('alert')).toContainText('Philippine mobile number');
 await page.getByLabel('Mobile number').fill('+63 917 000 0000');
 await page.getByLabel('Postal code').fill('abcd');
 await page.getByRole('button',{name:'Review order'}).click();
 await expect(page.locator('main').getByRole('alert')).toContainText('4-digit Philippine postal code');
 await page.getByLabel('Postal code').fill('1100');
 await page.getByRole('button',{name:'Review order'}).click();
 await expect(page.getByRole('heading',{name:'Review order'})).toBeVisible();
});
test('checkout rejects unexpected fields, malformed JSON and invalid quantities',async({request})=>{
 const valid={action:'start',plan:'online',lines:[{slug:'small-hirono',quantity:1}],zone:'metro'};
 expect((await request.post('/api/checkout',{data:{...valid,price_centavos:1}})).status()).toBe(400);
 expect((await request.post('/api/checkout',{data:{...valid,lines:[{slug:'small-hirono',quantity:1.25}]}})).status()).toBe(400);
 expect((await request.post('/api/checkout',{data:{...valid,lines:[{slug:'small-hirono',quantity:8},{slug:'small-hirono',quantity:4}]}})).status()).toBe(409);
 expect((await request.post('/api/checkout',{headers:{'Content-Type':'application/json'},data:'{invalid'})).status()).toBe(400);
 expect((await request.post('/api/checkout',{headers:{'Content-Type':'application/json'},data:' '.repeat(5000)})).status()).toBe(413);
});
test('checkout rejects bogus products, off-zone COD, and invalid payment tokens',async({request})=>{
 const r=await request.post('/api/checkout',{data:{action:'start',plan:'online',lines:[{slug:'does-not-exist',quantity:1}],zone:'metro'}});expect(r.status()).toBe(409);
 const c=await request.post('/api/checkout',{data:{action:'start',plan:'cod',lines:[{slug:'small-hirono',quantity:1}],zone:'other'}});expect(c.status()).toBe(400);
 const t=await request.post('/api/checkout',{data:{action:'payment',token:'bogus.invalid',method:'gcash',outcome:'paid'}});expect(t.status()).toBe(400);
});
test('checkout API transitions through online, COD and custom balance without charging',async({request})=>{
 const post=async(data:Record<string,unknown>,status=200)=>{const response=await request.post('/api/checkout',{data});expect(response.status()).toBe(status);return response.json();};
 const lines=[{slug:'small-hirono',quantity:1}];
 const online=await post({action:'start',plan:'online',lines,zone:'metro'});
 expect(online.order).toMatchObject({total:30900,paid:0,status:'unpaid'});
 await post({action:'payment',token:online.token,method:'gcash',outcome:'failed'},402);
 const pending=await post({action:'payment',token:online.token,method:'gcash',outcome:'pending'});
 expect(pending.order).toMatchObject({paid:0,status:'pending'});
 const paid=await post({action:'payment',token:pending.token,method:'gcash',outcome:'paid'});
 expect(paid.order).toMatchObject({paid:30900,status:'paid'});
 const cod=await post({action:'start',plan:'cod',lines,zone:'metro'});
 expect(cod.order).toMatchObject({paid:0,total:30900,status:'cod-due'});
 const quote=await post({action:'sample-quote'});
 const deposit=await post({action:'payment',token:quote.token,method:'maya',outcome:'paid'});
 expect(deposit.order).toMatchObject({paid:30000,total:66000,status:'deposit-paid'});
 const balance=await post({action:'payment',token:deposit.token,method:'card',outcome:'paid'});
 expect(balance.order).toMatchObject({paid:66000,total:66000,status:'paid'});
});
test('capture the desktop storefront and mobile order review',async({page},testInfo)=>{
 const capture=(name:string)=>process.env.CAPTURE_DIR?join(process.env.CAPTURE_DIR,name):testInfo.outputPath(name);
 await page.setViewportSize({width:1440,height:930});
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Small charms, big character.'})).toBeVisible();
 await page.screenshot({path:capture('Loop-and-Little-Desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await cart(page);await delivery(page);
 await expect(page.getByRole('heading',{name:'Review order'})).toBeVisible();
 await page.screenshot({path:capture('Loop-and-Little-Mobile-Checkout.png'),fullPage:true});
});

test('saved test order restores after browser refresh',async({page})=>{
 await page.goto('/#custom');
 await page.getByRole('button',{name:'Try a sample deposit'}).click();
 await page.getByRole('button',{name:'Simulate deposit'}).click();
 await expect(page.getByRole('heading',{name:'Test deposit received'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('heading',{name:'Test deposit received'})).toBeVisible();
 await expect(page.getByText('₱360',{exact:true})).toBeVisible();
});
test('an older deposit request cannot pay the balance or change totals',async({request})=>{
 const start=await request.post('/api/checkout',{data:{action:'sample-quote'}});
 const quote=await start.json();
 const payment={action:'payment',token:quote.token,method:'maya',outcome:'paid'};
 const [a,b]=await Promise.all([request.post('/api/checkout',{data:payment}),request.post('/api/checkout',{data:payment})]);
 expect([a.status(),b.status()].sort()).toEqual([200,409]);
 const status=await request.post('/api/checkout',{data:{action:'status',token:quote.token}});
 expect((await status.json()).order).toMatchObject({paid:30000,status:'deposit-paid',version:1});
});
