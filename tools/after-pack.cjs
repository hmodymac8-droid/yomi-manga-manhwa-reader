/*
 * electron-builder runs this on each version of the app, before the installer is made. The build fails when something
 * the page translation needs is missing, or when anything is inside that isn't part of Yomi (private files above all).
 */
const { existsSync, readdirSync } = require('node:fs')
const { join } = require('node:path')
const asar = require('@electron/asar')

/** All that may be at the top of the app. */
const PARTS = ['node_modules', 'out', 'package.json', 'resources']
const ARCH = { 1: 'x64', 3: 'arm64' }

/** What the page translation needs on each system: onnxruntime's files, sharp's packages, and where libvips is. */
const NATIVE = {
  win32: (arch) => ({
    runtime: ['onnxruntime.dll', 'onnxruntime_binding.node'],
    sharp: [`sharp-win32-${arch}`],
    libvips: [`sharp-win32-${arch}`, /^libvips-42\.dll$/]
  }),
  linux: (arch) => ({
    runtime: [/^libonnxruntime\.so\.1/, 'onnxruntime_binding.node'],
    // (the native build crashes inside Electron on Linux: see src/main/translation/worker.ts)
    sharp: ['sharp-wasm32'],
    libvips: ['sharp-wasm32', /\.wasm$/]
  })
}

function check(resources, platform, arch) {
  const wrong = []
  const want = NATIVE[platform](arch)
  const { files } = asar.getRawHeader(join(resources, 'app.asar')).header
  for (const name of Object.keys(files))
    if (!PARTS.includes(name)) wrong.push(`${name} must not be in the app`)
  if (files.resources?.files['translation-models'])
    wrong.push('the models must not be in the app: they are downloaded')

  const native = join(resources, 'app.asar.unpacked/node_modules')
  const runtime = join(native, 'onnxruntime-node/bin/napi-v6')
  const list = (folder) => (existsSync(folder) ? readdirSync(folder) : [])
  const has = (folder, name) =>
    typeof name === 'string' ? existsSync(join(folder, name)) : list(folder).some((f) => name.test(f))

  const here = join(runtime, platform, arch)
  for (const name of want.runtime) if (!has(here, name)) wrong.push(`${join(here, String(name))} is missing`)
  const [vipsPackage, vips] = want.libvips
  if (!has(join(native, '@img', vipsPackage, 'lib'), vips))
    wrong.push(`${vipsPackage}: libvips is missing`)
  if (!list(join(native, `@img/${want.sharp[0]}/lib`)).some((f) => /\.node(\.js)?$/.test(f)))
    wrong.push(
      `sharp for ${arch} is missing` + (platform === 'win32' ? ' (npm run native:arm64 adds the one for ARM)' : '')
    )
  for (const file of [
    join(resources, 'translation-notices/LICENSE-KIT.md'),
    join(resources, 'translation-notices/THIRD-PARTY.md'),
    join(resources, 'translation-notices/licences/onnxruntime-ThirdPartyNotices.txt')
  ])
    if (!existsSync(file)) wrong.push(`${file} is missing`)

  // only what this kind of computer uses
  const others = [
    ...list(runtime).filter((f) => f !== platform),
    ...list(join(runtime, platform)).filter((f) => f !== arch),
    ...list(join(native, '@img')).filter((f) => f.startsWith('sharp-') && !want.sharp.includes(f))
  ]
  for (const name of others) wrong.push(`${name} is for another kind of computer`)
  return wrong
}

module.exports = async ({ electronPlatformName, appOutDir, arch }) => {
  if (!NATIVE[electronPlatformName]) return
  const wrong = check(join(appOutDir, 'resources'), electronPlatformName, ARCH[arch])
  if (wrong.length > 0)
    throw new Error(`This build of Yomi (${electronPlatformName} ${ARCH[arch]}) is wrong:\n- ${wrong.join('\n- ')}`)
  console.log(`  • checked what is in the app  platform=${electronPlatformName} arch=${ARCH[arch]}`)
}
