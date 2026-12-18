import { expectTypeOf } from 'expect-type'
import { expect, it } from 'vitest'
import { createContext } from '@benosjs/core'
import type { Child, Component, JSX } from '@benosjs/dom'
import { createContext as createReactContext } from 'react'
import type { FunctionComponent, ReactNode } from 'react'
import { bridgeContext, fromReact, toReact, useSignal } from '../src/index.js'

it('maps props and children across the boundary', () => {
  function Card(props: { title: string; children?: ReactNode }): ReactNode {
    return props.title
  }
  const BenosCard = fromReact(Card)
  expectTypeOf(BenosCard).toEqualTypeOf<
    (props: Readonly<{ title: string } & { children?: Child }>) => JSX.Element
  >()
  expectTypeOf(BenosCard).toExtend<
    Component<{ title: string } & { children?: Child }>
  >()

  function Panel(props: { open: boolean; children?: Child }): Child {
    return props.open ? props.children : null
  }
  const ReactPanel = toReact(Panel)
  expectTypeOf(ReactPanel).toEqualTypeOf<
    FunctionComponent<{ open: boolean } & { children?: ReactNode }>
  >()

  function Leaf(props: { size: number }): Child {
    return props.size
  }
  expectTypeOf(toReact(Leaf)).toEqualTypeOf<
    FunctionComponent<{ size: number }>
  >()

  const bridge = bridgeContext(createContext(1), createReactContext(1))
  // @ts-expect-error The two contexts must carry the same value type.
  bridgeContext(createContext(1), createReactContext('one'))
  fromReact(Card, { bridges: [bridge], as: 'card-host' })
  expectTypeOf(useSignal<number>).returns.toEqualTypeOf<number>()
  expect(bridge.benos).toBeDefined()
})
