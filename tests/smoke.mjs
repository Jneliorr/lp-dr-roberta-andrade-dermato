import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

let browser
before(async () => {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
})
after(async () => { await browser?.close() })

// Simulate HTTP origins from the local build. No network, GTM or WhatsApp requests.
async function preview(t, host = 'localhost', folder = '.') {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true
  })
  page.setDefaultTimeout(5000)
  const errors = []
  const paths = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(async () => { await page.close(); assert.deepEqual(errors, []) })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname !== host) return route.abort()
    paths.push(url.pathname)
    return route.fulfill({ path: folder + url.pathname })
  })
  await page.goto('http://' + host + '/index.html')
  await page.waitForSelector('.floating-whatsapp', {state: 'attached'})
  await page.evaluate(() => document.fonts.ready)
  return { page, paths }
}

test('Sem transbordamento, sem Linktree e sem WebGL em movimento reduzido', async t => {
  const { page, paths } = await preview(t)
  assert.equal(await page.locator('a[href*="linktr.ee"]').count(), 0)
  for (const width of [320, 375, 390, 480, 520, 600, 700, 760, 768, 1020, 1021, 1151, 1281, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }
  await page.locator('.photo-arc').scrollIntoViewIfNeeded()
  assert(!paths.includes('/assets/ogl.mjs'))
})

test('Publicação dos casos autorizados e navegação no comparador', async t => {
  const { page, paths } = await preview(t, 'public.test', 'dist')
  if (!existsSync('assets/resultados/1-antes.webp')) {
    assert(!existsSync('dist/assets/resultados'))
    assert.equal(await page.locator('#resultados').count(), 0)
    assert(!paths.some(url => url.includes('/resultados/')))
    return
  }
  const { readdirSync } = await import('node:fs')
  assert.deepEqual(readdirSync('dist/assets/resultados').sort(), [
    '1-antes.webp','1-depois.webp','2-antes.webp','2-depois.webp','3-antes.webp','3-depois.webp','4-reel.jpg','5-antes.webp','5-depois.webp','6-antes.webp','6-depois.webp','consulta.webp','led.webp'
  ])
  await page.waitForSelector('.clinical-posts img')
  for (const img of await page.locator('.clinical-posts img').all()) {
    await img.scrollIntoViewIfNeeded()
    await page.waitForFunction(el => el.naturalWidth > 0, await img.elementHandle(), {timeout: 3000})
  }
  assert.equal(await page.locator('.clinical-posts a').count(), 3)
  assert.equal(await page.locator('.case-thumb').count(), 5)
  const slider = page.getByRole('slider')
  await slider.press('Home')
  assert.equal(await slider.inputValue(), '0')
  await page.getByLabel('Próximo caso').click()
  assert.equal(await slider.inputValue(), '50')
  assert(await page.locator('a[href*="DdpNJcfiYcw"]').isVisible())
})

test('Roda, teclado, foco, zoom e filtros', async t => {
  const { page } = await preview(t)
  const arc = page.locator('.photo-arc')
  const selected = arc.locator('button[tabindex="0"]')
  const wheel = deltaY => arc.evaluate((el, deltaY) =>
    el.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true })), deltaY)
  const count = () => page.locator('.gallery-controls small').textContent()
  await arc.scrollIntoViewIfNeeded()
  assert(await wheel(-60))
  assert(!await wheel(15))
  assert.equal(await count(), '1 / 7')
  assert(!await wheel(18))
  assert.equal(await count(), '2 / 7')
  await selected.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await count(), '7 / 7')
  assert(await wheel(90))
  await page.keyboard.press('Enter')
  await page.getByLabel('Ampliar para 2x').click()
  assert(await page.locator('.photo-scroll').evaluate(e => e.scrollTop > 0 && e.scrollLeft > 0))
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('.viewer small').textContent(), '1 / 7')
  await page.keyboard.press('Escape')
  await page.locator('.viewer').waitFor({ state: 'detached' })
  assert(await selected.evaluate(el => el === document.activeElement))
  await page.locator('.filters button').last().click()
  assert(await page.locator('.gallery-controls button').first().isHidden())
  assert.equal(await page.locator('.photo-arc button').count(), 1)
})

test('Concierge, links e métricas sem dados de contato', async t => {
  const { page } = await preview(t)
  await page.locator('[data-professional]').click()
  await page.locator('.booking-dialog .booking-options button').first().click()
  const option = page.locator('.booking-dialog a').first()
  const url = new URL(await option.getAttribute('href'))
  assert.equal(url.pathname, '/5521983783178')
  assert.match(url.searchParams.get('text'), /com a doutora em Niterói/)
  await page.evaluate(() => document.addEventListener('click', event => event.preventDefault(), { once: true, capture: true }))
  await option.click()
  assert(await page.locator('.booking-dialog').isHidden())
  assert.deepEqual(await page.evaluate(() => window.dataLayer), [
    { event: 'abrir_agendamento', area: 'geral' },
    { event: 'clique_whatsapp', area: 'Dermatologia estética' }
  ])
})

test('Procedimento, unidade e contato preservam as escolhas feitas', async t => {
  const { page } = await preview(t)
  const modal = page.locator('.booking-dialog')
  const message = async n => new URL(await modal.locator('a').nth(n).getAttribute('href')).searchParams.get('text')
  await page.locator('.treatment-list details').nth(1).locator('summary').click()
  await page.locator('.treatment-list details[open] a').click()
  assert.match(await message(1), /em São Gonçalo.*preenchimento/)
  assert.doesNotMatch(await message(2), /São Gonçalo|Niterói/)
  await page.keyboard.press('Escape')
  await page.locator('[data-unit="Niterói"]').click()
  assert.match(await message(1), /dermatologia clínica em Niterói/)
  await page.keyboard.press('Escape')
  await page.locator('#contact-options button').last().click()
  assert.match(await message(0), /dúvidas.*Niterói/)
  await page.keyboard.press('Escape')
  await page.locator('.primary').click()
  await modal.locator('.booking-options button').nth(2).click()
  assert.match(await message(1), /cabelos e unhas em São Gonçalo/)
  await modal.locator('.back').click()
  assert.equal(await modal.locator('.booking-options button').count(), 5)
  await page.keyboard.press('Escape')
  assert(await page.locator('.primary').evaluate(e => e === document.activeElement))
})

test('Abertura e navegação em telas pequenas', async t => {
  const { page } = await preview(t)
  await page.locator('.floating-whatsapp').waitFor({state:'hidden'})
  assert(await page.locator('.identity').evaluate(el => el.getBoundingClientRect().bottom < innerHeight))
  await page.locator('.menu-toggle').click()
  await page.locator('#menu a[href="#tratamentos"]').click()
  await page.locator('.floating-whatsapp').waitFor()
  assert(await page.locator('#menu').isHidden())
  await page.locator('.floating-whatsapp').tap()
  await page.locator('dialog[open]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#agendar').scrollIntoViewIfNeeded()
  await page.locator('.floating-whatsapp').waitFor({state:'hidden'})
})
