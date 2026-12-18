import { expectTypeOf } from 'expect-type'
import type { AlertDialogProps } from '../registry/source/components/alert-dialog.js'
import type { ButtonVariant } from '../registry/source/components/button.js'
import type {
  CollapsibleOpenChangeDetails,
  CollapsibleProps,
} from '../registry/source/components/collapsible.js'
import type {
  ContextMenuItem,
  ContextMenuProps,
} from '../registry/source/components/context-menu.js'
import type { DrawerProps } from '../registry/source/components/drawer.js'
import type {
  HoverCardOpenChangeDetails,
  HoverCardProps,
} from '../registry/source/components/hover-card.js'
import type {
  SheetProps,
  SheetSide,
} from '../registry/source/components/sheet.js'

expectTypeOf<AlertDialogProps['actionVariant']>().toEqualTypeOf<
  ButtonVariant | undefined
>()
expectTypeOf<AlertDialogProps['onAction']>().toEqualTypeOf<
  (() => void) | undefined
>()
expectTypeOf<AlertDialogProps['ref']>().toEqualTypeOf<
  ((element: HTMLDivElement) => void) | undefined
>()
expectTypeOf<SheetSide>().toEqualTypeOf<'start' | 'end' | 'top' | 'bottom'>()
expectTypeOf<SheetProps['side']>().toEqualTypeOf<SheetSide | undefined>()
expectTypeOf<DrawerProps['dragToDismiss']>().toEqualTypeOf<
  boolean | undefined
>()
expectTypeOf<HoverCardProps['href']>().toEqualTypeOf<string>()
expectTypeOf<HoverCardProps['openDelay']>().toEqualTypeOf<number | undefined>()
expectTypeOf<HoverCardProps['onOpenChange']>().toEqualTypeOf<
  ((details: HoverCardOpenChangeDetails) => void) | undefined
>()
expectTypeOf<HoverCardProps['ref']>().toEqualTypeOf<
  ((element: HTMLSpanElement) => void) | undefined
>()
expectTypeOf<ContextMenuProps['items']>().toEqualTypeOf<
  readonly ContextMenuItem[]
>()
expectTypeOf<ContextMenuProps['label']>().toEqualTypeOf<string>()
expectTypeOf<CollapsibleProps['open']>().toEqualTypeOf<boolean | undefined>()
expectTypeOf<CollapsibleProps['onOpenChange']>().toEqualTypeOf<
  ((details: CollapsibleOpenChangeDetails) => void) | undefined
>()

// @ts-expect-error An alert dialog needs a description of the consequence.
const missingDescription: AlertDialogProps = {
  title: 'Delete?',
  trigger: 'Delete',
}
void missingDescription
const physicalSide: SheetProps = {
  title: 'T',
  trigger: 'Open',
  children: 'x',
  // @ts-expect-error Sheet sides are logical; use start or end instead of left.
  side: 'left',
}
void physicalSide
// @ts-expect-error A context menu area needs an accessible label.
const missingLabel: ContextMenuProps = { items: [], children: 'Area' }
void missingLabel
