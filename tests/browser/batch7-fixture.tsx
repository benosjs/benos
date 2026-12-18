import { render } from '@benosjs/dom'
import { Button } from '../../registry/source/components/button.js'
import { ButtonGroup } from '../../registry/source/components/button-group.js'
import { Combobox } from '../../registry/source/components/combobox.js'
import { InputGroup } from '../../registry/source/components/input-group.js'
import { InputOTP } from '../../registry/source/components/input-otp.js'
import { NativeSelect } from '../../registry/source/components/native-select.js'
import { Slider } from '../../registry/source/components/slider.js'
import { Toggle } from '../../registry/source/components/toggle.js'
import { ToggleGroup } from '../../registry/source/components/toggle-group.js'
import '../../examples/ui-gallery/src/ui.css'
import type { JSX } from '@benosjs/dom'

export const batchSevenNames = [
  'slider',
  'toggle',
  'toggle-group',
  'input-otp',
  'native-select',
  'input-group',
  'button-group',
  'combobox',
] as const
type ComponentName = (typeof batchSevenNames)[number]

declare global {
  interface Window {
    __benosBatchSeven: {
      render: (
        name: ComponentName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      refId: () => string | undefined
      refCount: () => number
      /** Every value reported by change callbacks, oldest first. */
      changes: () => unknown[]
      /** The submitted entries of the form with the given id. */
      formData: (formId: string) => [string, string][]
    }
  }
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Batch 7 fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
let changes: unknown[] = []

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

function record(value: unknown): void {
  changes.push(value)
}

const cities = [
  { value: 'beirut', label: 'Beirut' },
  { value: 'bogota', label: 'Bogotá' },
  { value: 'montreal', label: 'Montréal' },
  { value: 'sao-paulo', label: 'São Paulo' },
  { value: 'zurich', label: 'Zürich', disabled: true },
  { value: 'amsterdam', label: 'Amsterdam' },
]

const fixtures: Record<ComponentName, () => JSX.Element> = {
  slider: () => (
    <form
      id="batch-form"
      class="field-stack"
      style={{ 'inline-size': '320px' }}
    >
      <Slider
        id="batch-slider"
        ref={recordRef}
        label="Volume"
        name="volume"
        defaultValue={25}
        showValue
        formatValue={(value) => value + '%'}
        onValueChange={record}
      />
      <Slider
        id="batch-slider-steps"
        label="Rating"
        name="rating"
        min={0}
        max={10}
        step={2}
        defaultValue={4}
      />
      <Slider
        id="batch-slider-disabled"
        label="Locked"
        defaultValue={50}
        disabled
      />
      <button id="batch-reset" type="reset" tabIndex={0}>
        Reset
      </button>
    </form>
  ),
  toggle: () => (
    <div>
      <Toggle
        id="batch-toggle"
        ref={recordRef}
        aria-label="Bold"
        onPressedChange={record}
      >
        <strong aria-hidden="true">B</strong>
      </Toggle>
      <Toggle
        id="batch-toggle-outline"
        variant="outline"
        size="lg"
        defaultPressed
      >
        Pinned
      </Toggle>
      <Toggle id="batch-toggle-disabled" size="sm" disabled>
        Locked
      </Toggle>
    </div>
  ),
  'toggle-group': () => (
    <form id="batch-form" class="field-stack">
      <button id="batch-before" type="button" tabIndex={0}>
        Before
      </button>
      <ToggleGroup
        id="batch-toggle-group"
        ref={recordRef}
        label="Alignment"
        name="align"
        defaultValue={['center']}
        onValueChange={record}
        items={[
          { value: 'start', label: 'Start' },
          { value: 'center', label: 'Center' },
          { value: 'end', label: 'End' },
        ]}
      />
      <ToggleGroup
        id="batch-toggle-group-multiple"
        label="Formatting"
        type="multiple"
        name="format"
        variant="outline"
        items={[
          { value: 'bold', label: 'Bold' },
          { value: 'italic', label: 'Italic', disabled: true },
          { value: 'underline', label: 'Underline' },
        ]}
      />
      <ToggleGroup
        id="batch-toggle-group-required"
        label="View"
        required
        orientation="vertical"
        loop={false}
        defaultValue={['list']}
        items={[
          { value: 'list', label: 'List' },
          { value: 'grid', label: 'Grid' },
        ]}
      />
    </form>
  ),
  'input-otp': () => (
    <form id="batch-form" class="field-stack">
      <InputOTP
        id="batch-otp"
        ref={recordRef}
        label="Verification code"
        name="code"
        onComplete={record}
      />
      <InputOTP
        id="batch-otp-letters"
        label="Recovery code"
        length={4}
        pattern={/[A-Z0-9]/u}
        inputMode="text"
        defaultValue="AB"
        invalid
      />
      <InputOTP
        id="batch-otp-disabled"
        label="Locked code"
        length={4}
        disabled
      />
    </form>
  ),
  'native-select': () => (
    <form
      id="batch-form"
      class="field-stack"
      style={{ 'inline-size': '320px' }}
    >
      <label class="benos-label" for="batch-native-select">
        Region
      </label>
      <NativeSelect
        id="batch-native-select"
        ref={recordRef}
        name="region"
        defaultValue="eu"
        onValueChange={record}
        options={[
          { value: 'us', label: 'United States' },
          { value: 'eu', label: 'Europe' },
          {
            label: 'Asia',
            options: [
              { value: 'jp', label: 'Japan' },
              { value: 'sg', label: 'Singapore', disabled: true },
            ],
          },
        ]}
      />
      <label class="benos-label" for="batch-native-select-children">
        Size
      </label>
      <NativeSelect
        id="batch-native-select-children"
        name="size"
        size="sm"
        invalid
      >
        <option value="s">Small</option>
        <option value="m">Medium</option>
      </NativeSelect>
      <label class="benos-label" for="batch-native-select-disabled">
        Locked
      </label>
      <NativeSelect
        id="batch-native-select-disabled"
        size="lg"
        disabled
        options={[{ value: 'one', label: 'One' }]}
      />
    </form>
  ),
  'input-group': () => (
    <div class="field-stack" style={{ 'inline-size': '320px' }}>
      <label class="benos-label" for="batch-input-group">
        Website
      </label>
      <InputGroup
        id="batch-input-group"
        ref={recordRef}
        start="https://"
        end=".com"
        aria-describedby="batch-input-group-start batch-input-group-end"
        placeholder="example"
      />
      <label class="benos-label" for="batch-input-group-action">
        API key
      </label>
      <InputGroup
        id="batch-input-group-action"
        size="sm"
        value="key-123"
        readOnly
        action={{ label: 'Copy', onClick: (input) => record(input.value) }}
      />
      <label class="benos-label" for="batch-input-group-invalid">
        Email
      </label>
      <InputGroup
        id="batch-input-group-invalid"
        type="email"
        size="lg"
        start="@"
        invalid
      />
      <label class="benos-label" for="batch-input-group-disabled">
        Locked
      </label>
      <InputGroup
        id="batch-input-group-disabled"
        disabled
        action={{ label: 'Search', onClick: (input) => record(input.value) }}
      />
    </div>
  ),
  'button-group': () => (
    <div class="field-stack">
      <ButtonGroup id="batch-button-group" ref={recordRef} label="Pagination">
        <Button variant="outline">Previous</Button>
        <Button variant="outline">1</Button>
        <Button variant="outline">Next</Button>
      </ButtonGroup>
      <ButtonGroup
        id="batch-button-group-vertical"
        label="Actions"
        orientation="vertical"
      >
        <Button variant="secondary">Archive</Button>
        <Button variant="secondary">Move</Button>
      </ButtonGroup>
    </div>
  ),
  combobox: () => (
    <form
      id="batch-form"
      class="field-stack"
      style={{ 'inline-size': '320px' }}
    >
      <Combobox
        id="batch-combobox"
        ref={recordRef}
        label="City"
        name="city"
        placeholder="Search cities"
        items={cities}
        onValueChange={record}
      />
      <button id="batch-after" type="button" tabIndex={0}>
        After
      </button>
    </form>
  ),
}

window.__benosBatchSeven = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    changes = []
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures[name]
    dispose = render(() => <Fixture />, host)
  },
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
  changes: () => changes,
  formData(formId) {
    const form = document.getElementById(formId)
    if (!(form instanceof HTMLFormElement)) throw new Error('No form ' + formId)
    return Array.from(new FormData(form).entries(), ([key, value]) => [
      key,
      String(value),
    ])
  },
}
