import { describe, expect, it, vi } from 'vitest'
import { parseQuery, queryItems } from '@shared/search'
import type { ClipItem } from '@shared/types'

const item = (over: Partial<ClipItem>): ClipItem => ({
	id: over.id ?? Math.random().toString(36),
	kind: 'text',
	hash: Math.random().toString(36),
	createdAt: 0,
	usedAt: 0,
	preview: '',
	size: 0,
	pinboards: [],
	...over
})

const items = [
	item({ id: 'a', preview: 'Quarterly report draft', usedAt: 3, source: { name: 'Slack' } }),
	item({
		id: 'b',
		kind: 'link',
		preview: 'https://figma.com/file/1',
		url: 'https://figma.com/file/1',
		usedAt: 5,
		source: { name: 'Google Chrome' }
	}),
	item({
		id: 'c',
		kind: 'image',
		preview: 'Image 10×10',
		usedAt: 1,
		source: { name: 'Figma' },
		pinboards: ['brand']
	}),
	item({
		id: 'd',
		kind: 'color',
		preview: '#ff0000',
		color: '#ff0000',
		usedAt: 4,
		title: 'Brand red',
		pinboards: ['brand']
	})
]

describe('parseQuery', () => {
	it('splits filters, phrases and terms', () => {
		expect(parseQuery('is:image app:Figma "exact words" Hello')).toEqual({
			terms: ['exact words', 'hello'],
			kinds: ['image'],
			apps: ['figma'],
			excludeTerms: [],
			excludeKinds: [],
			excludeApps: []
		})
	})
	it('treats unknown kinds as text', () => {
		expect(parseQuery('is:banana').terms).toEqual(['is:banana'])
	})
	it('keeps exclusions separate from positive filters and highlight terms', () => {
		expect(parseQuery('is:code -type:IMAGE app:Editor -from:Terminal report -DRAFT')).toEqual({
			terms: ['report'],
			kinds: ['code'],
			apps: ['editor'],
			excludeTerms: ['draft'],
			excludeKinds: ['image'],
			excludeApps: ['terminal']
		})
	})
	it('preserves internal hyphens, literal quoted minuses and a lone minus', () => {
		expect(parseQuery('well-known e-mail "-draft" -')).toMatchObject({
			terms: ['well-known', 'e-mail', '-draft', '-'],
			excludeTerms: []
		})
	})
	it('excludes quoted phrases and treats unknown negative filters as text', () => {
		expect(parseQuery('-"exact words" -is:banana')).toMatchObject({
			terms: [],
			excludeTerms: ['exact words', 'is:banana']
		})
	})
})

describe('queryItems', () => {
	it('sorts by last use, newest first', () => {
		expect(queryItems(items, {}).map((i) => i.id)).toEqual(['b', 'd', 'a', 'c'])
	})
	it('matches every term, case-insensitively, across fields', () => {
		expect(queryItems(items, { search: 'REPORT' }).map((i) => i.id)).toEqual(['a'])
		expect(queryItems(items, { search: 'brand red' }).map((i) => i.id)).toEqual(['d'])
		expect(queryItems(items, { search: 'figma' }).map((i) => i.id)).toEqual(['b', 'c'])
	})
	it('filters by kind, app and pinboard', () => {
		expect(queryItems(items, { search: 'is:link' }).map((i) => i.id)).toEqual(['b'])
		expect(queryItems(items, { search: 'app:slack' }).map((i) => i.id)).toEqual(['a'])
		expect(queryItems(items, { kind: 'color' }).map((i) => i.id)).toEqual(['d'])
		expect(queryItems(items, { pinboard: 'brand' }).map((i) => i.id)).toEqual(['d', 'c'])
	})
	it('respects the limit', () => {
		expect(queryItems(items, { limit: 2 })).toHaveLength(2)
	})
	it.each([
		['-is:image', ['b', 'd', 'a']],
		['-app:SLACK', ['b', 'd', 'c']],
		['-DRAFT', ['b', 'd', 'c']],
		['-type:link -kind:image', ['d', 'a']],
		['-from:slack -app:chrome', ['d', 'c']],
		['figma -is:image', ['b']],
		['is:link app:chrome -draft', ['b']],
		['is:image -is:image', []],
		['-"quarterly report"', ['b', 'd', 'c']]
	])('applies exclusions in %s', (search, ids) => {
		expect(queryItems(items, { search }).map((i) => i.id)).toEqual(ids)
	})
	it('combines kind and app exclusions with positive code filters', () => {
		const code = [
			item({
				id: 'terminal',
				kind: 'code',
				preview: 'echo ready',
				source: { name: 'Terminal' }
			}),
			item({ id: 'editor', kind: 'code', preview: 'echo ready', source: { name: 'Editor' } })
		]
		expect(queryItems(code, { search: 'is:code -app:terminal' }).map((i) => i.id)).toEqual([
			'editor'
		])
	})
	it('excludes source ids and retains items without a source', () => {
		const sources = [
			item({ id: 'source', source: { name: 'Chat', id: 'com.slack.desktop' } }),
			item({ id: 'unknown' })
		]
		expect(queryItems(sources, { search: '-app:slack' }).map((i) => i.id)).toEqual(['unknown'])
	})
	it('excludes text across searchable fields and uses cached keys for negative-only queries', () => {
		const keyFor = vi.fn((i: ClipItem) => `cached ${i.id}`)
		expect(queryItems(items, { search: '-cached' }, keyFor)).toEqual([])
		expect(keyFor).toHaveBeenCalledTimes(items.length)
		expect(queryItems(items, { search: '-brand' }).map((i) => i.id)).toEqual(['b', 'a', 'c'])
	})
	it('preserves internal hyphens while excluding other words', () => {
		const hyphenated = [
			item({ id: 'keep', preview: 'well-known e-mail' }),
			item({ id: 'hide', preview: 'well-known e-mail draft' }),
			item({ id: 'plain', preview: 'well known email' })
		]
		expect(
			queryItems(hyphenated, { search: 'well-known e-mail -draft' }).map((i) => i.id)
		).toEqual(['keep'])
	})
	it('combines exclusions with pinboard, toolbar kind and result limits', () => {
		expect(
			queryItems(items, { pinboard: 'brand', search: '-is:image' }).map((i) => i.id)
		).toEqual(['d'])
		expect(queryItems(items, { kind: 'image', search: '-app:figma' })).toEqual([])
		expect(queryItems(items, { search: '-draft', limit: 2 }).map((i) => i.id)).toEqual([
			'b',
			'd'
		])
	})
})
