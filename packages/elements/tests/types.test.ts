import { expectTypeOf } from 'expect-type'
import { expect, it } from 'vitest'
import type { Child } from '@benosjs/dom'
import { defineElement } from '../src/index.js'
import type { BenosElement, BenosElementConstructor } from '../src/index.js'

it('types element properties from the component props', () => {
  const define = () =>
    defineElement(
      'type-counter',
      (props: { count: number; label: string; children?: Child }) =>
        props.label,
      {
        props: {
          count: { type: 'number', default: 0, reflect: true },
          label: { attribute: 'data-label' },
        },
      },
    )
  expectTypeOf(define).returns.toEqualTypeOf<
    BenosElementConstructor<{ count: number; label: string; children?: Child }>
  >()
  expectTypeOf<
    BenosElement<{ count: number; children?: Child }>['count']
  >().toEqualTypeOf<number>()
  const defineBad = () =>
    defineElement('type-bad', (props: { count: number }) => props.count, {
      // @ts-expect-error A default must match the prop's type.
      props: { count: { default: 'zero' } },
    })
  // This file runs in Node, where there is no custom element registry.
  expect(define).toThrow('defineElement needs a browser DOM')
  expect(defineBad).toThrow('defineElement needs a browser DOM')
})
