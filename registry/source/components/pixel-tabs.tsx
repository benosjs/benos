import { createTabs } from '@benosjs/primitives/tabs'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { TabsOptions } from '@benosjs/primitives/tabs'

export interface PixelTabsItem {
  value: string
  label: string
  content: Child
  disabled?: boolean
}

export type PixelTabsProps = Pick<
  TabsOptions,
  | 'value'
  | 'defaultValue'
  | 'orientation'
  | 'activationMode'
  | 'loopFocus'
  | 'dir'
  | 'onValueChange'
> & {
  id?: string
  class?: string
  label: string
  items: readonly PixelTabsItem[]
  title?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  ref?: (element: HTMLDivElement) => void
}

/** Tabbed panels with tab roles and arrow-key navigation, in the pixel style. */
export function PixelTabs(props: PixelTabsProps): JSX.Element {
  const merged = mergeProps(
    {
      orientation: 'horizontal' as const,
      activationMode: 'automatic' as const,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'items',
    'value',
    'defaultValue',
    'orientation',
    'activationMode',
    'loopFocus',
    'dir',
    'onValueChange',
  ] as const)
  const machine = createTabs(() => {
    const defaultValue = local.defaultValue ?? local.items[0]?.value
    return {
      ...(local.id === undefined ? {} : { id: local.id }),
      ...(local.value === undefined ? {} : { value: local.value }),
      ...(defaultValue === undefined ? {} : { defaultValue }),
      orientation: local.orientation,
      activationMode: local.activationMode,
      ...(local.loopFocus === undefined ? {} : { loopFocus: local.loopFocus }),
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      ...(local.onValueChange === undefined ? {} : { onValueChange: local.onValueChange }),
    }
  })
  const api = machine.api
  const root = api().getRootProps()
  const rootRef = root.ref as ((element: HTMLDivElement) => void) | undefined
  const ref = (element: HTMLDivElement) => {
    rootRef?.(element)
    local.ref?.(element)
  }
  const labelId = `benos-pixel-tabs-label-${local.id ?? String(root.id)}`

  return (
    <div
      {...root}
      {...native}
      id={local.id}
      dir={local.dir}
      class={['benos-pixel-tabs', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <div class="benos-pixel-tabs__label" id={labelId}>
        {local.label}
      </div>
      <div
        class="benos-pixel-tabs__list"
        aria-labelledby={labelId}
        {...api().getListProps()}
        dir={local.dir}
      >
        {local.items.map((item) => (
          <button
            class="benos-pixel-tabs__trigger"
            type="button"
            {...api().getTriggerProps({
              value: item.value,
              disabled: item.disabled,
            })}
            dir={local.dir}
          >
            {item.label}
          </button>
        ))}
      </div>
      {local.items.map((item) => (
        <div
          class="benos-pixel-tabs__panel"
          {...api().getContentProps({ value: item.value })}
          dir={local.dir}
        >
          {item.content}
        </div>
      ))}
    </div>
  )
}
