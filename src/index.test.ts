import { describe, it, expect } from 'vitest'
import { clsnx } from '../src/index'

describe('clsnx', () => {
  describe('string inputs', () => {
    it('should handle single string', () => {
      expect(clsnx('foo')).toBe('foo')
    })

    it('should handle multiple strings', () => {
      expect(clsnx('foo', 'bar')).toBe('foo bar')
    })

    it('should handle space-separated classes in single string', () => {
      expect(clsnx('foo bar')).toBe('foo bar')
    })

    it('should handle empty strings', () => {
      expect(clsnx('', 'foo', '')).toBe('foo')
    })

    it('should handle strings with multiple spaces', () => {
      expect(clsnx('foo  bar   baz')).toBe('foo bar baz')
    })

    it('normalizes whitespace and deduplicates whole tokens only', () => {
      expect(clsnx(' \tbtn\nbtn-lg\r', ['btn\u00a0lg', '\u2003'], 'lg btn'))
        .toBe('btn btn-lg lg')
    })
  })

  describe('boolean inputs', () => {
    it('should ignore falsy values', () => {
      expect(clsnx(false, null, undefined, 0, '')).toBe('')
    })

    it('should handle truthy non-string values', () => {
      expect(clsnx(1, 'foo')).toBe('foo')
    })
  })

  describe('object inputs', () => {
    it('should handle object with boolean values', () => {
      expect(clsnx({ foo: true, bar: false })).toBe('foo')
    })

    it('should handle object with mixed boolean values', () => {
      expect(clsnx({ foo: true, bar: false, baz: true })).toBe('foo baz')
    })

    it('should handle object with string values', () => {
      expect(clsnx({ foo: 'active', bar: false })).toBe('active')
    })

    it('should handle empty object', () => {
      expect(clsnx({})).toBe('')
    })

    it('should handle object with falsy values', () => {
      expect(clsnx({ foo: null, bar: undefined, baz: 0 })).toBe('')
    })

    it('uses only own enumerable keys and handles prototype names as classes', () => {
      const flags = Object.create({ inherited: true })
      Object.defineProperty(flags, 'hidden', { value: true })
      flags.constructor = true
      flags.hasOwnProperty = true
      expect(clsnx(flags, { ['__proto__']: true }, 'constructor toString'))
        .toBe('constructor hasOwnProperty __proto__ toString')
    })

    it('keeps object keys and string values literal across repeated calls', () => {
      for (let i = 0; i < 3; i++) {
        expect(clsnx('a  b', 'a')).toBe('a b')
        expect(clsnx({ 'a  b': true }, 'a')).toBe('a  b a')
        expect(clsnx({ style: 'a  b' }, 'a')).toBe('a  b a')
        expect(clsnx({ style: '', '': true }, 'a')).toBe(' a')
      }
    })
  })

  describe('array inputs', () => {
    it('should handle array of strings', () => {
      expect(clsnx(['foo', 'bar'])).toBe('foo bar')
    })

    it('should handle nested arrays', () => {
      expect(clsnx(['foo', ['bar', 'baz']])).toBe('foo bar baz')
    })

    it('should handle array with mixed types', () => {
      expect(clsnx(['foo', { bar: true, baz: false }])).toBe('foo bar')
    })

    it('should handle empty array', () => {
      expect(clsnx([])).toBe('')
    })

    it('should handle deeply nested arrays', () => {
      expect(clsnx(['foo', ['bar', ['baz', 'qux']]])).toBe('foo bar baz qux')
    })
  })

  describe('mixed inputs', () => {
    it('should handle combination of all input types', () => {
      expect(clsnx(
        'foo',
        { bar: true, baz: false },
        ['qux', 'quux'],
        null,
        undefined,
        'corge'
      )).toBe('foo bar qux quux corge')
    })

    it('should handle complex nested structure', () => {
      expect(clsnx(
        'base',
        {
          active: true,
          disabled: false,
          loading: null
        },
        [
          'extra',
          {
            highlight: true,
            hidden: false
          }
        ]
      )).toBe('base active extra highlight')
    })
  })

  describe('deduplication', () => {
    it('should remove duplicate classes', () => {
      expect(clsnx('foo', 'bar', 'foo')).toBe('foo bar')
    })

    it('should deduplicate across different input types', () => {
      expect(clsnx('foo', { foo: true }, ['foo', 'bar'])).toBe('foo bar')
    })

    it('should handle complex deduplication', () => {
      expect(clsnx(
        'foo bar',
        { foo: true, bar: true },
        ['foo', 'baz']
      )).toBe('foo bar baz')
    })

    it('preserves order when a large list repeats earlier names', () => {
      const names = Array.from({ length: 200 }, (_, i) => `item-${i}`)
      expect(clsnx(names, names, { 'item-1': true }, 'end end'))
        .toBe([...names, 'end'].join(' '))
      expect(clsnx(names.join(' '), names)).toBe(names.join(' '))
      expect(clsnx(names.slice(0, 3))).toBe('item-0 item-1 item-2')
    })
  })

  describe('repeated calls', () => {
    it('returns only the matching prefix and still normalizes a single string', () => {
      expect(clsnx('a a', 'b')).toBe('a b')
      expect(clsnx('a a')).toBe('a')
      expect(clsnx({ label: 'a a' })).toBe('a a')
      expect(clsnx('a a')).toBe('a')
    })

    it('isolates long inputs from later calls with the same prefix', () => {
      const long = 'x'.repeat(300)
      expect(clsnx('base', long, 'extra', long)).toBe(`base ${long} extra`)
      expect(clsnx('base', long, 'other')).toBe(`base ${long} other`)
      expect(clsnx('base')).toBe('base')
    })

    it('reads changed flags, nested strings and arrays on every call', () => {
      const props = { active: true, icon: { style: 'small' } }
      const classes = ['base', props, ['extra']]
      expect(clsnx(classes)).toBe('base active small extra')
      props.active = false
      props.icon.style = 'large'
      classes.pop()
      expect(clsnx(classes)).toBe('base large')
      expect(clsnx('base', 'active', 'small', 'extra')).toBe('base active small extra')
    })

    it('isolates nested calls and reads getters once', () => {
      let reads = 0
      const props = {
        get nested() {
          reads++
          return clsnx('prefix', 'inner')
        }
      }
      expect(clsnx('prefix', props, 'end')).toBe('prefix prefix inner end')
      expect(clsnx('prefix', props, 'outer')).toBe('prefix prefix inner outer')
      expect(reads).toBe(2)
    })

    it('keeps unrelated results independent across many different prefixes', () => {
      for (let i = 0; i < 700; i++) {
        const name = `state-${i}`
        expect(clsnx('button', name, [name, 'start'])).toBe(`button ${name} start`)
        expect(clsnx('button', name, [name, 'end'])).toBe(`button ${name} end`)
      }
      expect(clsnx('button', 'state-0', 'button')).toBe('button state-0')
    })
  })

  describe('edge cases', () => {
    it('should handle no arguments', () => {
      expect(clsnx()).toBe('')
    })

    it('should handle only falsy values', () => {
      expect(clsnx(false, null, undefined, 0, '')).toBe('')
    })

    it('should handle object with recursive structure', () => {
      const obj = { foo: true }
      expect(clsnx(obj, { bar: obj })).toBe('foo')
    })

    it('should handle numbers as truthy values', () => {
      expect(clsnx(1, 2, 'foo')).toBe('foo')
    })
  })
})
