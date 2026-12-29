import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'

const config = readFileSync('electron-builder.yml', 'utf8').replace(/\r\n/g, '\n')

test('only the list at the top says what goes in the installer', () => {
  // electron-builder keeps a platform's own "files" apart from the list at the top. When it only has things to leave
  // out, it starts with everything, so all that the list at the top leaves out (.env files, .git…) is put in again.
  const lists = [...config.matchAll(/^( *)files:/gm)].map((m) => m[1])
  assert.deepEqual(lists, [''], 'one "files:", at the top')
})

test('what is private, or only for making Yomi, is left out of the installer', () => {
  const list = /^files:\n((?: {2}.*\n)+)/m.exec(config)?.[1] ?? ''
  for (const rule of [
    '!{.env,.env.*,.npmrc,pnpm-lock.yaml}',
    '!.claude/**',
    '!web-data/**',
    '!supabase/**',
    '!docs/**',
    '!tests/**',
    '!tools/**'
  ])
    assert.ok(list.includes(`- '${rule}'`), rule)
  const rules = list.match(/^ {2}- .*$/gm) ?? []
  assert.ok(
    rules.length > 10 && rules.every((rule) => rule.startsWith("  - '!")),
    'only what to leave out'
  )
})

test('the Linux versions get only the native files of their own kind of computer', () => {
  const list = /^files:\n((?: {2}.*\n)+)/m.exec(config)?.[1] ?? ''
  for (const rule of [
    '!node_modules/onnxruntime-node/bin/napi-v6/!(${platform})/**',
    '!node_modules/onnxruntime-node/bin/napi-v6/*/!(${arch})/**',
    '!node_modules/@img/sharp-linux-*/**',
    '!node_modules/@img/sharp-libvips-linux-*/**',
    '!node_modules/@img/sharp-[${platform}]asm32/**',
    '!node_modules/@img/sharp-*linuxmusl-*/**'
  ])
    assert.ok(list.includes(`- '${rule}'`), rule)
})

test('Linux has the build of sharp that works in Electron, of the same version', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
    dependencies: Record<string, string>
  }
  assert.equal(pkg.dependencies['@img/sharp-wasm32'], pkg.dependencies['sharp'])
})

test('Linux is built as AppImage, deb and rpm, with no arch fixed in the config', () => {
  const linux = /^linux:\n((?: {2}.*\n)+)/m.exec(config)?.[1] ?? ''
  for (const target of ['AppImage', 'deb', 'rpm'])
    assert.match(linux, new RegExp(`^ {4}- ${target}$`, 'm'), target)
  assert.match(linux, /^ {2}executableName: yomi$/m)
  // one build per kind of computer (--x64 / --arm64 on the command line), so npm's native files match it
  assert.doesNotMatch(linux, /^ +arch:/m)
  // the window's id on Wayland is the desktop file's name
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { desktopName?: string }
  assert.equal(pkg.desktopName, 'yomi.desktop')
  // the windows call themselves "yomi": electron-builder writes the same from desktopName, unless it is set here
  assert.doesNotMatch(linux, /StartupWMClass/)
  // sizes desktops look for
  for (const size of [48, 128, 256, 512]) assert.ok(existsSync(`build/icons/${size}x${size}.png`), `${size}`)
})
