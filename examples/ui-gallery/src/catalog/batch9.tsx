import type { JSX } from '@benosjs/dom'
import { Carousel } from '../../../../registry/source/components/carousel.js'
import { Chart } from '../../../../registry/source/components/chart.js'
import { Item, ItemGroup } from '../../../../registry/source/components/item.js'
import { Menubar } from '../../../../registry/source/components/menubar.js'
import { NavigationMenu } from '../../../../registry/source/components/navigation-menu.js'
import { Resizable } from '../../../../registry/source/components/resizable.js'
import { Sidebar } from '../../../../registry/source/components/sidebar.js'
import {
  Heading,
  Prose,
  Text,
} from '../../../../registry/source/components/typography.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'

const months = [
  { month: 'Jan', visits: 120, signups: 32 },
  { month: 'Feb', visits: 180, signups: 41 },
  { month: 'Mar', visits: 150, signups: 38 },
  { month: 'Apr', visits: 240, signups: 66 },
  { month: 'May', visits: 210, signups: 59 },
]

const arabicMonths = [
  { month: 'يناير', visits: 120, signups: 32 },
  { month: 'فبراير', visits: 180, signups: 41 },
  { month: 'مارس', visits: 150, signups: 38 },
  { month: 'أبريل', visits: 240, signups: 66 },
  { month: 'مايو', visits: 210, signups: 59 },
]

export function Batch9Samples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  const t = (en: string, ar: string) => (rtl ? ar : en)
  return (
    <CatalogSection
      mode={props.mode}
      id="app-shell"
      title={t('App shell', 'هيكل التطبيق')}
      guides={[
        ['sidebar', 'Sidebar'],
        ['resizable', 'Resizable'],
        ['carousel', 'Carousel'],
        ['menubar', 'Menubar'],
        ['navigation-menu', 'Navigation menu'],
        ['chart', 'Chart'],
        ['item', 'Item'],
        ['typography', 'Typography'],
      ]}
    >
      <Demo title="Sidebar" wide>
        <div class="catalog9-shell">
          <Sidebar
            id={'catalog-sidebar-' + props.mode}
            label={t('Workspace', 'مساحة العمل')}
            toggleLabel={t('Sidebar', 'الشريط الجانبي')}
            header={t('Benos', 'بينوس')}
            groups={[
              {
                label: t('Overview', 'نظرة عامة'),
                items: [
                  {
                    label: t('Dashboard', 'لوحة التحكم'),
                    href: '#',
                    icon: '◧',
                    current: true,
                  },
                  {
                    label: t('Inbox', 'الوارد'),
                    href: '#',
                    icon: '✉',
                    badge: '4',
                  },
                  { label: t('Reports', 'التقارير'), href: '#', icon: '▤' },
                ],
              },
              {
                label: t('Settings', 'الإعدادات'),
                collapsible: true,
                items: [
                  { label: t('Profile', 'الملف الشخصي'), href: '#', icon: '☺' },
                  { label: t('Billing', 'الفوترة'), href: '#', icon: '¤' },
                ],
              },
            ]}
          />
          <div class="catalog9-shell__main">
            <Text variant="muted">{t('Main content', 'المحتوى الرئيسي')}</Text>
          </div>
        </div>
      </Demo>
      <Demo title="Resizable" wide>
        <Resizable
          id={'catalog-resizable-' + props.mode}
          class="catalog9-resizable"
          panels={[
            {
              label: t('Files', 'الملفات'),
              defaultSize: 30,
              minSize: 15,
              content: <div class="catalog9-pane">{t('Files', 'الملفات')}</div>,
            },
            {
              label: t('Editor', 'المحرر'),
              defaultSize: 70,
              minSize: 30,
              content: <div class="catalog9-pane">{t('Editor', 'المحرر')}</div>,
            },
          ]}
        />
      </Demo>
      <Demo title="Carousel">
        <Carousel
          id={'catalog-carousel-' + props.mode}
          label={t('Featured', 'مميز')}
          previousLabel={t('Previous slide', 'الشريحة السابقة')}
          nextLabel={t('Next slide', 'الشريحة التالية')}
          dotsLabel={t('Choose slide', 'اختر الشريحة')}
          slideLabel={(n, total) =>
            rtl ? n + ' من ' + total : n + ' of ' + total
          }
          dotLabel={(n) => t('Slide ', 'الشريحة ') + n}
          slides={[1, 2, 3].map((n) => ({
            content: (
              <div class="catalog9-slide">
                {t('Slide', 'الشريحة')} {n}
              </div>
            ),
          }))}
        />
      </Demo>
      <Demo title="Menubar">
        <Menubar
          id={'catalog-menubar-' + props.mode}
          label={t('Editor', 'المحرر')}
          menus={[
            {
              label: t('File', 'ملف'),
              items: [
                {
                  value: 'new',
                  label: t('New file', 'ملف جديد'),
                  shortcut: 'Ctrl+N',
                },
                {
                  value: 'open',
                  label: t('Open…', 'فتح…'),
                  shortcut: 'Ctrl+O',
                },
                { value: 'print', label: t('Print', 'طباعة'), disabled: true },
              ],
            },
            {
              label: t('Edit', 'تحرير'),
              items: [
                {
                  value: 'undo',
                  label: t('Undo', 'تراجع'),
                  shortcut: 'Ctrl+Z',
                },
                {
                  value: 'redo',
                  label: t('Redo', 'إعادة'),
                  shortcut: 'Ctrl+Y',
                },
              ],
            },
            {
              label: t('View', 'عرض'),
              items: [{ value: 'zoom', label: t('Zoom in', 'تكبير') }],
            },
          ]}
        />
      </Demo>
      <Demo title="Navigation menu">
        <NavigationMenu
          id={'catalog-navigation-' + props.mode}
          label={t('Site', 'الموقع')}
          items={[
            {
              label: t('Products', 'المنتجات'),
              links: [
                {
                  label: t('Analytics', 'التحليلات'),
                  href: '#',
                  description: t('Charts and reports', 'مخططات وتقارير'),
                },
                {
                  label: t('Automation', 'الأتمتة'),
                  href: '#',
                  description: t(
                    'Workflows that run themselves',
                    'سير عمل تلقائي',
                  ),
                },
              ],
            },
            { label: t('Pricing', 'الأسعار'), href: '#' },
            { label: t('Docs', 'التوثيق'), href: '#', current: true },
          ]}
        />
      </Demo>
      <Demo title="Chart" wide>
        <div class="catalog9-charts">
          <Chart
            id={'catalog-chart-bar-' + props.mode}
            title={t(
              'Monthly visits and sign-ups',
              'الزيارات والتسجيلات الشهرية',
            )}
            data={rtl ? arabicMonths : months}
            x="month"
            xLabel={t('Month', 'الشهر')}
            series={[
              { key: 'visits', label: t('Visits', 'الزيارات') },
              { key: 'signups', label: t('Sign-ups', 'التسجيلات') },
            ]}
          />
          <Chart
            id={'catalog-chart-line-' + props.mode}
            type="area"
            title={t('Visit trend', 'اتجاه الزيارات')}
            data={rtl ? arabicMonths : months}
            x="month"
            xLabel={t('Month', 'الشهر')}
            series={[{ key: 'visits', label: t('Visits', 'الزيارات') }]}
          />
        </div>
      </Demo>
      <Demo title="Item">
        <ItemGroup>
          <Item
            variant="outline"
            media={<span aria-hidden="true">✉</span>}
            title={t('Email alerts', 'تنبيهات البريد')}
            description={t('Daily digest at 9:00', 'ملخص يومي الساعة ٩:٠٠')}
            href="#"
          />
          <Item
            variant="muted"
            size="sm"
            media={<span aria-hidden="true">⚙</span>}
            title={t('Integrations', 'التكاملات')}
            description={t('3 connected', '٣ متصلة')}
          />
        </ItemGroup>
      </Demo>
      <Demo title="Typography" wide>
        <Prose>
          <Heading level={4}>{t('Release notes', 'ملاحظات الإصدار')}</Heading>
          <p class="benos-prose__lead">
            {t(
              'A faster router and new components.',
              'موجّه أسرع ومكونات جديدة.',
            )}
          </p>
          <p>
            {t('Run ', 'شغّل ')}
            <code>pnpm add @benosjs/dom</code>
            {t(' then press ', ' ثم اضغط ')}
            <kbd>Ctrl</kbd>+<kbd>K</kbd>.
          </p>
          <blockquote>
            {t('Small runtime, big wins.', 'وقت تشغيل صغير، مكاسب كبيرة.')}
          </blockquote>
          <ul>
            <li>{t('Fine-grained updates', 'تحديثات دقيقة')}</li>
            <li>{t('Typed props', 'خصائص مكتوبة')}</li>
          </ul>
        </Prose>
      </Demo>
    </CatalogSection>
  )
}
