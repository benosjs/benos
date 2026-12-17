import type { JSX } from '@benosjs/dom'
import { AuthBlock } from '../../../../registry/source/components/auth-block.js'
import type { AuthBlockCopy } from '../../../../registry/source/components/auth-block.js'
import { CheckoutBlock } from '../../../../registry/source/components/checkout-block.js'
import type { CheckoutBlockCopy } from '../../../../registry/source/components/checkout-block.js'
import { DashboardBlock } from '../../../../registry/source/components/dashboard-block.js'
import type { DashboardBlockCopy } from '../../../../registry/source/components/dashboard-block.js'
import { DataTableBlock } from '../../../../registry/source/components/data-table-block.js'
import type { DataTableBlockCopy } from '../../../../registry/source/components/data-table-block.js'
import { MarketingBlock } from '../../../../registry/source/components/marketing-block.js'
import { SettingsBlock } from '../../../../registry/source/components/settings-block.js'
import type { SettingsBlockCopy } from '../../../../registry/source/components/settings-block.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'
import './blocks.css'

const arabicAuth: AuthBlockCopy = {
  signInTitle: 'تسجيل الدخول',
  signUpTitle: 'إنشاء حساب',
  signInDescription: 'مرحبًا بعودتك. أدخل بياناتك للمتابعة.',
  signUpDescription: 'يستغرق الأمر دقيقة. لا حاجة إلى بطاقة.',
  name: 'الاسم الكامل',
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  confirmPassword: 'تأكيد كلمة المرور',
  passwordHint: '{min} أحرف على الأقل.',
  remember: 'أبقني مسجلًا على هذا الجهاز',
  terms: 'أوافق على شروط الخدمة',
  forgotPassword: 'نسيت كلمة المرور؟',
  signInSubmit: 'تسجيل الدخول',
  signUpSubmit: 'إنشاء الحساب',
  submitting: 'يرجى الانتظار…',
  toSignUpPrompt: 'جديد هنا؟',
  toSignUp: 'أنشئ حسابًا',
  toSignInPrompt: 'لديك حساب؟',
  toSignIn: 'سجّل الدخول',
  summaryTitle: 'راجع الحقول المحددة',
  nameRequired: 'أدخل اسمك.',
  emailRequired: 'أدخل بريدك الإلكتروني.',
  emailInvalid: 'أدخل بريدًا مثل name@example.com.',
  passwordRequired: 'أدخل كلمة المرور.',
  passwordShort: 'استخدم {min} أحرف على الأقل.',
  passwordMismatch: 'كلمتا المرور غير متطابقتين.',
  termsRequired: 'وافق على الشروط للمتابعة.',
}

const arabicDashboard: DashboardBlockCopy = {
  navLabel: 'الرئيسية',
  sidebarToggle: 'الشريط الجانبي',
  statsLabel: 'أرقام رئيسية',
  showTable: 'عرض جدول البيانات',
  activityTitle: 'النشاط الأخير',
  person: 'الشخص',
  action: 'الإجراء',
  time: 'الوقت',
  status: 'الحالة',
  emptyActivity: 'لا يوجد نشاط بعد.',
}

const arabicSettings: SettingsBlockCopy = {
  title: 'الإعدادات',
  description: 'أدر ملفك الشخصي وما نرسله إليك وحسابك.',
  sectionsLabel: 'أقسام الإعدادات',
  profileTab: 'الملف الشخصي',
  notificationsTab: 'الإشعارات',
  dangerTab: 'منطقة الخطر',
  profileTitle: 'الملف العام',
  name: 'الاسم الظاهر',
  email: 'البريد الإلكتروني',
  bio: 'نبذة عنك',
  bioHint: 'حتى {max} حرفًا. تظهر في ملفك.',
  saveProfile: 'حفظ الملف',
  profileSaved: 'تم حفظ الملف.',
  notificationsTitle: 'إشعارات البريد',
  productUpdates: 'تحديثات المنتج',
  productUpdatesHint: 'ميزات وتحسينات جديدة، مرة شهريًا تقريبًا.',
  mentions: 'الإشارات',
  mentionsHint: 'عندما يشير إليك أحد في تعليق.',
  securityAlerts: 'تنبيهات الأمان',
  securityAlertsHint: 'تسجيلات دخول من أجهزة جديدة وتغييرات كلمة المرور.',
  weeklyDigest: 'الملخص الأسبوعي',
  weeklyDigestHint: 'ملخص للنشاط كل يوم اثنين.',
  saveNotifications: 'حفظ التفضيلات',
  notificationsSaved: 'تم حفظ التفضيلات.',
  dangerTitle: 'حذف الحساب',
  dangerDescription: 'حذف حسابك يزيل ملفك وكل بياناتك. لا يمكن التراجع عن ذلك.',
  deleteAccount: 'حذف الحساب…',
  deleteTitle: 'حذف حسابك؟',
  deleteDescription: 'ستُزال بياناتك نهائيًا.',
  deleteConfirm: 'حذف الحساب',
  cancel: 'إلغاء',
  saving: 'جارٍ الحفظ…',
  nameRequired: 'أدخل اسمًا ظاهرًا.',
  emailInvalid: 'أدخل بريدًا مثل name@example.com.',
  bioTooLong: 'اجعلها أقل من {max} حرفًا.',
}

const arabicTable: DataTableBlockCopy = {
  filterLabel: 'تصفية الصفوف',
  filterPlaceholder: 'اكتب للتصفية…',
  selectAll: 'تحديد كل صفوف هذه الصفحة',
  selectRow: 'تحديد {row}',
  selected: 'تم تحديد {count} من {total}.',
  showing: 'عرض {from}–{to} من {total}.',
  empty: 'لا توجد صفوف مطابقة.',
  paginationLabel: 'صفحات الجدول',
  previous: 'السابق',
  next: 'التالي',
  page: 'الصفحة {page}',
}

const arabicCheckout: CheckoutBlockCopy = {
  title: 'إتمام الشراء',
  contact: 'التواصل',
  email: 'البريد الإلكتروني',
  shipping: 'عنوان الشحن',
  name: 'الاسم الكامل',
  address: 'عنوان الشارع',
  city: 'المدينة',
  postalCode: 'الرمز البريدي',
  country: 'البلد أو المنطقة',
  countryPlaceholder: 'اختر…',
  payment: 'الدفع',
  paymentNote: 'تخطيط فقط: لا يتم أي دفع. اربط حقول مزود الدفع قبل الإطلاق.',
  cardName: 'الاسم على البطاقة',
  cardNumber: 'رقم البطاقة',
  expiry: 'تاريخ الانتهاء',
  expiryHint: 'MM/YY',
  cvc: 'رمز الأمان',
  pay: 'ادفع {total}',
  paying: 'جارٍ المعالجة…',
  summaryTitle: 'ملخص الطلب',
  quantity: 'الكمية: {count}',
  subtotal: 'المجموع الفرعي',
  shippingCost: 'الشحن',
  tax: 'الضريبة',
  total: 'الإجمالي',
  free: 'مجاني',
  errorsTitle: 'راجع الحقول المحددة',
  required: 'أدخل {field}.',
  emailInvalid: 'أدخل بريدًا مثل name@example.com.',
  postalCodeInvalid: 'أدخل رمزًا بريديًا صالحًا.',
  cardNumberInvalid: 'أدخل رقم بطاقة صالحًا.',
  expiryInvalid: 'أدخل التاريخ بصيغة MM/YY.',
  expiryPast: 'انتهت صلاحية هذه البطاقة.',
  cvcInvalid: 'أدخل رمز الأمان المكوّن من 3 أو 4 أرقام.',
}

const team = [
  { id: 't1', name: 'Ada Lovelace', role: 'Engineer', projects: 7 },
  { id: 't2', name: 'Grace Hopper', role: 'Admiral', projects: 12 },
  { id: 't3', name: 'Alan Turing', role: 'Researcher', projects: 3 },
  { id: 't4', name: 'Katherine Johnson', role: 'Mathematician', projects: 9 },
  { id: 't5', name: 'Margaret Hamilton', role: 'Engineer', projects: 11 },
  { id: 't6', name: 'Edsger Dijkstra', role: 'Researcher', projects: 5 },
]

const arabicTeam = [
  { id: 't1', name: 'ليلى حداد', role: 'مهندسة', projects: 7 },
  { id: 't2', name: 'سامي خوري', role: 'مصمم', projects: 12 },
  { id: 't3', name: 'نور عيسى', role: 'باحثة', projects: 3 },
  { id: 't4', name: 'كريم سعد', role: 'محلل', projects: 9 },
  { id: 't5', name: 'هالة نصر', role: 'مهندسة', projects: 11 },
  { id: 't6', name: 'رامي طعمة', role: 'باحث', projects: 5 },
]

export function BlocksSamples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  const t = (en: string, ar: string) => (rtl ? ar : en)
  const dir = rtl ? ('rtl' as const) : undefined
  const id = (name: string) => 'catalog-' + name + '-' + props.mode
  return (
    <CatalogSection
      mode={props.mode}
      id="blocks"
      title={t('Blocks', 'القوالب')}
      guides={[
        ['../blocks/auth-block', 'Auth'],
        ['../blocks/dashboard-block', 'Dashboard'],
        ['../blocks/settings-block', 'Settings'],
        ['../blocks/data-table-block', 'Data table'],
        ['../blocks/marketing-block', 'Marketing'],
        ['../blocks/checkout-block', 'Checkout'],
      ]}
    >
      <Demo title={t('Auth', 'الدخول')} wide>
        <AuthBlock
          id={id('auth')}
          {...(rtl ? { copy: arabicAuth, dir } : {})}
        />
      </Demo>
      <Demo title={t('Dashboard', 'لوحة التحكم')} wide>
        <DashboardBlock
          id={id('dashboard')}
          {...(rtl ? { copy: arabicDashboard, dir } : {})}
          title={t('Overview', 'نظرة عامة')}
          description={t('This month at a glance.', 'هذا الشهر في لمحة.')}
          brand={t('Benos', 'بينوس')}
          user={{
            name: t('Ada Lovelace', 'ليلى حداد'),
            detail: t('Admin', 'مديرة'),
          }}
          nav={[
            {
              label: t('Workspace', 'مساحة العمل'),
              items: [
                {
                  label: t('Overview', 'نظرة عامة'),
                  href: '#',
                  icon: '◧',
                  current: true,
                },
                {
                  label: t('Reports', 'التقارير'),
                  href: '#',
                  icon: '▤',
                  badge: '3',
                },
                { label: t('Team', 'الفريق'), href: '#', icon: '◎' },
              ],
            },
          ]}
          stats={[
            {
              label: t('Visitors', 'الزوار'),
              value: '4,210',
              change: '+12%',
              changeLabel: t(
                'up 12% from last month',
                'ارتفاع 12% عن الشهر الماضي',
              ),
              trend: 'up',
            },
            {
              label: t('Signups', 'التسجيلات'),
              value: '312',
              change: '-3%',
              changeLabel: t(
                'down 3% from last month',
                'انخفاض 3% عن الشهر الماضي',
              ),
              trend: 'down',
            },
            {
              label: t('Revenue', 'الإيرادات'),
              value: '$8,940',
              change: '0%',
              trend: 'flat',
            },
          ]}
          chart={{
            title: t('Visits by month', 'الزيارات حسب الشهر'),
            data: rtl
              ? [
                  { month: 'يناير', visits: 120, signups: 32 },
                  { month: 'فبراير', visits: 180, signups: 41 },
                  { month: 'مارس', visits: 150, signups: 38 },
                  { month: 'أبريل', visits: 240, signups: 66 },
                ]
              : [
                  { month: 'Jan', visits: 120, signups: 32 },
                  { month: 'Feb', visits: 180, signups: 41 },
                  { month: 'Mar', visits: 150, signups: 38 },
                  { month: 'Apr', visits: 240, signups: 66 },
                ],
            series: [
              { key: 'visits', label: t('Visits', 'الزيارات') },
              { key: 'signups', label: t('Signups', 'التسجيلات') },
            ],
            x: 'month',
            xLabel: t('Month', 'الشهر'),
          }}
          activity={[
            {
              id: 'a1',
              name: t('Grace Hopper', 'سامي خوري'),
              action: t('Published a report', 'نشر تقريرًا'),
              time: t('2 hours ago', 'قبل ساعتين'),
              status: t('Done', 'مكتمل'),
              tone: 'success',
            },
            {
              id: 'a2',
              name: t('Alan Turing', 'نور عيسى'),
              action: t('Requested access', 'طلبت صلاحية'),
              time: t('Yesterday', 'أمس'),
              status: t('Pending', 'قيد الانتظار'),
              tone: 'warning',
            },
          ]}
        />
      </Demo>
      <Demo title={t('Settings', 'الإعدادات')} wide>
        <SettingsBlock
          id={id('settings')}
          {...(rtl ? { copy: arabicSettings, dir } : {})}
          profile={{
            name: t('Ada Lovelace', 'ليلى حداد'),
            email: 'ada@example.com',
            bio: '',
          }}
        />
      </Demo>
      <Demo title={t('Data table', 'جدول البيانات')} wide>
        <DataTableBlock
          id={id('data-table')}
          {...(rtl ? { copy: arabicTable, dir } : {})}
          caption={t('Team members', 'أعضاء الفريق')}
          rows={rtl ? arabicTeam : team}
          rowKey={(row) => row.id}
          rowLabel={(row) => row.name}
          pageSize={4}
          columns={[
            {
              key: 'name',
              label: t('Name', 'الاسم'),
              value: (row) => row.name,
            },
            {
              key: 'role',
              label: t('Role', 'الدور'),
              value: (row) => row.role,
            },
            {
              key: 'projects',
              label: t('Projects', 'المشاريع'),
              value: (row) => row.projects,
              type: 'number',
            },
          ]}
        />
      </Demo>
      <Demo title={t('Marketing', 'التسويق')} wide>
        <MarketingBlock
          id={id('marketing')}
          {...(rtl
            ? {
                dir,
                copy: {
                  featuresTitle: 'الميزات',
                  pricingTitle: 'الأسعار',
                  faqTitle: 'أسئلة وأجوبة',
                  footerLinks: 'التذييل',
                },
              }
            : {})}
          hero={{
            eyebrow: t('New in 0.8', 'جديد في 0.8'),
            title: t('Interfaces you own, end to end', 'واجهات تملكها بالكامل'),
            lead: t(
              'Copy accessible source into your app and shape it to your product.',
              'انسخ مصدرًا يسهل الوصول إليه إلى تطبيقك وشكّله كما تريد.',
            ),
            primary: { label: t('Get started', 'ابدأ الآن'), href: '#' },
            secondary: {
              label: t('Read the guides', 'اقرأ الأدلة'),
              href: '#',
            },
          }}
          features={[
            {
              title: t('Signals first', 'الإشارات أولًا'),
              description: t(
                'Only what changed updates.',
                'يتحدث فقط ما تغيّر.',
              ),
              icon: '⚡',
            },
            {
              title: t('Keyboard ready', 'جاهز للوحة المفاتيح'),
              description: t(
                'Every block is tested with axe.',
                'كل قالب مختبر باستخدام axe.',
              ),
              icon: '⌨',
            },
            {
              title: t('Right to left', 'من اليمين لليسار'),
              description: t(
                'Logical CSS throughout.',
                'خصائص CSS منطقية في كل مكان.',
              ),
              icon: '⇄',
            },
          ]}
          plans={[
            {
              name: t('Hobby', 'هواية'),
              price: '$0',
              period: t('per month', 'شهريًا'),
              description: t('For side projects.', 'للمشاريع الجانبية.'),
              features: [
                t('One project', 'مشروع واحد'),
                t('Community help', 'دعم المجتمع'),
              ],
              cta: { label: t('Start free', 'ابدأ مجانًا'), href: '#' },
            },
            {
              name: t('Team', 'فريق'),
              price: '$24',
              period: t('per month', 'شهريًا'),
              description: t('For growing teams.', 'للفرق النامية.'),
              features: [
                t('Unlimited projects', 'مشاريع غير محدودة'),
                t('Priority support', 'دعم ذو أولوية'),
              ],
              cta: { label: t('Choose Team', 'اختر فريق'), href: '#' },
              highlighted: true,
              badge: t('Most popular', 'الأكثر طلبًا'),
            },
          ]}
          faq={[
            {
              question: t('Is there a free plan?', 'هل توجد خطة مجانية؟'),
              answer: t(
                'Yes, Hobby is free forever.',
                'نعم، خطة الهواية مجانية دائمًا.',
              ),
            },
            {
              question: t(
                'Can I cancel any time?',
                'هل يمكنني الإلغاء في أي وقت؟',
              ),
              answer: t('Yes, from your settings.', 'نعم، من الإعدادات.'),
            },
          ]}
          footer={{
            brand: t('Benos', 'بينوس'),
            links: [
              { label: t('Privacy', 'الخصوصية'), href: '#' },
              { label: t('Terms', 'الشروط'), href: '#' },
            ],
            note: t('An example page.', 'صفحة مثال.'),
          }}
        />
      </Demo>
      <Demo title={t('Checkout', 'الدفع')} wide>
        <CheckoutBlock
          id={id('checkout')}
          {...(rtl
            ? { copy: arabicCheckout, dir, locale: 'ar-LB' }
            : { locale: 'en-US' })}
          shippingCost={5}
          taxRate={0.1}
          items={[
            {
              id: 'i1',
              name: t('Notebook', 'دفتر'),
              detail: t('A5, dotted', 'A5، منقط'),
              quantity: 2,
              price: 12.5,
            },
            { id: 'i2', name: t('Pen', 'قلم'), quantity: 1, price: 4 },
          ]}
        />
      </Demo>
    </CatalogSection>
  )
}
