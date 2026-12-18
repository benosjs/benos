// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { createRoot } from '@benosjs/core'
import { mutation } from '../../query/src/index.js'
import { formModel } from '../../forms/src/index.js'
import type { StandardIssue, StandardSchemaV1 } from '../../forms/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type {
  ModuleNodeView,
  ModuleSnapshot,
  Preview,
} from '../src/protocol.js'

let connection: TestConnection | undefined
const roots: Array<() => void> = []

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (roots.length) roots.pop()?.()
})

function connect(): TestConnection {
  connection = connectInProcess(hook)
  return connection
}

/** A schema that counts its calls and fails while `name` is empty. */
function counted(): { schema: StandardSchemaV1<Profile>; calls: () => number } {
  let calls = 0
  return {
    calls: () => calls,
    schema: {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate(value) {
          calls++
          const profile = value as Profile
          return profile.name
            ? { value: profile }
            : {
                issues: [
                  { message: 'Required', path: ['name'] },
                  { message: 'Fix the form' },
                ] satisfies StandardIssue[],
              }
        },
      },
    },
  }
}

interface Profile {
  name: string
  city: string
}

function setup(run: (input: Profile) => unknown = (input) => input) {
  const { schema, calls } = counted()
  const save = mutation({ run })
  const model = formModel({
    initial: () => ({ name: 'Ada', city: 'London' }),
    schema,
    save,
  })
  const form = createRoot((dispose) => {
    roots.push(dispose)
    return model()
  })
  // As rendered `<form.Field>`s would: register the fields and read them.
  form.field('name').value()
  form.field('city').value()
  return { form, calls }
}

/** The snapshot node of the most recently created form. */
function snapshot(): ModuleNodeView {
  const result = must(connection).request<ModuleSnapshot>('module.snapshot', {
    name: 'forms',
  })
  return must(result.instances.at(-1)).node
}

function field(node: ModuleNodeView, label: string): Preview {
  // A field holding an accessor carries its node: shown here as the link.
  const found = must(node.fields.find((entry) => entry.label === label))
  return (
    found.node
      ? { t: 'function', name: '', handle: '', node: found.node }
      : found.value
  ) as Preview
}

function child(node: ModuleNodeView, title: string): ModuleNodeView {
  return must(node.children.find((c) => c.title === title))
}

function size(preview: Preview): number | undefined {
  return preview.t === 'object' ? preview.size : undefined
}

describe('forms module panel', () => {
  it('lists forms in module.list', () => {
    setup()
    const list =
      connect().request<Array<{ name: string; instances: number }>>(
        'module.list',
      )
    const forms = must(list.find((entry) => entry.name === 'forms'))
    expect(forms.instances).toBeGreaterThan(0)
  })

  it('shows field values and a clean state', () => {
    setup()
    connect()
    const node = snapshot()
    expect(node.title).toMatch(/^Form /)
    expect(node.badge).toBe('clean')
    expect(field(node, 'dirty')).toEqual({ t: 'boolean', v: false })
    expect(field(node, 'submitting')).toEqual({ t: 'boolean', v: false })
    expect(field(node, 'validating')).toEqual({ t: 'boolean', v: false })
    expect(field(node, 'error')).toEqual({ t: 'undefined' })
    // `values` is a computed: the panel gets a link to its reactive node.
    const values = field(node, 'values')
    expect(values.t).toBe('function')
    expect(values.t === 'function' && values.node).toBeTruthy()
    expect(node.children.map((c) => c.title)).toEqual(['name', 'city'])
    const name = child(node, 'name')
    expect(field(name, 'value')).toEqual({ t: 'string', v: 'Ada' })
    expect(field(name, 'dirty')).toEqual({ t: 'boolean', v: false })
    expect(size(field(name, 'issues'))).toBe(0)
  })

  it('shows an edited field as dirty with its new value', () => {
    const { form } = setup()
    form.field('city').set('Paris')
    connect()
    const node = snapshot()
    expect(node.badge).toBe('dirty')
    expect(field(node, 'dirty')).toEqual({ t: 'boolean', v: true })
    const city = child(node, 'city')
    expect(field(city, 'value')).toEqual({ t: 'string', v: 'Paris' })
    expect(field(city, 'dirty')).toEqual({ t: 'boolean', v: true })
    expect(field(child(node, 'name'), 'dirty')).toEqual({
      t: 'boolean',
      v: false,
    })
  })

  it('shows the issues of a failed validation on the field and the form', async () => {
    const { form } = setup()
    form.field('name').set('')
    await expect(form.submit()).resolves.toEqual({
      ok: false,
      reason: 'invalid',
    })
    connect()
    const node = snapshot()
    expect(size(field(node, 'issues'))).toBe(2)
    expect(field(node, 'error')).toEqual({ t: 'string', v: 'Fix the form' })
    const name = child(node, 'name')
    expect(size(field(name, 'issues'))).toBe(1)
    expect(name.badge).toBe('dirty')
    expect(size(field(child(node, 'city'), 'issues'))).toBe(0)
    form.field('name').set('Ada')
    form.reset()
    expect(snapshot().badge).toBe('clean')
  })

  it('shows a form as submitting while its save runs', async () => {
    let finish!: () => void
    const { form } = setup(
      (input) =>
        new Promise<Profile>((resolve) => (finish = () => resolve(input))),
    )
    const result = form.submit()
    // The synchronous validator has run; the save is pending.
    await Promise.resolve()
    connect()
    const node = snapshot()
    expect(node.badge).toBe('submitting')
    expect(field(node, 'submitting')).toEqual({ t: 'boolean', v: true })
    finish()
    await expect(result).resolves.toMatchObject({ ok: true })
    const after = snapshot()
    expect(after.badge).toBe('clean')
    expect(field(after, 'submitting')).toEqual({ t: 'boolean', v: false })
  })

  it('runs no validator when taking snapshots', async () => {
    const { form, calls } = setup()
    form.field('name').set('')
    await form.submit()
    const before = calls()
    connect()
    for (let i = 0; i < 3; i++) snapshot()
    form.field('city').set('Rome')
    const afterEdit = calls()
    snapshot()
    snapshot()
    expect(before).toBe(1)
    expect(calls()).toBe(afterEdit)
  })
})
