/*
 * What Yomi does differently on Linux, kept free of Electron so it can be tested on its own.
 */

type Env = Record<string, string | undefined>

/**
 * The program to start for a fresh Yomi. An AppImage runs from a folder that disappears when it closes, so the
 * AppImage file itself is started, not the program inside it.
 */
export function programFile(platform: string, env: Env, execPath: string): string {
  return platform === 'linux' && env['APPIMAGE'] ? env['APPIMAGE'] : execPath
}

/**
 * The arguments to start Yomi again with, or null when it can go on as it is.
 *
 * Wayland doesn't let an app keep a window on top or choose where it opens, and the mini reader needs both. Through
 * XWayland they work as on Windows. The choice is made before any of Yomi's code runs, so Yomi has to be started with
 * it. Someone who picks a platform themselves (--ozone-platform=wayland) keeps it, and so does a desktop without
 * XWayland (no DISPLAY).
 */
export function xwaylandArgs(platform: string, env: Env, args: string[]): string[] | null {
  if (platform !== 'linux' || !env['DISPLAY']) return null
  if (env['XDG_SESSION_TYPE'] !== 'wayland' && !env['WAYLAND_DISPLAY']) return null
  if (args.some((a) => a.startsWith('--ozone-platform'))) return null
  return ['--ozone-platform=x11', ...args]
}

/** Installing a .deb or .rpm asks for the administrator's password; the others replace their own file. */
export function updateAsksPassword(platform: string, packageType: string): boolean {
  return platform === 'linux' && ['deb', 'rpm', 'pacman'].includes(packageType.trim())
}
