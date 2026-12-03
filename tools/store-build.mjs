/*
 * Makes the Microsoft Store version of Yomi: an MSIX package for Intel/AMD PCs and one for ARM PCs (dist/*.appx), to
 * upload in Partner Center. The Store signs them itself, so no certificate is needed here.
 *
 * The package's identity must be exactly the one Partner Center gives the app (Product management → Product identity).
 * Put it in store.json, next to package.json:
 *   { "identityName": "12345Name.Yomi", "publisher": "CN=XXXXXXXX-XXXX-…", "publisherDisplayName": "Your name" }
 * Without store.json a test package is made (a made-up identity: the Store would refuse it).
 *
 *   npm run build:store
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const test = !existsSync('store.json')
const id = test
  ? { identityName: 'Yomi.Test', publisher: 'CN=YomiTest', publisherDisplayName: 'Yomi (test)' }
  : JSON.parse(readFileSync('store.json', 'utf8'))
for (const k of ['identityName', 'publisher', 'publisherDisplayName'])
  if (typeof id[k] !== 'string' || id[k].trim() === '')
    throw new Error(`store.json: "${k}" is missing`)
if (!/^CN=/.test(id.publisher))
  throw new Error('store.json: "publisher" starts with CN= (copy it whole from Partner Center)')

// the packaging tools: the Windows SDK's when it is installed (the copy electron-builder downloads may not be allowed
// to run on this PC)
const kits = 'C:/Program Files (x86)/Windows Kits/10/bin'
if (!process.env.ELECTRON_BUILDER_WINDOWS_KITS_PATH && existsSync(kits)) {
  const sdk = readdirSync(kits)
    .filter((v) => /^10\./.test(v) && existsSync(`${kits}/${v}/x64/makeappx.exe`))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .pop()
  if (sdk) process.env.ELECTRON_BUILDER_WINDOWS_KITS_PATH = `${kits}/${sdk}/x64`
}

if (test)
  console.log(
    'No store.json: making a TEST package (the Store would refuse it). See docs/microsoft-store.md.'
  )
const how = { stdio: /** @type {const} */ ('inherit'), shell: true }
execFileSync('npm', ['run', 'build'], how)
execFileSync('npm', ['run', 'native:arm64'], how)
execFileSync(
  'npx',
  [
    'electron-builder',
    '--win',
    'appx',
    '--x64',
    '--arm64',
    '--publish',
    'never',
    `"-c.appx.identityName=${id.identityName}"`,
    `"-c.appx.publisher=${id.publisher}"`,
    `"-c.appx.publisherDisplayName=${id.publisherDisplayName}"`
  ],
  how
)
console.log(
  test
    ? 'Test packages are in dist/.'
    : 'Store packages are in dist/: upload both .appx files in Partner Center.'
)
