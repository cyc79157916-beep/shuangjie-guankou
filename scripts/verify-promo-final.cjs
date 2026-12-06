const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const out=path.resolve('output/promo-final');fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({deviceScaleFactor:2});
 const failures=[];page.on('pageerror',e=>failures.push(e.message));
 await page.goto('https://shuangjie-guankou.app.workbuddy.host/promo.html',{waitUntil:'networkidle',timeout:60000});
 const report=[];
 for(const width of [390,1440,768]){
  await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);
  const state=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,images:[...document.images].map(i=>({src:i.src,loaded:i.complete&&i.naturalWidth>0})),reward:document.body.innerText.includes('解锁20个以上成就')&&document.body.innerText.includes('达成完美结局'),link:document.querySelector('a[target="_blank"]').href}));
  report.push(state);
  if(state.scrollWidth>width||state.images.some(i=>!i.loaded)||!state.reward)throw Error(JSON.stringify(state));
  await page.screenshot({path:path.join(out,width===768?'双节关口-扫码宣传长图.png':`preview-${width}.png`),fullPage:true});
 }
 await page.locator('a[href="#scan"]').click();await page.waitForFunction(()=>location.hash==='#scan');
 await page.locator('.qr').screenshot({path:path.join(out,'线上二维码.png')});
 fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({report,failures},null,2));
 await browser.close();console.log(JSON.stringify({out,report,failures}));
})().catch(e=>{console.error(e);process.exit(1)});
