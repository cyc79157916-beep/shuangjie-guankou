const { chromium } = require('playwright'); const fs = require('node:fs'); const path = require('node:path');
(async()=>{
 const dir=path.resolve('design/ui-preview/qa');fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 await page.goto('http://127.0.0.1:4178/design/ui-preview/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'开始体验',exact:true}).click();await page.getByRole('alert').waitFor({state:'visible'});
 await page.getByLabel('部门名称',{exact:true}).fill('设计预览部门');await page.getByLabel('姓名',{exact:true}).fill('体验者');
 await page.getByRole('button',{name:'开始体验',exact:true}).click();await page.getByRole('heading',{name:'你的双节旅程'}).waitFor();
 await page.getByRole('button',{name:'继续体验 · 第一章'}).click();await page.locator('[data-choice]').first().click();await page.getByRole('button',{name:'继续下一章',exact:true}).waitFor();
 const results=[];
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844],['portrait-small',375,667],['landscape',844,390],['landscape-small',667,375],['tablet',1024,768]]){
  await page.setViewportSize({width,height});
  for(const screen of ['welcome','home','stage','ending']){
   await page.locator('.preview-bar [data-screen="'+screen+'"]').click();
   await page.locator('main img').first().evaluate(img=>img.decode());
   await page.screenshot({path:path.join(dir,name+'-'+screen+'.png'),fullPage:true,animations:'disabled'});
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
   const verticalOverflow=await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight+1);
   if(width>height&&verticalOverflow)throw Error('Landscape must fit viewport: '+name+' '+screen);
   if(width>height){
    const selector={welcome:'.registration .primary',home:'.home-hero .primary',stage:'.stage-body .primary',ending:'#restart'}[screen];
    const box=await page.locator(selector).boundingBox();
    if(!box||box.y<0||box.y+box.height>height+1)throw Error('Primary action outside viewport: '+name+' '+screen);
    if(screen==='ending'){
     const overlap=await page.evaluate(()=>document.querySelector('.end-hero .lead').getBoundingClientRect().bottom>document.querySelector('.ending-intro').getBoundingClientRect().top+1);
     if(overlap)throw Error('Ending text overlaps: '+name);
    }
   }
   const broken=await page.locator('img').evaluateAll(imgs=>imgs.filter(i=>!i.complete||!i.naturalWidth).length);
   results.push({name,screen,width,height,overflow,verticalOverflow,broken});
   if(overflow||broken)throw Error('Layout/assets failure '+name+' '+screen);
  }
 }
 await page.setViewportSize({width:667,height:375});
 await page.locator('[data-review-page="1"]').click();
 if(await page.locator('.choice-row.is-current .number').textContent()!=='02')throw Error('Choice paging failed');
 await page.locator('[data-review-page="-1"]').click();
 for(const tab of ['risk','regulations','choices']){
  await page.locator('[data-tab="'+tab+'"]').click();
  if(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight+1))throw Error('Tab overflow: '+tab);
  if(tab==='risk'){
   await page.locator('.risk-details summary').click();
   await page.locator('.data-table').waitFor({state:'visible'});
  }
  await page.screenshot({path:path.join(dir,'landscape-small-'+tab+'.png'),animations:'disabled'});
 }
 await page.setViewportSize({width:1440,height:1000});
 for(const ending of ['E1','E2','E5']){
  await page.selectOption('#ending-select',ending);
  await page.screenshot({path:path.join(dir,'desktop-ending-'+ending+'.png'),fullPage:true,animations:'disabled'});
  for(const tab of ['risk','regulations','choices']){
   await page.locator('[data-tab="'+tab+'"]').click();
   await page.locator('[role="tabpanel"]').waitFor();
  }
 }
 await page.locator('[data-tab="choices"]').focus();await page.keyboard.press('ArrowRight');
 if(await page.locator('[data-tab="risk"]').getAttribute('aria-selected')!=='true')throw Error('Tab keyboard failed');
 await page.screenshot({path:path.join(dir,'desktop-risk.png'),fullPage:true,animations:'disabled'});
 await page.selectOption('#ending-select','E2');await page.locator('[data-tab="regulations"]').click();await page.locator('summary').click();
 await page.screenshot({path:path.join(dir,'desktop-regulations.png'),fullPage:true,animations:'disabled'});
 await page.getByRole('button',{name:'重新体验',exact:true}).click();await page.getByRole('heading',{name:'你的双节旅程'}).waitFor();
 await page.getByRole('button',{name:'我的成就',exact:true}).click();await page.locator('dialog[open]').waitFor();await page.getByRole('button',{name:'关闭',exact:true}).click();
 fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify({results,errors,interactions:['registration validation','registration to home','chapter selection and stage summary','ending variants','review tabs','keyboard tabs','restart','dialog'],status:errors.length?'failed':'passed'},null,2));
 await browser.close();if(errors.length)throw Error(errors.join('\n'));console.log('PASS: 24 responsive states; landscape viewport bounds, primary actions, pagination, tabs, form and navigation verified.');
})().catch(e=>{console.error(e);process.exit(1)});
