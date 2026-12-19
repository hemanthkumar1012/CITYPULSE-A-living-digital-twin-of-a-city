import {chromium} from 'playwright'
import {AxeBuilder} from '@axe-core/playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'127.0.0.1',port:5197,strictPort:true}})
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
  assert.deepEqual(errors,[])
  console.log('Scenario, undo, routing, keyboard input, plan replay and mobile checks passed')
}finally{
  await browser.close()
  server.httpServer.close()
}

