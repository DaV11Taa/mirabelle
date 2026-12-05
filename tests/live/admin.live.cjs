/* Full admin test against REAL data (Firebase + Cloudinary), in a real browser.
 *
 *   npm run test:live                                   # against a local server: npm run build && npm start -- -p 3123
 *   BASE=https://mirabelle-murex.vercel.app npm run test:live
 *
 * Needs .env.local (service account, Cloudinary keys). It creates a temporary admin login, signs in through
 * the real login page and exercises products, photos, reviews, the star filter, opening hours, the tabs and the
 * Admins tab. It changes live data while it runs and puts everything back at the end (the croissant, the hours,
 * test reviews, the invited test login and uploaded photos), even when a check fails.
 * Optional: TRIES (wait rounds, default 15), SHOTDIR (screenshots), SHOT (screenshot on failure),
 * PEER (another server sharing the database, e.g. the live site while BASE is your laptop: checks that a save
 * made on BASE shows on PEER within seconds; needs REVALIDATE_PEERS on BASE). */
const P = require('node:path').join(__dirname, '../..')
// Prefer IPv4: on networks with broken IPv6, Google API calls otherwise stall for minutes (as in scripts/).
require('node:dns').setDefaultResultOrder('ipv4first')
const { chromium } = require(P + '/node_modules/playwright')
const { cert, initializeApp } = require(P + '/node_modules/firebase-admin/lib/app')
const { getAuth } = require(P + '/node_modules/firebase-admin/lib/auth')
const { getFirestore } = require(P + '/node_modules/firebase-admin/lib/firestore')
const crypto = require('crypto')
const seed = require(P + '/src/data/seed.json')

const BASE = process.env.BASE || 'http://localhost:3123'
const TRIES = Number(process.env.TRIES || 15)
const PEER = (process.env.PEER || '').replace(/\/+$/, '')
const { FieldValue } = require(P + '/node_modules/firebase-admin/lib/firestore')
const rawSa = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim()
if (!rawSa) { console.error('FIREBASE_SERVICE_ACCOUNT is missing (.env.local).'); process.exit(1) }
const sa = JSON.parse(rawSa.startsWith('{') ? rawSa : Buffer.from(rawSa, 'base64').toString('utf8'))
initializeApp({ credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }) })
const auth = getAuth(), db = getFirestore()
const email = `mirabelle-e2e-${crypto.randomBytes(3).toString('hex')}@example.com`
const password = crypto.randomBytes(18).toString('base64url')
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const html = async (path, base = BASE) => (await fetch(base + path, { cache: 'no-store' })).text()
let failures = 0
async function eventually(desc, path, test, tries = TRIES, base = BASE) {
  for (let i = 0; i < tries; i++) { if (test(await html(path, base))) return log('✓', desc); await sleep(800) }
  failures++; log('✗', desc)
  const h = await html(path, base), cr = await fetch(base + path, { cache: 'no-store' })
  log('   debug: x-nextjs-cache=', cr.headers.get('x-nextjs-cache'), '| croissant item:', (h.match(/Butter croissant<\/b>.{0,60}/) || ['none'])[0].replace(/<[^>]+>/g, '|'), '| reviews count text:', (h.match(/[0-9]+ reviews?/) || ['none'])[0])
}
const croissantSeed = seed.products.find((p) => p.id === 'croissant')
const DESC = croissantSeed.desc.en

;(async () => {
  let browser, uid, uploadedId = null, snapshot = null, startReviews = 0
  try {
    snapshot = { croissant: (await db.doc('products/croissant').get()).data(), hours: (await db.doc('settings/site').get()).data().hours }
    startReviews = (await db.collection('reviews').where('status', '==', 'published').count().get()).data().count
    uid = (await auth.createUser({ email, password })).uid
    await db.doc(`admins/${uid}`).set({ email, test: true })
    log('temporary test admin created')
    browser = await chromium.launch()
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    await ctx.addCookies([{ name: 'mb_admin_lang', value: 'en', url: BASE }])
    const page = await ctx.newPage()
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    page.on('dialog', (d) => d.accept())

    await page.goto(BASE + '/admin'); await page.waitForURL('**/admin/login', { timeout: 20000 }); log('✓ signed out: /admin sends you to the login page')
    await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByRole('heading', { name: 'Products' }).waitFor({ timeout: 30000 }); log('✓ signed in through the real login page')

    // Tabs switch on the client: no page load, no request to the server, URL shows ?tab=.
    const serverHits = []
    page.on('request', (r) => { const u = new URL(r.url()); if (u.origin === new URL(BASE).origin && !u.pathname.startsWith('/_next/static') && !u.pathname.startsWith('/_next/image')) serverHits.push(r.method() + ' ' + u.pathname + u.search) })
    let inflight = 0
    page.on('request', () => inflight++); page.on('requestfinished', () => inflight--); page.on('requestfailed', () => inflight--)
    page.on('console', (m) => (m.type() === 'warning' || m.type() === 'error') && log('   console', m.type(), m.text().slice(0, 300)))
    page.on('load', () => log('   (full page load)', page.url()))
    const settle = async () => { for (let quiet = 0; quiet < 5; ) { await sleep(100); quiet = inflight <= 0 ? quiet + 1 : 0 } }
    async function openTab(label, tab, heading) {
      await settle()
      await page.evaluate(() => { window.__sameDoc = true })
      serverHits.length = 0
      const started = Date.now()
      await page.locator('nav.a-tabs').getByRole('link', { name: new RegExp('^' + label) }).click()
      await page.getByRole('heading', { name: heading, exact: true }).waitFor({ timeout: 5000 })
      const ms = Date.now() - started
      const same = await page.evaluate(() => window.__sameDoc === true)
      const urlOk = tab === 'products' ? /\/admin$/.test(page.url()) : page.url().endsWith('/admin?tab=' + tab)
      if (same && urlOk && serverHits.length === 0) log(`✓ "${label}" tab opened instantly (${ms} ms, no page load, no server request, URL ${new URL(page.url()).pathname + new URL(page.url()).search})`)
      else { failures++; log(`✗ "${label}" tab: sameDoc=${same} url=${page.url()} requests=${JSON.stringify(serverHits)}`) }
    }

    const row = () => page.locator('li.prow', { hasText: 'Butter croissant' })
    await row().getByText('Available today').click()
    const soldOut = (h) => /Butter croissant<\/b>.{0,80}Sold out/.test(h)
    const priced = (h) => /Butter croissant<\/b>(?:(?!Sold out).){0,80}₾/.test(h)
    await eventually('"Available today" off → site shows croissant as Sold out', '/', soldOut)
    if (PEER) await eventually(`…and ${PEER} shows it too (other server refreshed)`, '/', soldOut, 12, PEER)
    await row().getByText('Available today').click()
    await eventually('"Available today" on → site shows the price again', '/', priced)
    if (PEER) await eventually(`…and ${PEER} shows the price again too`, '/', priced, 12, PEER)

    // A busy owner tapping twice in a row must end where they started.
    await row().getByText('Available today').click()
    await sleep(150)
    await row().getByText('Available today').click()
    await sleep(4000)
    const stored = (await db.doc('products/croissant').get()).data().available
    if (stored === true) log('✓ two fast taps end in the starting state (stored: available)'); else { failures++; log('✗ two fast taps left the product as', stored) }
    await eventually('site agrees after the two fast taps', '/', (h) => /Butter croissant<\/b>(?:(?!Sold out).){0,80}₾/.test(h))
    await row().getByRole('button', { name: /^Edit:/ }).click()
    await page.locator('#f-desc-en').fill(DESC + ' (e2e)')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await eventually('edited description appears on the site', '/', (h) => h.includes('honeycomb crumb. (e2e)'))

    await row().getByRole('button', { name: /^Edit:/ }).click()
    await page.locator('#f-photo').setInputFiles(P + '/public/seed/espresso.jpg')
    await page.locator('button.focus img').waitFor({ timeout: 90000 }); log('✓ photo uploaded straight to Cloudinary (signed)')
    await page.locator('button.focus').click({ position: { x: 100, y: 60 } })
    await page.locator('#f-alt-ka').fill('ტესტური ფოტო'); await page.locator('#f-alt-en').fill('Test photo')
    await page.locator('#f-desc-en').fill(DESC)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await eventually('croissant now has a Cloudinary photo on the site', '/', (h) => /"name":"Butter croissant","description":"[^"]*","image":"https:\/\/res\.cloudinary\.com/.test(h) && !h.includes('(e2e)'))
    uploadedId = (await db.doc('products/croissant').get()).data().image?.publicId ?? null

    await row().getByRole('button', { name: /^Edit:/ }).click()
    await page.getByRole('button', { name: 'Remove photo' }).click()
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await eventually('photo removed from the site', '/', (h) => /"name":"Butter croissant","description":"[^"]*","offers"/.test(h))
    if (uploadedId) {
      const key = Buffer.from(`${process.env.CLOUDINARY_API_KEY}:${process.env.CLOUDINARY_API_SECRET}`).toString('base64')
      const r = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/resources/image/upload/${uploadedId}`, { headers: { Authorization: `Basic ${key}` } })
      if (r.status === 404) log('✓ replaced photo was deleted from Cloudinary'); else { failures++; log('✗ old photo still in Cloudinary, status', r.status) }
    }

    const visitor = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await visitor.goto(BASE + '/#reviews', { waitUntil: 'networkidle' })
    await visitor.waitForFunction(() => window.__mb === true) // page script running = form is interactive
    await visitor.getByLabel('Your name').fill('E2E Tester')
    await visitor.getByRole('button', { name: 'Continue' }).click()
    await visitor.locator('label[for="r5"]').click()
    await visitor.getByLabel('Your review').fill('Automated test review, please ignore.')
    await sleep(3300)
    await visitor.getByRole('button', { name: 'Post review' }).click()
    await visitor.getByText('Your review will appear after a quick check.', { exact: false }).waitFor({ timeout: 20000 }); log('✓ visitor review accepted and waiting for approval')
    await eventually('waiting review is NOT on the site yet', '/', (h) => !h.includes('Automated test review'), 2)

    // A second waiting review with 2 stars (written directly: the form allows one review per minute).
    await db.collection('reviews').add({ name: 'E2E Tester', rating: 2, text: 'Automated two-star test review, please ignore.', lang: 'en', status: 'pending', createdAt: FieldValue.serverTimestamp() })
    await page.reload(); await page.getByRole('heading', { name: 'Products' }).waitFor()
    await openTab('Reviews', 'reviews', 'Reviews')
    // The pending badge comes from the same data: it reloads after an action.
    const card = () => page.locator('li.rcard:visible', { hasText: 'E2E Tester' })
    for (let left = 2; left > 0; left--) {
      await page.waitForFunction((n) => [...document.querySelectorAll('li.rcard')].filter((li) => li.offsetParent && li.textContent.includes('E2E Tester')).length === n, left, { timeout: 20000 })
      await card().first().getByRole('button', { name: 'Publish' }).click()
    }
    await page.waitForFunction(() => ![...document.querySelectorAll('li.rcard')].some((li) => li.offsetParent && li.textContent.includes('E2E Tester')), null, { timeout: 20000 })
    const badge = await page.locator('nav.a-tabs .count').count() ? await page.locator('nav.a-tabs .count').textContent() : '0'
    const pendingNow = (await db.collection('reviews').where('status', '==', 'pending').count().get()).data().count
    if (Number(badge) === pendingNow) log(`✓ the Reviews tab badge matches the waiting reviews (${pendingNow})`); else { failures++; log('✗ badge', badge, 'but pending', pendingNow) }
    await eventually('both published reviews appear on the site and the count goes up by two', '/', (h) => h.includes('Automated test review, please ignore.') && h.includes('Automated two-star test review') && h.includes(`${startReviews + 2} reviews`))
    if (await page.url().endsWith('?tab=reviews')) log('✓ still on the Reviews tab after the actions'); else { failures++; log('✗ tab changed after an action:', page.url()) }

    // Star bars on the public page filter the list.
    const site = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await site.goto(BASE + '/', { waitUntil: 'networkidle' })
    await site.waitForFunction(() => window.__mb === true)
    await site.evaluate(() => window.scrollTo({ top: document.querySelector('#reviews').offsetTop, behavior: 'instant' }))
    const ratingsShown = () => site.locator('#rl li .st').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
    const bar = (n) => site.locator('.dist button').nth(5 - n)
    if (await bar(3).isDisabled() === ((await db.collection('reviews').where('status', '==', 'published').where('rating', '==', 3).count().get()).data().count === 0)) log('✓ bars with no reviews are disabled, others clickable'); else { failures++; log('✗ disabled state of the 3-star bar is wrong') }
    await bar(2).click()
    await sleep(500)
    let shown = await ratingsShown()
    const texts = await site.locator('#rl li p').allTextContents()
    if (shown.length >= 1 && shown.length <= 4 && shown.every((l) => l.startsWith('2 ')) && texts.some((t) => t.includes('two-star test'))) log(`✓ clicking 2★ shows only 2-star reviews (${shown.length}), newest first`)
    else { failures++; log('✗ 2★ filter showed', shown, texts) }
    if ((await bar(2).getAttribute('aria-pressed')) === 'true' && (await site.getByRole('button', { name: 'Show all reviews' }).isVisible()) && !(await site.locator('.pager').count())) log('✓ pressed bar, "Show all reviews" chip, no pager while filtered'); else { failures++; log('✗ filtered UI state wrong') }
    if (process.env.SHOTDIR) await site.locator('.rtop').screenshot({ path: process.env.SHOTDIR + '/rtop-filtered.png' })
    await bar(5).click(); await sleep(500)
    shown = await ratingsShown()
    if (shown.length >= 1 && shown.length <= 4 && shown.every((l) => l.startsWith('5 '))) log(`✓ clicking 5★ shows only 5-star reviews (${shown.length})`); else { failures++; log('✗ 5★ filter showed', shown) }
    await bar(5).click(); await sleep(500)
    if ((await site.locator('.sort select').count()) === 1 && (await ratingsShown()).length === Math.min(4, startReviews + 2)) log('✓ clicking the same bar again shows all reviews'); else { failures++; log('✗ filter did not clear', await ratingsShown()) }
    await bar(2).click(); await site.getByRole('button', { name: 'Show all reviews' }).click(); await sleep(300)
    if ((await site.locator('.sort select').count()) === 1) log('✓ "Show all reviews" clears the filter'); else { failures++; log('✗ chip did not clear') }
    if (process.env.SHOTDIR) { await site.evaluate(() => window.scrollTo({ top: document.querySelector('#reviews').offsetTop, behavior: 'instant' })); await sleep(600); await site.locator('#reviews').screenshot({ path: process.env.SHOTDIR + '/reviews-all.png' }) }
    await site.close()

    await page.getByRole('button', { name: /^Published/ }).click()
    for (let left = 2; left > 0; left--) {
      await page.waitForFunction((n) => [...document.querySelectorAll('li.rcard')].filter((li) => li.offsetParent && li.textContent.includes('E2E Tester')).length === n, left, { timeout: 20000 })
      await card().first().getByRole('button', { name: 'Delete' }).click()
      await page.getByRole('button', { name: 'Yes, delete' }).click()
    }
    await eventually('deleted reviews are gone from the site', '/', (h) => !h.includes('Automated test review') && !h.includes('Automated two-star'))

    await openTab('Business info', 'info', 'Business info')
    // Smallest phones (320px, iPhone SE): every tab fits the width; the opening-hours time boxes aren't squashed.
    await page.setViewportSize({ width: 320, height: 568 })
    for (const [label, heading] of [['Business info', 'Business info'], ['Products', 'Products'], ['Reviews', 'Reviews'], ['Admins', 'Admins'], ['Business info', 'Business info']]) {
      await page.locator('nav.a-tabs').getByRole('link', { name: new RegExp('^' + label) }).click()
      await page.getByRole('heading', { name: heading, exact: true }).waitFor({ timeout: 5000 })
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, times: [...document.querySelectorAll('.a-panel:not([hidden]) input[type=time]')].map((e) => Math.round(e.getBoundingClientRect().width)) }))
      if (r.sw <= r.cw && r.times.every((w) => w >= 100)) log(`✓ 320px phone: "${label}" fits the screen${r.times.length ? ` (time boxes ${Math.min(...r.times)}px+)` : ''}`)
      else { failures++; log(`✗ 320px phone: "${label}" scrollWidth=${r.sw} > ${r.cw} or time boxes ${JSON.stringify(r.times)}`) }
    }
    await page.setViewportSize({ width: 390, height: 844 })
    const sunday = () => page.locator('fieldset.hrow', { hasText: 'Sunday' })
    await sunday().getByText('Closed').click()
    await page.getByRole('button', { name: 'Save' }).first().click()
    await eventually('Sunday closed → hours on the site update', '/', (h) => h.includes('Monday – Saturday: 08:30 – 21:00') && h.includes('Sunday: Closed'))
    await sunday().getByText('Closed').click()
    await page.getByRole('button', { name: 'Save' }).first().click()
    await eventually('Sunday reopened → "Every day" again', '/', (h) => h.includes('Every day, 08:30 – 21:00'))

    // Admins tab: invite someone, get a working "choose a password" link, remove them again.
    const invitee = `mirabelle-invite-${crypto.randomBytes(3).toString('hex')}@example.com`
    await openTab('Admins', 'admins', 'Admins')
    if (await page.locator('li.rcard', { hasText: email }).getByRole('button', { name: 'Remove' }).count()) { failures++; log('✗ your own row offers Remove') } else log('✓ you cannot remove yourself (no Remove on your own row)')
    await page.getByLabel('Their email').fill(invitee)
    await page.getByRole('button', { name: 'Add admin' }).click()
    const linkBox = page.locator('input[readonly]')
    await linkBox.waitFor({ timeout: 30000 })
    const link = await linkBox.inputValue()
    const invited = await auth.getUserByEmail(invitee).catch(() => null)
    const onList = invited && (await db.doc(`admins/${invited.uid}`).get()).exists
    if (/^https:\/\/[^/]+\/__\/auth\/action\?mode=resetPassword&oobCode=/.test(link) && onList) log('✓ invite created the login, put it on the admin list and showed a set-password link')
    else { failures++; log('✗ invite failed', link.slice(0, 60), !!onList) }
    const linkPage = await browser.newPage(); const r = await linkPage.goto(link); log(r && r.ok() ? '✓ the set-password link opens Firebase\'s password page' : '✗ link did not open'); if (!r || !r.ok()) failures++; await linkPage.close()
    await page.locator('li.rcard', { hasText: invitee }).getByRole('button', { name: 'Remove' }).click()
    await page.getByRole('button', { name: 'Yes, delete' }).click()
    await page.locator('li.rcard', { hasText: invitee }).waitFor({ state: 'detached', timeout: 20000 })
    const gone = !(await auth.getUserByEmail(invitee).catch(() => null))
    if (gone) log('✓ removing the invitee deleted their login and admin entry'); else { failures++; log('✗ invitee still exists') }

    // Back button returns to the previous tab without a page load; old tab addresses redirect.
    await page.evaluate(() => { window.__sameDoc = true })
    await page.goBack()
    await page.getByRole('heading', { name: 'Business info', exact: true }).waitFor({ timeout: 5000 })
    if (await page.evaluate(() => window.__sameDoc === true) && page.url().endsWith('?tab=info')) log('✓ Back goes to the previous tab instantly'); else { failures++; log('✗ Back:', page.url()) }
    await openTab('Products', 'products', 'Products')
    await page.goto(BASE + '/admin/reviews')
    if (page.url().endsWith('/admin?tab=reviews') && (await page.getByRole('heading', { name: 'Reviews', exact: true }).isVisible())) log('✓ old /admin/reviews address opens the Reviews tab'); else { failures++; log('✗ old address:', page.url()) }
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL('**/admin/login', { timeout: 20000 }); log('✓ signed out')
    await page.goto(BASE + '/admin'); await page.waitForURL('**/admin/login', { timeout: 20000 }); log('✓ after sign-out the admin page is closed again')
    if (pageErrors.length) { failures++; log('✗ page errors:', pageErrors) } else log('✓ no JavaScript errors')
  } catch (e) {
    failures++; log('✗ test stopped:', e.message.split('\n').filter((l) => /intercepts|waiting|visible|stable|enabled|Timeout|dialog|retrying/i.test(l)).slice(0, 12).join('\n      '))
    try { const pg = browser.contexts()[0].pages()[0]; await pg.screenshot({ path: process.env.SHOT || P + '/test-results/live-failure.png' }); log('screenshot saved; open dialogs:', await pg.locator('dialog[open]').count()) } catch {}
  } finally {
    await browser?.close()
    // Undo everything, whatever happened above.
    if (uid) { await db.doc(`admins/${uid}`).delete(); await auth.deleteUser(uid) }
    // Put back exactly what was there before the test (the live site may have the owner's edits).
    if (snapshot) {
      await db.doc('products/croissant').set(snapshot.croissant)
      await db.doc('settings/site').update({ hours: snapshot.hours })
    }
    for (const d of (await db.collection('reviews').where('name', '==', 'E2E Tester').get()).docs) await d.ref.delete()
    for (const d of (await db.collection('ratelimits').get()).docs) await d.ref.delete()
    for (const u of (await auth.listUsers(100)).users) if (u.email?.startsWith('mirabelle-invite-')) { await db.doc(`admins/${u.uid}`).delete(); await auth.deleteUser(u.uid) }
    log('cleanup done: test admin deleted, croissant/hours restored to their pre-test state, test review and rate-limit records removed')
    console.log(failures ? `\n${failures} check(s) FAILED` : '\nALL CHECKS PASSED')
    process.exit(failures ? 1 : 0)
  }
})()
