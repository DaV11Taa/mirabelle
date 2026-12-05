import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import nextConfig from '../../next.config'

/* Guards on configuration and on how the code is put together: mistakes here would not show up
   in normal tests but could leak secrets, expose data or break the live site. */

const ROOT = join(__dirname, '../..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
function files(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const p = join(dir, name)
    return statSync(join(ROOT, p)).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(name) ? [p] : []
  })
}
const SRC = files('src')
const isClient = (p: string) => /^\s*['"]use client['"]/.test(read(p))

afterEach(() => vi.unstubAllEnvs())

describe('routing (next.config.ts)', () => {
  it('serves English at / and redirects the old addresses permanently', async () => {
    expect(await nextConfig.rewrites!()).toEqual([{ source: '/', destination: '/en' }])
    const redirects = await nextConfig.redirects!()
    expect(redirects).toContainEqual({ source: '/en', destination: '/', permanent: true })
    expect(redirects).toContainEqual({ source: '/en/:path*', destination: '/:path*', permanent: true })
    expect(redirects).toContainEqual({ source: '/admin/:tab(reviews|info|admins)', destination: '/admin?tab=:tab', permanent: true })
  })
  it('sends security headers on every page', async () => {
    const all = (await nextConfig.headers!()).find((h) => h.source === '/:path*')!
    const h = Object.fromEntries(all.headers.map((x) => [x.key, x.value]))
    expect(h['X-Content-Type-Options']).toBe('nosniff')
    expect(h['X-Frame-Options']).toBe('DENY')
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(h['Permissions-Policy']).toContain('camera=()')
    const csp = h['Content-Security-Policy'] ?? h['Content-Security-Policy-Report-Only']
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("frame-src https://www.google.com")
    expect(csp).toContain('https://res.cloudinary.com')
  })
  it('public pages refresh in the background at least every 15 minutes', () => {
    const site = nextConfig.cacheLife!.site as { revalidate: number }
    expect(site.revalidate).toBeLessThanOrEqual(900)
  })
  it('keeps the admin out of search engines', async () => {
    const admin = (await nextConfig.headers!()).filter((h) => h.source.startsWith('/admin'))
    expect(admin.map((h) => h.source).sort()).toEqual(['/admin', '/admin/:path*'])
    for (const h of admin) expect(h.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' })
  })
  it('does not advertise the framework', () => {
    expect(nextConfig.poweredByHeader).toBe(false)
  })
})

describe('robots, sitemap and manifest', () => {
  it('robots.txt keeps crawlers out of /admin and /api, and lists the sitemap only at launch', async () => {
    const robots = (await import('@/app/robots')).default
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://mirabelle.ge')
    vi.stubEnv('ALLOW_INDEXING', 'false')
    expect(robots()).toEqual({ rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] }] })
    vi.stubEnv('ALLOW_INDEXING', 'true')
    expect(robots().sitemap).toBe('https://mirabelle.ge/sitemap.xml')
  })
  it('the sitemap lists both languages with links between them', async () => {
    const sitemap = (await import('@/app/sitemap')).default
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://mirabelle.ge')
    const entries = sitemap()
    expect(entries.map((e) => e.url)).toEqual(['https://mirabelle.ge/', 'https://mirabelle.ge/ka'])
    for (const e of entries) expect(e.alternates?.languages).toEqual({ en: 'https://mirabelle.ge/', ka: 'https://mirabelle.ge/ka', 'x-default': 'https://mirabelle.ge/' })
  })
  it('the web manifest has a name, colours and icons', async () => {
    const m = (await import('@/app/manifest')).default()
    expect(m).toMatchObject({ short_name: 'Mirabelle', start_url: '/', theme_color: '#661e24' })
    expect(m.icons!.length).toBeGreaterThanOrEqual(2)
  })
})

describe('database and hosting settings', () => {
  it('Firestore rules deny all browser access', () => {
    const rules = read('firestore.rules').replace(/\/\/.*$/gm, '')
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/)
    expect(rules).not.toMatch(/if true|request\.auth != null/)
  })
  it('runs in Frankfurt next to Firestore', () => {
    expect(JSON.parse(read('vercel.json')).regions).toEqual(['fra1'])
  })
  it('pins Node 24 and the CommonJS-compatible jose that Vercel needs for sign-in', () => {
    const pkg = JSON.parse(read('package.json'))
    expect(pkg.engines.node).toBe('24.x')
    expect(pkg.overrides['jwks-rsa'].jose).toBe('5.10.0')
  })
})

describe('secrets', () => {
  it('git ignores env files and service-account keys', () => {
    const ignore = read('.gitignore')
    for (const line of ['.env', '.env.*', '!.env.example', '*firebase-adminsdk*.json', '.vercel']) expect(ignore).toContain(line)
  })
  it('no secret file is committed', () => {
    const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n')
    expect(tracked.filter((f) => /(^|\/)\.env(?!\.example$)|adminsdk|service-account|\.pem$|\.key$/.test(f))).toEqual([])
  })
  it('no private key or API secret is written in the source', () => {
    for (const f of [...SRC, ...files('scripts'), 'next.config.ts', '.env.example']) {
      const text = read(f)
      expect(text, f).not.toMatch(/-----BEGIN [A-Z ]*PRIVATE KEY-----/)
      expect(text, f).not.toMatch(/"private_key"\s*:\s*"/)
      expect(text, f).not.toMatch(/AIza[0-9A-Za-z_-]{35}/) // Google API key
    }
  })
  it('server secrets are read only in server code', () => {
    const secret = /process\.env\.(FIREBASE_SERVICE_ACCOUNT|CLOUDINARY_API_KEY|CLOUDINARY_API_SECRET|IP_HASH_SALT|REVALIDATE_SECRET)\b/
    const users = SRC.filter((f) => secret.test(read(f)))
    expect(users.length).toBeGreaterThan(0)
    for (const f of users) expect(f, f).toMatch(/^src\/lib\/server\//)
  })
  it('only public settings are exposed to the browser (NEXT_PUBLIC_*)', () => {
    const exposed = new Set(SRC.flatMap((f) => [...read(f).matchAll(/process\.env\.(NEXT_PUBLIC_\w+)/g)].map((m) => m[1])))
    expect([...exposed].sort()).toEqual([
      'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME',
      'NEXT_PUBLIC_FIREBASE_API_KEY',
      'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
      'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
      'NEXT_PUBLIC_SITE_URL',
    ])
  })
  it('.env.example documents every setting the code reads', () => {
    const example = read('.env.example')
    const used = new Set(SRC.flatMap((f) => [...read(f).matchAll(/process\.env\.(\w+)/g)].map((m) => m[1])))
    for (const name of used) {
      if (['NODE_ENV', 'DATA_SOURCE', 'VERCEL_URL', 'VERCEL_PROJECT_PRODUCTION_URL'].includes(name)) continue
      expect(example, name).toMatch(new RegExp(`^${name}=`, 'm'))
    }
  })
})

describe('server code stays on the server', () => {
  const serverModules = SRC.filter((f) => f.startsWith('src/lib/server/') && !f.startsWith('src/lib/server/actions/'))
  it('every server module is marked server-only (a browser import fails the build)', () => {
    for (const f of serverModules) expect(read(f), f).toMatch(/^import 'server-only'/m)
  })
  it('every Server Action file starts with "use server"', () => {
    for (const f of SRC.filter((p) => p.startsWith('src/lib/server/actions/'))) expect(read(f), f).toMatch(/^'use server'/)
  })
  it('browser components import server code only through Server Actions', () => {
    for (const f of SRC.filter(isClient)) {
      // `import type` is erased at build time, so it never reaches the browser.
      for (const [, spec] of read(f).matchAll(/^import (?!type )[^;]*?from '([^']+)'/gms)) {
        if (/lib\/server\//.test(spec) || /^\.\.?\/server\//.test(spec)) expect(spec, `${f} imports ${spec}`).toMatch(/server\/actions\//)
        expect(spec, `${f} imports ${spec}`).not.toMatch(/^(firebase-admin|cloudinary|node:)/)
      }
    }
  })
  it('raw HTML is injected only for the theme boot script and JSON-LD (escaped)', () => {
    const users = SRC.filter((f) => read(f).includes('dangerouslySetInnerHTML')).map((f) => relative('src', f)).sort()
    expect(users).toEqual(['app/(site)/[lang]/layout.tsx', 'app/(site)/[lang]/page.tsx'])
    expect(read('src/app/(site)/[lang]/page.tsx')).toMatch(/dangerouslySetInnerHTML=\{\{ __html: serializeJsonLd\(/)
  })
  it('no leftover console.log or debugger', () => {
    for (const f of SRC) expect(read(f), f).not.toMatch(/console\.log\(|\bdebugger\b/)
  })
})
