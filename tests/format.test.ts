import { describe, expect, it } from 'vitest'
import {
	fileExtension,
	fileName,
	formatBytes,
	formatCount,
	hostOf,
	relativeTime
} from '@renderer/lib/format'

describe('formatCount', () => {
	it('uses singular and plural labels', () => {
		expect(formatCount(1, 'file')).toBe(`${(1).toLocaleString()} file`)
		expect(formatCount(2, 'file')).toBe(`${(2).toLocaleString()} files`)
	})

	it('accepts a custom plural without changing the singular', () => {
		expect(formatCount(1, 'person', 'people')).toBe(`${(1).toLocaleString()} person`)
		expect(formatCount(2, 'person', 'people')).toBe(`${(2).toLocaleString()} people`)
	})

	it('groups large counts using the current locale', () => {
		const grouped = new Intl.NumberFormat().format(12_345)
		expect(formatCount(12_345, 'file')).toBe(`${grouped} files`)
	})
})

describe('formatBytes', () => {
	it.each([
		[0, '0 B'],
		[512, '512 B'],
		[1024, '1.0 KB'],
		[1536, '1.5 KB'],
		[12 * 1024, '12 KB'],
		[1024 ** 2, '1.0 MB'],
		[1.5 * 1024 ** 2, '1.5 MB'],
		[12 * 1024 ** 2, '12 MB'],
		[1024 ** 3, '1.0 GB']
	])('formats %i bytes as %s', (bytes, expected) => {
		expect(formatBytes(bytes)).toBe(expected)
	})
})

describe('relativeTime', () => {
	const now = new Date(2026, 0, 15, 12).getTime()

	it.each([
		[now - 20_000, 'Just now'],
		[now - 45_000, '1 min ago'],
		[now - 5 * 60_000, '5 min ago'],
		[new Date(2026, 0, 15, 9).getTime(), '3 h ago'],
		[new Date(2026, 0, 14, 12).getTime(), 'Yesterday']
	])('formats timestamp %i as %s with a fixed clock', (timestamp, expected) => {
		expect(relativeTime(timestamp, now)).toBe(expected)
	})

	it('shows a recent weekday in the current locale', () => {
		const then = new Date(2026, 0, 12, 12)
		expect(relativeTime(then.getTime(), now)).toBe(
			then.toLocaleDateString(undefined, { weekday: 'long' })
		)
	})

	it('shows an older date without the year when it is in the same year', () => {
		const then = new Date(2026, 0, 1, 12)
		expect(relativeTime(then.getTime(), now)).toBe(
			then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
		)
	})

	it('includes the year for a date in a previous year', () => {
		const then = new Date(2025, 11, 20, 12)
		expect(relativeTime(then.getTime(), now)).toBe(
			then.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
		)
	})
})

describe('hostOf', () => {
	it('separates the host from the path, query and fragment', () => {
		expect(hostOf('https://example.com/docs?view=all#install')).toEqual({
			host: 'example.com',
			rest: '/docs?view=all#install'
		})
	})

	it('strips www. and omits a bare root path', () => {
		expect(hostOf('https://www.example.com/')).toEqual({ host: 'example.com', rest: '' })
	})

	it('labels a mailto link as an email address', () => {
		expect(hostOf('mailto:hello@example.com')).toEqual({
			host: 'hello@example.com',
			rest: 'Email address'
		})
	})

	it('keeps text that is not a URL as written', () => {
		expect(hostOf('not a URL')).toEqual({ host: 'not a URL', rest: '' })
	})

	it('keeps the real host when the path has a % that is not an escape', () => {
		expect(hostOf('https://shop.example.com/sale-50%')).toEqual({
			host: 'shop.example.com',
			rest: '/sale-50%'
		})
	})

	it('still decodes valid escapes in the path', () => {
		expect(hostOf('https://example.com/caf%C3%A9')).toEqual({
			host: 'example.com',
			rest: '/café'
		})
	})
})

describe('fileName', () => {
	it.each([
		['/Users/alex/Documents/notes.txt', 'notes.txt'],
		['C:\\Users\\alex\\Documents\\report.PDF', 'report.PDF'],
		['/Users/alex/.env', '.env'],
		['C:\\Users\\alex\\.env', '.env'],
		['/Users/alex/Documents/', 'Documents'],
		['notes.txt', 'notes.txt']
	])('extracts the name from %s', (path, expected) => {
		expect(fileName(path)).toBe(expected)
	})
})

describe('fileExtension', () => {
	it.each([
		['/Users/alex/Documents/notes.txt', 'txt'],
		['C:\\Users\\alex\\Documents\\report.PDF', 'pdf'],
		['/Users/alex/.env', ''],
		['C:\\Users\\alex\\.env', ''],
		['/Users/alex/README', '']
	])('extracts the extension from %s', (path, expected) => {
		expect(fileExtension(path)).toBe(expected)
	})
})
