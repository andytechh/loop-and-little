import {expect,test,type Page} from '@playwright/test';

async function signIn(page:Page,email:string){
 await page.goto('/#sign-in');
 await page.getByLabel('Email').fill(email);
 await page.getByLabel('Password',{exact:true}).fill('fixture-password-only');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Your Custom Clay quotes'})).toBeVisible();
}
test('customer can request and revisit a quote while another account sees only its own',async({browser,request,baseURL})=>{
 const guest=await request.get('/api/account/quotes');
 expect(guest.status()).toBe(401);
 expect(guest.headers()['cache-control']).toMatch(/no-store/);
 expect((await request.post('/api/account/quotes',{headers:{Origin:baseURL!},data:{idea:'Guest quote text'}})).status()).toBe(401);
 const one=await browser.newContext({viewport:{width:390,height:844}});
 const two=await browser.newContext();
 try{
  const buyer=await one.newPage(),other=await two.newPage();
  await signIn(buyer,'one@example.test');
  await expect(buyer.getByText('Maker quote for a clay fox')).toBeVisible();
  await expect(buyer.getByText('Quote ready')).toBeVisible();
  await expect(buyer.getByText('Estimated lead time: 4 days')).toBeVisible();
  await expect(buyer.getByText('Private clay cat quote')).toHaveCount(0);
  await buyer.getByRole('link',{name:'Request a Custom Clay quote',exact:true}).click();
  const idea='Lemon-shaped charm for the local test';
  await buyer.getByLabel('Describe your idea').fill(idea);
  await buyer.getByRole('button',{name:'Request a quote',exact:true}).click();
  await expect(buyer.getByText(idea)).toBeVisible();
  await expect(buyer.getByText('Awaiting review')).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByText(idea)).toBeVisible();
  expect((await one.request.post('/api/account/quotes',{headers:{Origin:baseURL!},data:{idea:'Invalid extra field',state:'quoted'}})).status()).toBe(400);
  expect((await one.request.post('/api/account/quotes',{headers:{Origin:'https://example.test'},data:{idea:'Wrong origin'}})).status()).toBe(403);
  await signIn(other,'two@example.test');
  await expect(other.getByText('Private clay cat quote')).toBeVisible();
  await expect(other.getByText(idea)).toHaveCount(0);
  await buyer.getByRole('button',{name:'Sign out'}).click();
  await expect(buyer.getByRole('heading',{name:'Small charms, big character.'})).toBeVisible();
  expect((await one.request.get('/api/account/quotes')).status()).toBe(401);
 }finally{await one.close();await two.close();}
});


test('authorized staff publishes quote terms to the owner and cannot overwrite newer terms',async({browser,request,baseURL})=>{
 expect((await request.get('/api/staff/quotes')).status()).toBe(401);
 const owner=await browser.newContext(),other=await browser.newContext(),staff=await browser.newContext({viewport:{width:390,height:844}});
 try{
  const customer=await owner.newPage(),unrelated=await other.newPage(),maker=await staff.newPage();
  await signIn(customer,'two@example.test');
  await signIn(unrelated,'one@example.test');
  expect((await other.request.get('/api/staff/quotes')).status()).toBe(403);
  await maker.goto('/staff/quotes');
  await maker.getByRole('link',{name:'Sign in to continue'}).click();
  await maker.getByLabel('Email').fill('staff@example.test');
  await maker.getByLabel('Password',{exact:true}).fill('fixture-password-only');
  await maker.getByRole('button',{name:'Sign in',exact:true}).click();
  const requestCard=maker.getByRole('article').filter({hasText:'Private clay cat quote'});
  await expect(requestCard).toBeVisible();
  const snapshot=await (await staff.request.get('/api/staff/quotes')).json();
  const q=snapshot.quotes.find((quote:{description:string})=>quote.description==='Private clay cat quote');
  const changes={id:q.id,revision:q.revision,total_centavos:78000,deposit_centavos:30000,lead_days:6};
  const headers={Origin:baseURL!};
  expect((await owner.request.patch('/api/staff/quotes',{headers,data:changes})).status()).toBe(403);
  expect((await staff.request.patch('/api/staff/quotes',{headers,data:{...changes,deposit_centavos:90000}})).status()).toBe(400);
  await requestCard.getByLabel('Quote price (PHP)').fill('780');
  await requestCard.getByLabel('Deposit (PHP, optional)').fill('300');
  await requestCard.getByLabel('Lead time (days)').fill('6');
  await requestCard.getByRole('button',{name:'Publish quote'}).click();
  await expect(maker.getByText('Quote saved. The customer can see it in their account.')).toBeVisible();
  await expect(requestCard).toHaveCount(0);
  expect((await staff.request.patch('/api/staff/quotes',{headers,data:{...changes,total_centavos:88000}})).status()).toBe(409);
  await maker.getByRole('button',{name:'Published',exact:true}).click();
  await expect(requestCard.getByText('Current quote:',{exact:false})).toBeVisible();
  await customer.reload();
  const card=customer.getByRole('listitem').filter({hasText:'Private clay cat quote'});
  await expect(card.getByText('Quote ready')).toBeVisible();
  await expect(card).toContainText('780');
  await expect(card).toContainText('300');
  await expect(card.getByText('Estimated lead time: 6 days')).toBeVisible();
  await unrelated.reload();
  await expect(unrelated.getByText('Maker quote for a clay fox')).toBeVisible();
  await expect(unrelated.getByText('Private clay cat quote')).toHaveCount(0);
  await maker.goto('/#account');
  await expect(maker.getByText('You haven’t requested a quote yet.')).toBeVisible();
 }finally{await owner.close();await other.close();await staff.close();}
});


test('invalid confirmation links return to sign-in on the same store host',async({page,request})=>{
 const response=await request.get('/auth/confirm?code=expired-fixture-code',{maxRedirects:0});
 expect(response.status()).toBe(303);
 expect(response.headers().location).toBe('/?auth=failed#sign-in');
 expect(response.headers()['cache-control']).toBe('no-store');
 await page.goto('/auth/confirm?code=expired-fixture-code');
 await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
 await expect(page.getByRole('alert').filter({hasText:'This link could not start a session'})).toContainText('If you already confirmed your email, sign in');
});

test('valid confirmation returns to the signed-in customer history',async({page})=>{
 await page.goto('/auth/confirm?type=email&token_hash=fixture-customer-confirmation');
 await expect(page.getByRole('heading',{name:'Your Custom Clay quotes'})).toBeVisible();
 await expect(page.getByText('Maker quote for a clay fox')).toBeVisible();
 expect(new URL(page.url()).search).toBe('');
});

test('the resend form requests a fresh signup link without exposing account status',async({page})=>{
 let requests=0;
 await page.route('http://127.0.0.1:3231/auth/v1/resend**',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'}});
  requests++;
  expect(route.request().postDataJSON()).toMatchObject({type:'signup',email:'new-customer@example.test'});
  await route.fulfill({status:requests===1?200:429,headers:{'Access-Control-Allow-Origin':'*'},json:requests===1?{}:{error_code:'over_email_send_rate_limit',msg:'Wait'}});
 });
 await page.goto('/#sign-in');
 await page.getByRole('link',{name:'Resend confirmation email'}).click();
 await expect(page.getByRole('heading',{name:'Resend confirmation email'})).toBeVisible();
 await expect(page.getByLabel('Password',{exact:true})).toHaveCount(0);
 await page.getByLabel('Email').fill('new-customer@example.test');
 const response=page.waitForResponse(r=>r.url().includes('/auth/v1/resend')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Send a fresh link'}).click();
 expect((await response).status()).toBe(200);
 await expect(page.getByText('If this account still needs confirmation',{exact:false})).toBeVisible();
 const limited=page.waitForResponse(r=>r.url().includes('/auth/v1/resend')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Send a fresh link'}).click();
 expect((await limited).status()).toBe(429);
 await expect(page.getByText('The shop has reached its email sending limit',{exact:false})).toBeVisible();
 expect(requests).toBe(2);
});
test('signup does not promise email delivery after a generic response',async({page})=>{
 await page.route('http://127.0.0.1:3231/auth/v1/signup**',async route=>{
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  await route.fulfill({status:200,headers,json:{id:'11111111-1111-4111-8111-111111111111',email:'one@example.test',identities:[]}});
 });
 await page.goto('/#sign-up');
 await page.getByLabel('Email').fill('one@example.test');
 await page.getByLabel(/^Password/).fill('fixture-password-only');
 await page.getByRole('button',{name:'Create account',exact:true}).click();
 await expect(page.getByText('If this account needs confirmation',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'Resend confirmation email'})).toBeVisible();
 await page.getByRole('link',{name:'Back to sign in'}).click();
 await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
});

test('signup explains the specific provider error without leaking raw details',async({page})=>{
 let code='over_email_send_rate_limit';
 await page.route('http://127.0.0.1:3231/auth/v1/signup**',async route=>{
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST,OPTIONS'};
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  await route.fulfill({status:code==='over_email_send_rate_limit'?429:400,headers,json:{error_code:code,msg:'RAW internal provider message'}});
 });
 await page.goto('/#sign-up');
 await page.getByLabel('Email').fill('new-customer@example.test');
 await page.getByLabel(/^Password/).fill('fixture-password-only');
 const submit=page.getByRole('button',{name:'Create account',exact:true});
 await submit.click();
 await expect(page.getByText('The shop has reached its email sending limit',{exact:false})).toBeVisible();
 code='email_address_not_authorized';
 await submit.click();
 await expect(page.getByText('test email sender cannot email this address',{exact:false})).toBeVisible();
 code='weak_password';
 await submit.click();
 await expect(page.getByText('Choose a stronger password',{exact:false})).toBeVisible();
 await expect(page.getByText('RAW internal provider message')).toHaveCount(0);
});