import type { JSX } from '@benosjs/dom'
import { Button } from '../../../../registry/source/components/button.js'
import { ButtonGroup } from '../../../../registry/source/components/button-group.js'
import { Combobox } from '../../../../registry/source/components/combobox.js'
import { InputGroup } from '../../../../registry/source/components/input-group.js'
import { InputOTP } from '../../../../registry/source/components/input-otp.js'
import { NativeSelect } from '../../../../registry/source/components/native-select.js'
import { Slider } from '../../../../registry/source/components/slider.js'
import { Toggle } from '../../../../registry/source/components/toggle.js'
import { ToggleGroup } from '../../../../registry/source/components/toggle-group.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'

export function Batch7Samples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  const suffix = '-' + props.mode
  return (
    <CatalogSection
      mode={props.mode}
      id="form-controls"
      title="Form controls"
      guides={[
        ['slider', 'Slider'],
        ['toggle', 'Toggle'],
        ['toggle-group', 'Toggle group'],
        ['input-otp', 'Input OTP'],
        ['native-select', 'Native select'],
        ['input-group', 'Input group'],
        ['button-group', 'Button group'],
        ['combobox', 'Combobox'],
      ]}
    >
      <Demo title="Slider">
        <div class="catalog-stack">
          <Slider
            id={'catalog7-volume' + suffix}
            label={rtl ? 'مستوى الصوت' : 'Volume'}
            defaultValue={60}
            showValue
            formatValue={(value) => value + '%'}
          />
          <Slider
            id={'catalog7-disabled-slider' + suffix}
            label={rtl ? 'السطوع' : 'Brightness'}
            defaultValue={30}
            disabled
          />
        </div>
      </Demo>
      <Demo title="Toggle">
        <div class="catalog-row">
          <Toggle aria-label={rtl ? 'غامق' : 'Bold'} defaultPressed>
            <strong aria-hidden="true">B</strong>
          </Toggle>
          <Toggle variant="outline" aria-label={rtl ? 'مائل' : 'Italic'}>
            <em aria-hidden="true">I</em>
          </Toggle>
          <Toggle size="sm" variant="outline">
            {rtl ? 'مثبّت' : 'Pinned'}
          </Toggle>
        </div>
      </Demo>
      <Demo title="Toggle group">
        <div class="catalog-stack">
          <ToggleGroup
            label={rtl ? 'محاذاة النص' : 'Text alignment'}
            variant="outline"
            defaultValue={['start']}
            items={[
              { value: 'start', label: rtl ? 'البداية' : 'Start' },
              { value: 'center', label: rtl ? 'الوسط' : 'Center' },
              { value: 'end', label: rtl ? 'النهاية' : 'End' },
            ]}
          />
          <ToggleGroup
            label={rtl ? 'التنسيق' : 'Formatting'}
            type="multiple"
            size="sm"
            defaultValue={['bold']}
            items={[
              { value: 'bold', label: rtl ? 'غامق' : 'Bold' },
              { value: 'italic', label: rtl ? 'مائل' : 'Italic' },
              {
                value: 'strike',
                label: rtl ? 'يتوسطه خط' : 'Strike',
                disabled: true,
              },
            ]}
          />
        </div>
      </Demo>
      <Demo title="Input OTP">
        <InputOTP
          id={'catalog7-otp' + suffix}
          label={rtl ? 'رمز التحقق' : 'Verification code'}
          defaultValue="1234"
        />
      </Demo>
      <Demo title="Native select">
        <div class="catalog-stack">
          <label class="catalog7-label" for={'catalog7-region' + suffix}>
            {rtl ? 'المنطقة' : 'Region'}
          </label>
          <NativeSelect
            id={'catalog7-region' + suffix}
            defaultValue="eu"
            options={[
              {
                value: 'us',
                label: rtl ? 'الولايات المتحدة' : 'United States',
              },
              { value: 'eu', label: rtl ? 'أوروبا' : 'Europe' },
              {
                label: rtl ? 'آسيا' : 'Asia',
                options: [
                  { value: 'jp', label: rtl ? 'اليابان' : 'Japan' },
                  { value: 'sg', label: rtl ? 'سنغافورة' : 'Singapore' },
                ],
              },
            ]}
          />
        </div>
      </Demo>
      <Demo title="Input group">
        <div class="catalog-stack">
          <label class="catalog7-label" for={'catalog7-site' + suffix}>
            {rtl ? 'الموقع' : 'Website'}
          </label>
          <InputGroup
            id={'catalog7-site' + suffix}
            start="https://"
            end=".com"
            placeholder="benos"
            aria-describedby={
              'catalog7-site' +
              suffix +
              '-start catalog7-site' +
              suffix +
              '-end'
            }
          />
          <label class="catalog7-label" for={'catalog7-key' + suffix}>
            {rtl ? 'مفتاح الواجهة' : 'API key'}
          </label>
          <InputGroup
            id={'catalog7-key' + suffix}
            value="bk_live_example"
            readOnly
            action={{
              label: rtl ? 'نسخ' : 'Copy',
              onClick: (input) =>
                void navigator.clipboard?.writeText(input.value),
            }}
          />
        </div>
      </Demo>
      <Demo title="Button group">
        <div class="catalog-stack">
          <ButtonGroup label={rtl ? 'التنقل بين الصفحات' : 'Pagination'}>
            <Button variant="outline">{rtl ? 'السابق' : 'Previous'}</Button>
            <Button variant="outline">1</Button>
            <Button variant="outline">2</Button>
            <Button variant="outline">{rtl ? 'التالي' : 'Next'}</Button>
          </ButtonGroup>
          <ButtonGroup
            label={rtl ? 'إجراءات' : 'Actions'}
            orientation="vertical"
          >
            <Button variant="secondary">{rtl ? 'أرشفة' : 'Archive'}</Button>
            <Button variant="secondary">{rtl ? 'نقل' : 'Move'}</Button>
          </ButtonGroup>
        </div>
      </Demo>
      <Demo title="Combobox">
        <Combobox
          id={'catalog7-city' + suffix}
          label={rtl ? 'المدينة' : 'City'}
          placeholder={rtl ? 'ابحث عن مدينة' : 'Search cities'}
          emptyMessage={rtl ? 'لا توجد نتائج.' : 'No results.'}
          toggleLabel={rtl ? 'عرض الخيارات' : 'Show options'}
          items={
            rtl
              ? [
                  { value: 'beirut', label: 'بيروت' },
                  { value: 'cairo', label: 'القاهرة' },
                  { value: 'dubai', label: 'دبي' },
                  { value: 'amman', label: 'عمّان' },
                ]
              : [
                  { value: 'beirut', label: 'Beirut' },
                  { value: 'bogota', label: 'Bogotá' },
                  { value: 'montreal', label: 'Montréal' },
                  { value: 'sao-paulo', label: 'São Paulo' },
                  { value: 'zurich', label: 'Zürich', disabled: true },
                ]
          }
        />
      </Demo>
    </CatalogSection>
  )
}
