import { expectTypeOf } from 'expect-type'
import type {
  CarouselProps,
  CarouselSlide,
} from '../registry/source/components/carousel.js'
import type {
  ChartProps,
  ChartType,
} from '../registry/source/components/chart.js'
import type {
  ItemProps,
  ItemSize,
  ItemVariant,
} from '../registry/source/components/item.js'
import type {
  MenubarMenu,
  MenubarProps,
} from '../registry/source/components/menubar.js'
import type {
  NavigationMenuItem,
  NavigationMenuProps,
} from '../registry/source/components/navigation-menu.js'
import type {
  ResizableDirection,
  ResizablePanel,
  ResizableProps,
} from '../registry/source/components/resizable.js'
import type {
  SidebarGroup,
  SidebarProps,
} from '../registry/source/components/sidebar.js'
import type {
  HeadingLevel,
  HeadingProps,
  TextProps,
} from '../registry/source/components/typography.js'

expectTypeOf<SidebarProps['groups']>().toEqualTypeOf<readonly SidebarGroup[]>()
expectTypeOf<SidebarProps['collapsed']>().toEqualTypeOf<boolean | undefined>()
expectTypeOf<SidebarProps['onCollapsedChange']>().toEqualTypeOf<
  ((collapsed: boolean) => void) | undefined
>()
expectTypeOf<ResizableProps['panels']>().toEqualTypeOf<
  readonly ResizablePanel[]
>()
expectTypeOf<ResizableProps['direction']>().toEqualTypeOf<
  ResizableDirection | undefined
>()
expectTypeOf<ResizableProps['onLayout']>().toEqualTypeOf<
  ((sizes: number[]) => void) | undefined
>()
expectTypeOf<CarouselProps['slides']>().toEqualTypeOf<
  readonly CarouselSlide[]
>()
expectTypeOf<CarouselProps['index']>().toEqualTypeOf<number | undefined>()
expectTypeOf<MenubarProps['menus']>().toEqualTypeOf<readonly MenubarMenu[]>()
expectTypeOf<MenubarProps['onSelect']>().toEqualTypeOf<
  ((menu: string, value: string) => void) | undefined
>()
expectTypeOf<NavigationMenuProps['items']>().toEqualTypeOf<
  readonly NavigationMenuItem[]
>()
expectTypeOf<NavigationMenuProps['ref']>().toEqualTypeOf<
  ((element: HTMLElement) => void) | undefined
>()

type Sale = { month: string; revenue: number }
expectTypeOf<ChartProps<Sale>['x']>().toEqualTypeOf<'month' | 'revenue'>()
expectTypeOf<ChartProps<Sale>['type']>().toEqualTypeOf<ChartType | undefined>()
expectTypeOf<ChartProps<Sale>['data']>().toEqualTypeOf<readonly Sale[]>()

expectTypeOf<ItemProps['variant']>().toEqualTypeOf<ItemVariant | undefined>()
expectTypeOf<ItemProps['size']>().toEqualTypeOf<ItemSize | undefined>()
expectTypeOf<HeadingProps['level']>().toEqualTypeOf<HeadingLevel>()
expectTypeOf<TextProps['variant']>().toEqualTypeOf<
  'default' | 'lead' | 'muted' | 'small' | undefined
>()

// @ts-expect-error The sidebar landmark needs a label.
const missingLabel: SidebarProps = { groups: [] }
void missingLabel
// @ts-expect-error A chart needs a title for its accessible name.
const missingTitle: ChartProps<Sale> = { data: [], series: [], x: 'month' }
void missingTitle
const wrongKey: ChartProps<Sale> = {
  title: 'Sales',
  data: [],
  x: 'month',
  // @ts-expect-error Series keys must be keys of the row type.
  series: [{ key: 'cost', label: 'Cost' }],
}
void wrongKey
// @ts-expect-error Headings need a level.
const missingLevel: HeadingProps = {}
void missingLevel
