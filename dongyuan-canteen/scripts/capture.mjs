import puppeteer from 'puppeteer-core'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const URL = 'http://127.0.0.1:5178/'
const OUT = 'C:/Users/39731/WorkBuddy/2026-11-25-09-42-42/dongyuan-canteen/shots'

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--hide-scrollbars',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
})

const errors = []
const page = await browser.newPage()
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})

await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })

const boot = await page.evaluate(() => !!document.querySelector('.boot'))
await new Promise((r) => setTimeout(r, 5000))
await page.screenshot({ path: `${OUT}/home.png` })

const report = { hadBootOverlay: boot }

await page.mouse.click(437, 330)
await new Promise((r) => setTimeout(r, 2400))
report.threeDClick = await page.evaluate(() => document.querySelector('.panel h2')?.textContent?.trim() || null)
report.queueChip = await page.evaluate(() => document.querySelector('.qlevel')?.textContent?.trim() || null)
await page.screenshot({ path: `${OUT}/click-3d.png` })

await page.keyboard.press('Escape')
await new Promise((r) => setTimeout(r, 900))
report.escClosed = await page.evaluate(() => !document.querySelector('.panel'))

await page.click('.board li:nth-child(3)')
await new Promise((r) => setTimeout(r, 2200))
report.panelFromList = await page.evaluate(() => !!document.querySelector('.panel'))

const adds = await page.$$('.dish .add')
if (adds.length) await adds[0].click()
await new Promise((r) => setTimeout(r, 700))
report.tray = await page.evaluate(() => document.querySelector('.tray')?.textContent?.replace(/\s+/g, ' ').trim() || null)
await page.screenshot({ path: `${OUT}/panel.png` })

await page.click('.chips button:nth-child(2)')
await new Promise((r) => setTimeout(r, 600))
report.filterActive = await page.evaluate(() => document.querySelector('.chips .on')?.textContent?.trim() || null)

report.sinceUpdate = await page.evaluate(() => document.querySelector('.stats .live span')?.textContent?.trim() || null)

// 刷新排队：验证数字会变
const before = await page.evaluate(() => document.querySelector('.board-head span')?.textContent || '')
await page.evaluate(() => {
  const btns = Array.from(document.querySelectorAll('.board-foot button'))
  const b = btns.find((x) => x.textContent.includes('刷新'))
  b && b.click()
})
await new Promise((r) => setTimeout(r, 1200))
const after = await page.evaluate(() => document.querySelector('.board-head span')?.textContent || '')
report.queueRefresh = { before, after }

report.fps = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let n = 0
      const t0 = performance.now()
      function tick() {
        n++
        if (performance.now() - t0 < 1200) requestAnimationFrame(tick)
        else resolve(Math.round((n * 1000) / (performance.now() - t0)))
      }
      requestAnimationFrame(tick)
    }),
)

// 移动端
const mobile = await browser.newPage()
await mobile.setViewport({ width: 420, height: 850, deviceScaleFactor: 2 })
mobile.on('pageerror', (e) => errors.push('mobile: ' + e.message))
await mobile.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
await new Promise((r) => setTimeout(r, 4500))
await mobile.screenshot({ path: `${OUT}/mobile-home.png` })
await mobile.tap('.board li:nth-child(3)')
await new Promise((r) => setTimeout(r, 400))
const mobileStallId = await mobile.evaluate(() => {
  const el = document.querySelector('.board li')
  return el ? 'board' : 'none'
})
await mobile.evaluate(() => {
  const app = document.querySelector('#app').__vue_app__
  return null
})
await new Promise((r) => setTimeout(r, 2200))
report.mobilePanel = await mobile.evaluate(() => {
  const p = document.querySelector('.panel')
  if (!p) return null
  const r = p.getBoundingClientRect()
  return { title: p.querySelector('h2')?.textContent?.trim(), top: Math.round(r.top), h: Math.round(r.height) }
})
await mobile.screenshot({ path: `${OUT}/mobile-panel.png` })
report.mobileBoardHidden = await mobile.evaluate(() => {
  const b = document.querySelector('.board')
  return b ? getComputedStyle(b).display : 'none'
})
report.mobileStallHint = mobileStallId

console.log(JSON.stringify(report, null, 2))
console.log('errors:', errors.length ? errors.slice(0, 6) : 'none')

await browser.close()
