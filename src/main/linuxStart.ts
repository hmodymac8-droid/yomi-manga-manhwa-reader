import { app } from 'electron'
import { spawn } from 'child_process'
import { programFile, xwaylandArgs } from './linuxLogic'

/*
 * Imported first by index.ts: on Wayland the installed app starts itself again through XWayland (see xwaylandArgs)
 * before it has opened or read anything. Not while developing or testing: those runs are watched by the program that
 * started them.
 */
const args =
  app.isPackaged && !Object.keys(process.env).some((k) => k.startsWith('MR_') && k !== 'MR_DATADIR')
    ? xwaylandArgs(process.platform, process.env, process.argv.slice(1))
    : null
if (args) {
  const child = spawn(programFile(process.platform, process.env, process.execPath), args, {
    detached: true,
    stdio: 'inherit'
  })
  // (if it can't be started, Yomi goes on as it is: only the mini reader's pin and place are lost)
  if (child.pid !== undefined) {
    child.unref()
    process.exit(0)
  }
  child.on('error', (e) => console.error('[start] could not start through XWayland:', e.message))
}
