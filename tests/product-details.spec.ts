import {expect,test} from '@playwright/test';

for(const viewport of [{width:375,height:812},{width:1280,height:900}]){
 test('product details and size comparison at '+viewport.width+'px',async({page})=>{
  await page.setViewportSize(viewport);
  await page.goto('/#shop');
  await page.getByRole('link',{name:'Small Hirono',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Small Hirono',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Small Hirono',exact:true})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  await page.getByRole('button',{name:'Increase quantity'}).click();
  await page.getByRole('button',{name:'Add to cart',exact:true}).click();
  await expect(page.getByRole('link',{name:'Cart, 2 items'})).toBeVisible();
  await page.getByRole('link',{name:/View Large Hirono/}).click();
  await expect(page.getByRole('heading',{name:'Large Hirono',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Large Hirono',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Cart, 2 items'})).toBeVisible();
 });
}
test('search links preserve the search and explain the surprise listing',async({page})=>{
 await page.goto('/#search');
 await page.getByRole('searchbox').fill('Random');
 await page.getByRole('link',{name:'Random Design',exact:true}).click();
 await expect(page.getByText('The maker picks the exact piece.',{exact:false})).toBeVisible();
 await page.getByRole('link',{name:'Back to search'}).click();
 await expect(page.getByRole('searchbox')).toHaveValue('Random');
 await page.goto('/#product?item=unknown-product');
 await expect(page.getByRole('heading',{name:'Product not available'})).toBeVisible();
});