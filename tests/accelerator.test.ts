import { describe, expect, it } from 'vitest'
import { formatAccelerator, keyEventToAccelerator, type KeyLike } from '@shared/accelerator'

const key = (code: string, mods: Partial<KeyLike> = {}): KeyLike => ({
	key: '',
	code,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	shiftKey: false,
	...mods
})

describe('keyEventToAccelerator', () => {
	it('records macOS combinations', () => {
		expect(
			keyEventToAccelerator(key('KeyV', { metaKey: true, shiftKey: true }), 'darwin')
		).toBe('Shift+Command+V')
		expect(keyEventToAccelerator(key('Space', { altKey: true }), 'darwin')).toBe('Alt+Space')
	})
	it('records Windows/Linux combinations', () => {
		expect(keyEventToAccelerator(key('KeyV', { ctrlKey: true, shiftKey: true }), 'win32')).toBe(
			'Control+Shift+V'
		)
		expect(keyEventToAccelerator(key('Digit1', { metaKey: true }), 'linux')).toBe('Super+1')
	})
	it('ignores lone modifiers and unmodified keys', () => {
		expect(keyEventToAccelerator(key('ShiftLeft', { shiftKey: true }), 'darwin')).toBeNull()
		expect(keyEventToAccelerator(key('KeyA'), 'win32')).toBeNull()
		expect(keyEventToAccelerator(key('KeyA', { shiftKey: true }), 'win32')).toBeNull()
	})
	it('allows bare function keys', () => {
		expect(keyEventToAccelerator(key('F9'), 'linux')).toBe('F9')
	})
})

describe('formatAccelerator', () => {
	it('uses symbols in macOS order', () => {
		expect(formatAccelerator('CommandOrControl+Shift+V', 'darwin')).toBe('⇧⌘V')
		expect(formatAccelerator('Shift+Command+Alt+Space', 'darwin')).toBe('⌥⇧⌘Space')
	})
	it.each([
		['Numpad0', '0'],
		['Numpad1', '1'],
		['Numpad2', '2'],
		['Numpad3', '3'],
		['Numpad4', '4'],
		['Numpad5', '5'],
		['Numpad6', '6'],
		['Numpad7', '7'],
		['Numpad8', '8'],
		['Numpad9', '9'],
		['NumpadAdd', '+'],
		['NumpadSubtract', '-'],
		['NumpadMultiply', '*'],
		['NumpadDivide', '/'],
		['NumpadDecimal', '.']
	])('shows recorded %s as Num %s on every platform', (code, label) => {
		for (const platform of ['darwin', 'win32', 'linux', 'web'] as const) {
			const accelerator = keyEventToAccelerator(key(code, { ctrlKey: true }), platform)
			expect(accelerator).not.toBeNull()
			expect(formatAccelerator(accelerator!, platform)).toBe(
				`${platform === 'darwin' ? '⌃' : 'Ctrl+'}Num ${label}`
			)
		}
	})
	it('preserves long key names on macOS and uppercases only single letters', () => {
		expect(formatAccelerator('Control+Insert', 'darwin')).toBe('⌃Insert')
		expect(formatAccelerator('Control+F13', 'darwin')).toBe('⌃F13')
		expect(formatAccelerator('Control+v', 'darwin')).toBe('⌃V')
		expect(formatAccelerator('Control+1', 'darwin')).toBe('⌃1')
		expect(formatAccelerator('Control+Insert', 'win32')).toBe('Ctrl+Insert')
	})
	it('spells it out elsewhere', () => {
		expect(formatAccelerator('CommandOrControl+Shift+V', 'win32')).toBe('Ctrl+Shift+V')
		expect(formatAccelerator('Super+Return', 'linux')).toBe('Win+Enter')
	})
})
