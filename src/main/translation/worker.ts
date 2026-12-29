// Copyright (C) 2026 Mohammad Al-Safadi. Used in Yomi with permission: see LICENSE-KIT.md.
/*
 * The reading process. It runs apart from Yomi's windows and main process (Electron's
 * utilityProcess), so reading pages never makes scrolling stutter, and if it ever crashes Yomi goes
 * on. Started by pageReader.ts with one argument: the folder of the reading models.
 *
 * Only this much is here, because onnxruntime and sharp are native. On a computer where one of them
 * cannot be loaded (the Visual C++ runtime is missing, for one), a file that imports them at its
 * top never runs: there would be one crash after another, and no reason given. It imports nothing
 * else of Yomi's but types: anything shared with work.ts would make the built files load this one again.
 */
import Module from 'node:module'
import type { FromWorker } from '../../core/translation/types'

/**
 * On Linux, sharp's native build crashes inside Electron: both bring GLib, and sharp ends up calling an empty address
 * (sharp.pixelplumbing.com/install#electron-and-linux). When it can't be found sharp uses its WebAssembly build, which
 * reads the same pictures and shares nothing with Electron.
 */
if (process.platform === 'linux') {
  const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown }
  const loadAny = loader._load
  loader._load = function (name, ...rest) {
    if (name.startsWith('@img/sharp-linux')) throw new Error(`${name} is not used in Electron`)
    return loadAny.call(this, name, ...rest)
  }
}

/** onnxruntime sends usage data to Microsoft unless this is set before it starts: see workerEnv() in install.ts. */
const load = async (): Promise<unknown> => {
  if (process.env['ORT_DISABLE_TELEMETRY'] !== '1')
    throw new Error('its usage data is not turned off')
  return import('./work')
}

load().catch((e) => {
  const failed: FromWorker = { type: 'error', id: 0, code: 'runtime', message: String(e) }
  process.parentPort.postMessage(failed)
})
