import assert from 'node:assert/strict'
import test from 'node:test'
import {
  chapterRef,
  continueIn,
  looseTitle,
  mergeRecords,
  progressIn,
  type ReadRecord
} from '../src/core/titleProgress.ts'

const list = (site: string, from: number, to: number, name = 'Chapter'): { title: string; url: string }[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    title: `${name} ${to - i}`,
    url: `https://${site}/${to - i}`
  }))
const rec = (site: string, at: number, read: number[], updatedAt: number, pos = 0.4): ReadRecord => ({
  seriesUrl: `https://${site}/s`,
  sourceId: site,
  title: 'T',
  chapterUrl: `https://${site}/${at}`,
  chapterTitle: `Chapter ${at}`,
  pos,
  read: read.map((n) => `https://${site}/${n}`),
  refs: read.map(String),
  updatedAt
})

test('one title however its name is written', () => {
  for (const t of ['A Stepmothers Marchen', 'A Stepmother S Ma Rchen', "A Stepmother's Märchen"])
    assert.equal(looseTitle(t), looseTitle('A Stepmother’s Marchen'), t)
  assert.notEqual(looseTitle('Solo Leveling'), looseTitle('Solo Leveling Ragnarok'))
})

test('chapters are named by number, and season when there is one', () => {
  assert.equal(chapterRef('فصل ١٢'), '12')
  assert.equal(chapterRef('Ch.170 Thunderscans'), '170')
  assert.equal(chapterRef('S2 Chapter 5'), 's2:5')
  assert.equal(chapterRef('Season 2 - Chapter 5.5'), 's2:5.5')
  assert.equal(chapterRef('Chapter 5 Boss 3'), '5')
  assert.equal(chapterRef('Notice'), null)
})

test('what was read on one site is read on the other, and you go on from the same place', () => {
  const m = mergeRecords([rec('a.com', 3, [1, 2], 10)], 'https://b.com/s')!
  const b = progressIn(m, list('b.com', 1, 9, 'فصل'))
  assert.equal(b.chapterUrl, 'https://b.com/3')
  assert.equal(b.pos, 0.4)
  assert.ok(b.read.includes('https://b.com/1') && b.read.includes('https://b.com/2'))
  assert.ok(!b.read.includes('https://b.com/3'))
  assert.equal(continueIn(b, list('b.com', 1, 9)).chapter?.url, 'https://b.com/3')
})

test('read on both: the latest place, and everything finished on either', () => {
  const m = mergeRecords([rec('a.com', 5, [1, 2, 5], 20), rec('b.com', 4, [3, 4], 10)], 'https://b.com/s')!
  assert.equal(m.seriesUrl, 'https://b.com/s')
  assert.equal(m.lastSourceId, 'a.com')
  const chapters = list('b.com', 1, 9)
  const b = progressIn(m, chapters)
  const read = chapters.filter((c) => b.read.includes(c.url)).length
  assert.equal(read, 5)
  assert.deepEqual(continueIn(b, chapters), { chapter: chapters.find((c) => c.title === 'Chapter 6'), next: true })
})

test('a site that lacks your chapter goes on with the next one, or says you are ahead of it', () => {
  const m = mergeRecords([rec('a.com', 5, [], 1)], 'https://b.com/s')!
  const gap = list('b.com', 1, 9).filter((c) => c.title !== 'Chapter 5')
  assert.equal(continueIn(progressIn(m, gap), gap).chapter?.title, 'Chapter 6')
  const short = list('b.com', 1, 3)
  assert.deepEqual(continueIn(progressIn(m, short), short), { ahead: true })
  assert.deepEqual(continueIn(null, short), {})
})

test('seasons are not mixed up', () => {
  const m = { ...rec('a.com', 5, [5], 1) }
  const seasons = ['S2 Chapter 5', 'S1 Chapter 5'].map((title, i) => ({ title, url: 'https://b.com/' + i }))
  const b = progressIn(m, seasons)
  assert.ok(!b.read.some((u) => u.startsWith('https://b.com')))
  assert.deepEqual(continueIn(b, seasons), {})
  // only one season has the number: it can't be another chapter
  assert.ok(progressIn(m, [seasons[1]]).read.includes('https://b.com/1'))
})

test('a record from before chapters were named still counts by address', () => {
  const old = { ...rec('a.com', 2, [1], 1), refs: undefined }
  const m = mergeRecords([old], 'https://a.com/s')!
  assert.ok(progressIn(m, list('a.com', 1, 3)).read.includes('https://a.com/1'))
  const named = mergeRecords([old], 'https://b.com/s', () => ['1'])!
  assert.ok(progressIn(named, list('b.com', 1, 3)).read.includes('https://b.com/1'))
})
