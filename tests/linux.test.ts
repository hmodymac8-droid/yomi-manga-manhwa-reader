import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pipePaths } from '../src/main/discordLogic.ts'
import { programFile, updateAsksPassword, xwaylandArgs } from '../src/main/linuxLogic.ts'
import { neverUsed } from '../src/main/safefile.ts'

test('an AppImage is started again from its file, not from the folder it runs in', () => {
  const env = { APPIMAGE: '/home/me/Yomi.AppImage' }
  assert.equal(programFile('linux', env, '/tmp/.mount_Yomi/yomi'), '/home/me/Yomi.AppImage')
  assert.equal(programFile('linux', {}, '/opt/Yomi/yomi'), '/opt/Yomi/yomi')
  assert.equal(programFile('win32', env, 'C:\\Yomi.exe'), 'C:\\Yomi.exe')
})

test('Wayland goes through XWayland, once, unless it was chosen otherwise or there is none', () => {
  const wayland = { XDG_SESSION_TYPE: 'wayland', WAYLAND_DISPLAY: 'wayland-0', DISPLAY: ':0' }
  const again = xwaylandArgs('linux', wayland, ['--no-sandbox'])
  assert.deepEqual(again, ['--ozone-platform=x11', '--no-sandbox'])
  assert.equal(xwaylandArgs('linux', wayland, again ?? []), null)
  assert.equal(xwaylandArgs('linux', wayland, ['--ozone-platform=wayland']), null)
  assert.equal(xwaylandArgs('linux', { ...wayland, DISPLAY: undefined }, []), null)
  assert.equal(xwaylandArgs('linux', { XDG_SESSION_TYPE: 'x11', DISPLAY: ':0' }, []), null)
  assert.equal(xwaylandArgs('win32', wayland, []), null)
})

test('only packages installed by the system ask for a password', () => {
  assert.equal(updateAsksPassword('linux', 'rpm\n'), true)
  assert.equal(updateAsksPassword('linux', 'deb'), true)
  assert.equal(updateAsksPassword('linux', ''), false)
  assert.equal(updateAsksPassword('win32', 'deb'), false)
})

test('Discord is looked for where Flatpak and Snap put it too', () => {
  const linux = pipePaths('linux', { XDG_RUNTIME_DIR: '/run/user/1000' })
  assert.equal(linux[0], '/run/user/1000/discord-ipc-0')
  assert.ok(linux.includes('/run/user/1000/app/com.discordapp.Discord/discord-ipc-0'))
  assert.ok(linux.includes('/run/user/1000/snap.discord/discord-ipc-9'))
  assert.deepEqual(pipePaths('win32', {}).length, 10)
  assert.equal(pipePaths('win32', {})[3], '\\\\?\\pipe\\discord-ipc-3')
})

test('a new Yomi has no catalog and that is fine; one that was used and lost it is not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'yomi-new-'))
  try {
    const catalog = join(dir, 'catalog.json')
    assert.equal(neverUsed(catalog), true)
    writeFileSync(join(dir, 'progress.json'), '{}')
    writeFileSync(join(dir, 'downloads.json'), '[]')
    assert.equal(neverUsed(catalog), true)
    writeFileSync(join(dir, 'progress.json'), '{"https://a.com/1":{"read":[]}}')
    assert.equal(neverUsed(catalog), false)
    writeFileSync(join(dir, 'progress.json'), '{}')
    mkdirSync(join(dir, 'backups'))
    assert.equal(neverUsed(catalog), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
