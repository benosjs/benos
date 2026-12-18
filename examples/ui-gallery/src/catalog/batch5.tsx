import type { JSX } from '@benosjs/dom'
import { Alert } from '../../../../registry/source/components/alert.js'
import { AspectRatio } from '../../../../registry/source/components/aspect-ratio.js'
import { Avatar } from '../../../../registry/source/components/avatar.js'
import { Breadcrumb } from '../../../../registry/source/components/breadcrumb.js'
import { Kbd, KbdGroup } from '../../../../registry/source/components/kbd.js'
import { Progress } from '../../../../registry/source/components/progress.js'
import { Skeleton } from '../../../../registry/source/components/skeleton.js'
import { Spinner } from '../../../../registry/source/components/spinner.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'

export function Batch5Samples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  return (
    <CatalogSection
      mode={props.mode}
      id="display"
      title="Display"
      guides={[
        ['alert', 'Alert'],
        ['avatar', 'Avatar'],
        ['breadcrumb', 'Breadcrumb'],
        ['skeleton', 'Skeleton'],
        ['progress', 'Progress'],
        ['spinner', 'Spinner'],
        ['kbd', 'Kbd'],
        ['aspect-ratio', 'Aspect ratio'],
      ]}
    >
      <Demo title="Alert" wide>
        <div class="catalog-stack">
          <Alert title={rtl ? 'تحديث متاح' : 'Update available'} icon="i">
            {rtl
              ? 'أعد التشغيل لتثبيت الإصدار الجديد.'
              : 'Restart to install the new version.'}
          </Alert>
          <Alert tone="success" title={rtl ? 'تم النشر' : 'Deployed'} icon="✓">
            {rtl ? 'الإصدار متاح الآن.' : 'The release is live.'}
          </Alert>
          <Alert
            tone="warning"
            title={rtl ? 'الحصة تقترب' : 'Quota almost used'}
            icon="!"
          >
            {rtl
              ? 'استخدمت ٩٠٪ من الحصة.'
              : 'You have used 90% of this month’s quota.'}
          </Alert>
          <Alert
            tone="danger"
            title={rtl ? 'فشل الدفع' : 'Payment failed'}
            icon="×"
          >
            {rtl
              ? 'حدّث بطاقتك.'
              : 'Update your card to keep the workspace active.'}
          </Alert>
        </div>
      </Demo>
      <Demo title="Avatar">
        <div class="catalog-row">
          <Avatar name="Amina Saleh" src="/benos-mark-navy.png" />
          <Avatar name="Daniel Haddad" />
          <Avatar name="مريم خوري" size="lg" />
          <Avatar name="Omar Nasser" size="sm" shape="square" />
        </div>
      </Demo>
      <Demo title="Breadcrumb">
        <Breadcrumb
          items={[
            { label: rtl ? 'الرئيسية' : 'Home', href: '#' },
            { label: rtl ? 'المشاريع' : 'Projects', href: '#' },
            { label: rtl ? 'الإعدادات' : 'Settings' },
          ]}
          label={rtl ? 'مسار التنقل' : 'Breadcrumb'}
        />
      </Demo>
      <Demo title="Progress">
        <div class="catalog-stack">
          <Progress
            label={rtl ? 'رفع الملفات' : 'Uploading files'}
            value={62}
            showValue
          />
          <Progress
            label={rtl ? 'التحميل' : 'Preparing export'}
            tone="success"
          />
        </div>
      </Demo>
      <Demo title="Skeleton">
        <div
          class="catalog-row"
          aria-busy="true"
          aria-label={rtl ? 'جار التحميل' : 'Loading profile'}
        >
          <Skeleton shape="circle" />
          <div class="catalog-stack catalog-grow">
            <Skeleton width="70%" />
            <Skeleton width="45%" />
          </div>
        </div>
      </Demo>
      <Demo title="Spinner">
        <div class="catalog-row">
          <Spinner size="sm" />
          <Spinner label={rtl ? 'جار الحفظ' : 'Saving'} />
          <Spinner size="lg" />
        </div>
      </Demo>
      <Demo title="Kbd">
        <p class="catalog-text">
          {rtl ? 'افتح الأوامر بـ ' : 'Open the command menu with '}
          <KbdGroup keys={['Ctrl', 'K']} />
          {rtl ? ' أو ' : ' or '}
          <Kbd>/</Kbd>
        </p>
      </Demo>
      <Demo title="Aspect ratio">
        <AspectRatio ratio={16 / 9} class="catalog-media">
          <img
            src="/benos-mark-navy.png"
            alt={rtl ? 'شعار بينوس' : 'Benos mark'}
          />
        </AspectRatio>
      </Demo>
    </CatalogSection>
  )
}
