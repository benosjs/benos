import type { JSX } from '@benosjs/dom'
import { AlertDialog } from '../../../../registry/source/components/alert-dialog.js'
import { Collapsible } from '../../../../registry/source/components/collapsible.js'
import { ContextMenu } from '../../../../registry/source/components/context-menu.js'
import { Drawer } from '../../../../registry/source/components/drawer.js'
import { HoverCard } from '../../../../registry/source/components/hover-card.js'
import { Sheet } from '../../../../registry/source/components/sheet.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'

export function Batch6Samples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  return (
    <CatalogSection
      mode={props.mode}
      id="overlays-disclosure"
      title={rtl ? 'الطبقات والإفصاح' : 'Overlays and disclosure'}
      guides={[
        ['alert-dialog', 'Alert dialog'],
        ['sheet', 'Sheet'],
        ['drawer', 'Drawer'],
        ['hover-card', 'Hover card'],
        ['context-menu', 'Context menu'],
        ['collapsible', 'Collapsible'],
      ]}
    >
      <Demo title="Alert dialog">
        <AlertDialog
          id={'catalog-alert-dialog-' + props.mode}
          trigger={rtl ? 'حذف المشروع' : 'Delete project'}
          triggerVariant="danger"
          title={rtl ? 'حذف هذا المشروع؟' : 'Delete this project?'}
          description={
            rtl
              ? 'سيُحذف المشروع وجميع عمليات النشر. لا يمكن التراجع عن ذلك.'
              : 'This removes the project and its deployments. It cannot be undone.'
          }
          actionLabel={rtl ? 'حذف' : 'Delete'}
          cancelLabel={rtl ? 'إلغاء' : 'Cancel'}
          actionVariant="danger"
        />
      </Demo>
      <Demo title="Sheet">
        <div class="catalog-row">
          <Sheet
            id={'catalog-sheet-start-' + props.mode}
            side="start"
            trigger={rtl ? 'القائمة' : 'Menu'}
            title={rtl ? 'التنقل' : 'Navigation'}
            description={
              rtl ? 'انتقل إلى قسم آخر.' : 'Jump to another section.'
            }
            closeLabel={rtl ? 'إغلاق' : 'Close'}
          >
            <ul class="catalog6-list">
              <li>{rtl ? 'لوحة التحكم' : 'Dashboard'}</li>
              <li>{rtl ? 'المشاريع' : 'Projects'}</li>
              <li>{rtl ? 'الإعدادات' : 'Settings'}</li>
            </ul>
          </Sheet>
          <Sheet
            id={'catalog-sheet-end-' + props.mode}
            trigger={rtl ? 'تعديل الملف' : 'Edit profile'}
            triggerVariant="outline"
            title={rtl ? 'تعديل الملف الشخصي' : 'Edit profile'}
            description={
              rtl ? 'غيّر اسمك المعروض.' : 'Change your display name.'
            }
            closeLabel={rtl ? 'إغلاق' : 'Close'}
          >
            <label class="catalog6-field">
              {rtl ? 'الاسم' : 'Name'}
              <input value={rtl ? 'أمينة' : 'Amina'} />
            </label>
          </Sheet>
        </div>
      </Demo>
      <Demo title="Drawer">
        <Drawer
          id={'catalog-drawer-' + props.mode}
          trigger={rtl ? 'مشاركة' : 'Share'}
          title={rtl ? 'مشاركة هذه الصفحة' : 'Share this page'}
          description={
            rtl ? 'أرسل رابطًا إلى فريقك.' : 'Send a link to your team.'
          }
          closeLabel={rtl ? 'إغلاق' : 'Close'}
        >
          <p>
            {rtl
              ? 'يمكن لأي شخص لديه الرابط عرض هذه الصفحة. اسحب المقبض لأسفل للإغلاق.'
              : 'Anyone with the link can view this page. Drag the handle down to close.'}
          </p>
        </Drawer>
      </Demo>
      <Demo title="Hover card">
        <p class="catalog-text">
          {rtl ? 'كتبه ' : 'Written by '}
          <HoverCard
            id={'catalog-hover-card-' + props.mode}
            href="#people"
            trigger={rtl ? 'أمينة صالح' : 'Amina Saleh'}
          >
            <p class="catalog6-card-title">
              {rtl ? 'أمينة صالح' : 'Amina Saleh'}
            </p>
            <p class="catalog6-card-text">
              {rtl
                ? 'قائدة أنظمة التصميم. انضمت في ٢٠٢١.'
                : 'Design systems lead. Joined in 2021.'}
            </p>
          </HoverCard>
        </p>
      </Demo>
      <Demo title="Context menu">
        <ContextMenu
          id={'catalog-context-menu-' + props.mode}
          label={rtl ? 'ملف التقرير' : 'Report file'}
          instructions={
            rtl
              ? 'اضغط Shift+F10 أو مفتاح القائمة لفتح قائمة السياق.'
              : 'Press Shift+F10 or the Menu key to open the context menu.'
          }
          items={[
            { value: 'open', label: rtl ? 'فتح' : 'Open' },
            { value: 'rename', label: rtl ? 'إعادة تسمية' : 'Rename' },
            { value: 'share', label: rtl ? 'مشاركة' : 'Share' },
            { value: 'delete', label: rtl ? 'حذف' : 'Delete', disabled: true },
          ]}
        >
          {rtl ? 'انقر بزر الفأرة الأيمن هنا' : 'Right-click here'}
        </ContextMenu>
      </Demo>
      <Demo title="Collapsible">
        <Collapsible
          id={'catalog-collapsible-' + props.mode}
          trigger={rtl ? 'الإعدادات المتقدمة' : 'Advanced settings'}
        >
          <p class="catalog-text">
            {rtl
              ? 'نادرًا ما تحتاج إلى هذه الخيارات.'
              : 'These options are rarely needed.'}
          </p>
        </Collapsible>
      </Demo>
    </CatalogSection>
  )
}
