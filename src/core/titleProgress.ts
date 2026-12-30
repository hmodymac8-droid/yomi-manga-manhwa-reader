import { chapterNumber, normalizeTitle } from './repair'

/*
 * One reading position per title, whichever of your sites it was read on. Each site keeps its own record (chapters are
 * known by their addresses); here the records of one title are put together, and matched to another site's chapters by
 * their numbers. Pure logic, so it can be tested.
 */

export interface ReadRecord {
  seriesUrl: string
  sourceId: string
  title: string
  chapterUrl: string
  chapterTitle: string
  pos: number
  read: string[]
  /** What the finished chapters are called on any site: see chapterRef(). */
  refs?: string[]
  updatedAt: number
}

interface ChapterLike {
  title: string
  url: string
  alts?: string[]
}

/** A title without spaces and punctuation: "Stepmother’s", "Stepmothers" and "Stepmother S" are one title. */
const keys = new Map<string, string>()
export function looseTitle(title: string): string {
  let k = keys.get(title)
  if (k === undefined) {
    if (keys.size > 5000) keys.clear()
    keys.set(title, (k = normalizeTitle(title ?? '').replace(/ /g, '')))
  }
  return k
}

const SEASON = /(?:\bseason|\bs|الموسم|موسم)\s*\.?\s*(\d+)\b/i

/** A chapter's number, with its season when it has one ("12", "s2:5"); null without a number. */
export function chapterRef(title: string): string | null {
  const n = chapterNumber(title)
  if (n === null || !Number.isFinite(n)) return null
  const season = SEASON.exec(title.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))
  return season ? `s${Number(season[1])}:${n}` : String(n)
}

const split = (ref: string): { season: string; n: string } => {
  const i = ref.indexOf(':')
  return i < 0 ? { season: '', n: ref } : { season: ref.slice(0, i), n: ref.slice(i + 1) }
}

function byNumber(refs: Iterable<string>): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>()
  for (const r of refs) {
    const { season, n } = split(r)
    const s = out.get(n)
    if (s) s.add(season)
    else out.set(n, new Set([season]))
  }
  return out
}

/**
 * Tells whether a chapter is one of `refs`. A site that numbers by season and one that doesn't can only be matched
 * while the number is in one season: "Chapter 5" is not guessed to be season 1's or 2's.
 */
function matcher(refs: Iterable<string>, list: readonly ChapterLike[]): (c: ChapterLike) => boolean {
  const wanted = byNumber(refs)
  const here = byNumber(list.map((c) => chapterRef(c.title)).filter((r): r is string => r !== null))
  return (c) => {
    const ref = chapterRef(c.title)
    if (ref === null) return false
    const { season, n } = split(ref)
    const w = wanted.get(n)
    if (!w) return false
    if (w.has(season)) return true
    return w.size === 1 && here.get(n)?.size === 1 && (season === '' || w.has(''))
  }
}

/**
 * The records of one title as one, seen from the site at `seriesUrl`: your place is the latest on any site, and every
 * chapter finished on any of them is finished. Null when none was read.
 */
export function mergeRecords<T extends ReadRecord>(
  records: readonly T[],
  seriesUrl: string,
  refsOf: (r: T) => string[] = (r) => r.refs ?? []
): (T & { lastSeriesUrl: string; lastSourceId: string }) | null {
  if (records.length === 0) return null
  const last = records.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a))
  return {
    ...last,
    seriesUrl,
    read: [...new Set(records.flatMap((r) => r.read))],
    refs: [...new Set(records.flatMap((r) => refsOf(r)))],
    lastSeriesUrl: last.seriesUrl,
    lastSourceId: last.sourceId
  }
}

/**
 * A title's progress in the addresses of the chapters of one site's list: what is finished, and the chapter you are in.
 * (When the list doesn't have that chapter its address stays the other site's: see continueIn.)
 */
export function progressIn<T extends Pick<ReadRecord, 'chapterUrl' | 'chapterTitle' | 'read' | 'refs'>>(
  rec: T,
  chapters: readonly ChapterLike[]
): T {
  const urls = new Set(rec.read)
  const done = matcher(rec.refs ?? [], chapters)
  const read = new Set(rec.read)
  for (const c of chapters)
    if (urls.has(c.url) || c.alts?.some((u) => urls.has(u)) || done(c)) read.add(c.url)
  const at = chapterRef(rec.chapterTitle)
  const isAt = matcher(at === null ? [] : [at], chapters)
  const here =
    chapters.find((c) => c.url === rec.chapterUrl || c.alts?.includes(rec.chapterUrl)) ??
    chapters.find(isAt)
  // the chapter you are in may be finished under its other site's address only
  if (here && urls.has(rec.chapterUrl)) read.add(here.url)
  return { ...rec, chapterUrl: here?.url ?? rec.chapterUrl, read: [...read] }
}

/**
 * Where to carry on in a list (newest first) for progress already in its addresses (progressIn): the chapter you are in,
 * the next one when it is finished, or, when this site doesn't have it, the first one after it. `ahead`: you are past
 * everything this site has. Neither: start at the beginning.
 */
export function continueIn<C extends ChapterLike>(
  rec: Pick<ReadRecord, 'chapterUrl' | 'chapterTitle' | 'read'> | null,
  chapters: readonly C[]
): { chapter?: C; next?: boolean; ahead?: boolean } {
  if (!rec || !rec.chapterUrl) return {}
  const i = chapters.findIndex((c) => c.url === rec.chapterUrl)
  if (i >= 0) {
    if (!rec.read.includes(chapters[i].url)) return { chapter: chapters[i] }
    return i > 0 ? { chapter: chapters[i - 1], next: true } : {}
  }
  const at = chapterRef(rec.chapterTitle)
  if (at === null || at.includes(':')) return {}
  const refs = chapters.map((c) => chapterRef(c.title))
  if (refs.some((r) => r?.includes(':'))) return {} // (numbers start over each season: no order to go by)
  let best = -1
  refs.forEach((r, k) => {
    if (r !== null && Number(r) > Number(at) && (best < 0 || Number(r) < Number(refs[best]))) best = k
  })
  if (best >= 0) return { chapter: chapters[best], next: true }
  return refs.some((r) => r !== null) ? { ahead: true } : {}
}
