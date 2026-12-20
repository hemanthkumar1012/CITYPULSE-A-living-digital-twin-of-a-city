import {chromium} from 'playwright'
import {AxeBuilder} from '@axe-core/playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'

import {test} from 'node:test'
import {existsSync} from 'node:fs'
import {build} from 'vite'

test('Port Azure and Lab browser regression and axe scans',async t=>{
  if(!process.env.BROWSER_CHANNEL && !existsSync(chromium.executablePath())){
    if(process.env.CI || process.env.REQUIRE_BROWSER)assert.fail('Install Playwright Chromium first')
    return t.skip('Run npx playwright install chromium to enable the browser test')
  }
  if(!existsSync('dist/index.html'))await build()
  const server=await preview({preview:{host:'127.0.0.1',port:5197,strictPort:true}})
  t.after(()=>server.httpServer.close())
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,args:['--enable-unsafe-swiftshader']})
  const errors=[]
  try{
    const ctx=await browser.newContext({viewport:{width:1360,height:850},reducedMotion:'reduce'})
    const page=await ctx.newPage()
    page.setDefaultTimeout(30000)
    page.on('pageerror',e=>errors.push(e.message))
    const root='http://127.0.0.1:5197/'
    async function audit(name){
      const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
      console.log(name,result.violations.length,'axe rule failures')
      for(const v of result.violations){
        console.log(v.id,v.nodes.slice(0,3).map(n=>n.target))
        errors.push(name+' '+v.id)
      }
    }
    await page.goto(root+'#480.closed-111.metro-62.health-72')
    await page.locator('.row').first().waitFor()
    assert.equal(await page.textContent('#money'),'$43M')
    await audit('Port Azure')
    await page.click('#compare')
    assert.match(await page.innerText('article'),/47.8%/)
    await page.keyboard.press('Escape')
    await page.click('#undo')
    assert.equal(await page.textContent('#money'),'$73M')
    await page.click('#lab')
    await page.waitForSelector('#results')
    assert.match(await page.innerText('#status'),/276/)
    await audit('Access Lab')
    await page.click('#stress')
    await audit('Plan comparison')
    await page.locator('.alternative').last().click()
    assert.match(await page.textContent('#status'),/H \+ I/)
    await page.locator('#cases button').last().click()
    await page.selectOption('#destination','81')
    await page.waitForSelector('.route')
    assert.match(await page.innerText('tbody'),/\b61\b/)
    await page.click('#block')
    await page.selectOption('#notice select','2194')
    const closedPlan=page.url()
    assert.match(closedPlan,/road=2194/)
    assert.match(closedPlan,/off=I/)
    await page.reload()
    await page.waitForSelector('.closure')
    assert.equal(await page.inputValue('#destination'),'81')
    assert.match(await page.innerText('#route-result'),/min/)
    assert.equal(await page.locator('.failed').textContent(),'I')
    const download=page.waitForEvent('download')
    await page.click('#export')
    assert.equal((await download).suggestedFilename(),'citypulse-outages.csv')
    await page.click('#block')
    assert.equal(await page.locator('.closure').count(),0)
    await page.selectOption('#count','3')
    await page.selectOption('#goal','p90')
    await page.click('#run')
    assert.match(await page.innerText('#status'),/2,024/)
    const saved=page.url()
    const measure=await page.innerText('tbody')
    await page.click('#clear')
    await page.focus('[aria-label="Site A"]')
    await page.keyboard.press('Enter')
    assert.equal(await page.getAttribute('[aria-label="Site A"]','aria-pressed'),'true')
    await page.setViewportSize({width:390,height:844})
    await page.goto(saved)
    await page.waitForSelector('#results')
    assert.equal(await page.innerText('tbody'),measure)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await audit('Mobile lab')
    for(const width of [320,390,768,1024]){
      await page.setViewportSize({width,height:800})
      const separated=await page.evaluate(()=>{
        const pins=Array.from(document.querySelectorAll('#map button'),b=>b.getBoundingClientRect())
        return pins.length===25 && pins.every((a,i)=>pins.slice(i+1).every(b=>
          Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)>=(a.width+b.width)/2))
      })
      assert.ok(separated,'Overlapping pins at '+width)
    }
    assert.deepEqual(errors,[])
    console.log('Scenario, undo, routing, keyboard input, plan replay and mobile checks passed')
  }finally{
    await browser.close()

  }


})
