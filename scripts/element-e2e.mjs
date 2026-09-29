import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const out="docs/review/element-energy";await mkdir(out,{recursive:true});
const results=[];
try{
 for(const [name,width,height,reducedMotion] of [["mobile",390,844,"no-preference"],["desktop",1440,1000,"reduce"]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width===390,hasTouch:width===390,reducedMotion});
  await page.goto("http://127.0.0.1:5202/");
  await page.getByRole("button",{name:"填入臺南驗收示例"}).click();
  await page.locator(".submit-button").click();
  await page.locator(".energy-row").first().waitFor();
  assert.equal(await page.locator(".energy-row").count(),5);
  assert.equal(await page.locator(".chart-relations-section").getAttribute("open"),null);
  await page.locator("#element-energy").scrollIntoViewIfNeeded();
  await page.waitForTimeout(850);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const readingHeight=await page.evaluate(()=>document.querySelector(".energy-focus").getBoundingClientRect().bottom-document.querySelector("#element-energy").getBoundingClientRect().top);
  if(width===390)assert(readingHeight<=844*1.5);
  if(reducedMotion==="reduce")assert.equal(await page.locator(".energy-track i").first().evaluate(el=>getComputedStyle(el).animationName),"none");
  await page.locator("#element-energy").screenshot({path:out+"/"+name+"-energy.png"});
  await page.getByText("查看進階命盤關係",{exact:true}).click();
  assert.notEqual(await page.locator(".chart-relations-section").getAttribute("open"),null);
  assert.equal(await page.locator(".relation-row").count()>0,true);
  await page.locator(".energy-cta a").click();
  await page.getByRole("heading",{name:"八字命書",exact:true}).waitFor();
  await page.locator(".line-fallback-link").waitFor();
  results.push({name,passed:true,readingHeight,checks:["free-chart","five-levels","collapsed-relations","no-overflow","same-chart-product",reducedMotion]});
  await page.close();
 }
 await writeFile(out+"/checks.json",JSON.stringify(results,null,2));console.log(JSON.stringify(results));
}finally{await browser.close();}
