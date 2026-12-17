import { createUniqueId } from '@benosjs/core'
import { mergeProps, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import { Accordion } from './accordion.js'
import { Badge } from './badge.js'
import { Button } from './button.js'
import { Card } from './card.js'
import { Separator } from './separator.js'

export interface MarketingLink {
  label: string
  href: string
}

export interface MarketingHero {
  eyebrow?: string
  title: string
  lead: string
  primary?: MarketingLink
  secondary?: MarketingLink
}

export interface MarketingFeature {
  title: string
  description: string
  /** Decorative icon. */
  icon?: Child
}

export interface MarketingPlan {
  name: string
  /** Formatted price, such as "$12". */
  price: string
  /** Shown after the price, such as "per month". */
  period?: string
  description: string
  features: readonly string[]
  /** Call to action. With `href` it is a link; without, it calls `onChoosePlan`. */
  cta: { label: string; href?: string }
  highlighted?: boolean
  /** Badge text for a highlighted plan, such as "Most popular". */
  badge?: string
}

export interface MarketingQuestion {
  question: string
  answer: Child
}

export interface MarketingFooter {
  brand?: Child
  links: readonly MarketingLink[]
  note?: string
}

export interface MarketingBlockCopy {
  featuresTitle: string
  pricingTitle: string
  faqTitle: string
  footerLinks: string
}

export const marketingBlockCopy: MarketingBlockCopy = {
  featuresTitle: 'Features',
  pricingTitle: 'Pricing',
  faqTitle: 'Questions and answers',
  footerLinks: 'Footer',
}

export interface MarketingBlockOwnProps {
  id?: string
  class?: string
  hero: MarketingHero
  features: readonly MarketingFeature[]
  featuresLead?: string
  plans: readonly MarketingPlan[]
  pricingLead?: string
  faq: readonly MarketingQuestion[]
  footer?: MarketingFooter
  onChoosePlan?: (plan: MarketingPlan) => void
  copy?: Partial<MarketingBlockCopy>
  dir?: 'ltr' | 'rtl'
  ref?: (element: HTMLElement) => void
}

export type MarketingBlockProps = Omit<
  JSX.IntrinsicElements['article'],
  keyof MarketingBlockOwnProps | 'children'
> &
  MarketingBlockOwnProps

function LinkButton(props: {
  link: MarketingLink
  variant: 'primary' | 'outline'
  size?: 'md' | 'lg'
}): JSX.Element {
  return (
    <a
      class={
        'benos-button benos-button--' +
        props.variant +
        ' benos-button--' +
        (props.size ?? 'md') +
        ' benos-marketing-block__cta'
      }
      href={props.link.href}
      dir="auto"
    >
      {props.link.label}
    </a>
  )
}

/** A landing page: hero, feature grid, pricing cards, FAQ accordion, and footer. */
export function MarketingBlock(props: MarketingBlockProps): JSX.Element {
  const merged = mergeProps({}, props)
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'hero',
    'features',
    'featuresLead',
    'plans',
    'pricingLead',
    'faq',
    'footer',
    'onChoosePlan',
    'copy',
    'dir',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const text = (key: keyof MarketingBlockCopy): string =>
    local.copy?.[key] ?? marketingBlockCopy[key]
  const ref = (element: HTMLElement) => local.ref?.(element)

  return (
    <article
      {...native}
      id={id}
      dir={local.dir}
      class={['benos-marketing-block', local.class].filter(Boolean).join(' ')}
      aria-labelledby={id + '-title'}
      ref={ref}
    >
      <header class="benos-marketing-block__hero">
        <Show when={local.hero.eyebrow}>
          {(eyebrow) => (
            <p class="benos-marketing-block__eyebrow" dir="auto">
              {eyebrow()}
            </p>
          )}
        </Show>
        <h2 class="benos-marketing-block__title" id={id + '-title'} dir="auto">
          {local.hero.title}
        </h2>
        <p class="benos-marketing-block__lead" dir="auto">
          {local.hero.lead}
        </p>
        <div class="benos-marketing-block__hero-actions">
          <Show when={local.hero.primary}>
            {(link) => <LinkButton link={link()} variant="primary" size="lg" />}
          </Show>
          <Show when={local.hero.secondary}>
            {(link) => <LinkButton link={link()} variant="outline" size="lg" />}
          </Show>
        </div>
      </header>

      <section class="benos-marketing-block__section" aria-labelledby={id + '-features'}>
        <h3 class="benos-marketing-block__section-title" id={id + '-features'} dir="auto">
          {text('featuresTitle')}
        </h3>
        <Show when={local.featuresLead}>
          {(lead) => (
            <p class="benos-marketing-block__section-lead" dir="auto">
              {lead()}
            </p>
          )}
        </Show>
        <ul class="benos-marketing-block__features">
          {local.features.map((feature) => (
            <li class="benos-marketing-block__feature">
              {feature.icon !== undefined && (
                <span class="benos-marketing-block__feature-icon" aria-hidden="true">
                  {feature.icon}
                </span>
              )}
              <h4 class="benos-marketing-block__feature-title" dir="auto">
                {feature.title}
              </h4>
              <p class="benos-marketing-block__feature-text" dir="auto">
                {feature.description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section class="benos-marketing-block__section" aria-labelledby={id + '-pricing'}>
        <h3 class="benos-marketing-block__section-title" id={id + '-pricing'} dir="auto">
          {text('pricingTitle')}
        </h3>
        <Show when={local.pricingLead}>
          {(lead) => (
            <p class="benos-marketing-block__section-lead" dir="auto">
              {lead()}
            </p>
          )}
        </Show>
        <ul class="benos-marketing-block__plans">
          {local.plans.map((plan, index) => {
            const nameId = id + '-plan-' + index
            return (
              <li class="benos-marketing-block__plan-item">
                <Card
                  class={
                    'benos-marketing-block__plan' +
                    (plan.highlighted ? ' benos-marketing-block__plan--highlighted' : '')
                  }
                  variant={plan.highlighted ? 'raised' : 'default'}
                >
                  <div class="benos-marketing-block__plan-head">
                    <h4 class="benos-marketing-block__plan-name" id={nameId} dir="auto">
                      {plan.name}
                    </h4>
                    {plan.badge !== undefined && <Badge tone="brand">{plan.badge}</Badge>}
                  </div>
                  <p class="benos-marketing-block__price" dir="auto">
                    <span class="benos-marketing-block__price-value">{plan.price}</span>
                    {plan.period !== undefined && (
                      <span class="benos-marketing-block__price-period"> {plan.period}</span>
                    )}
                  </p>
                  <p class="benos-marketing-block__plan-text" dir="auto">
                    {plan.description}
                  </p>
                  <ul class="benos-marketing-block__plan-features" aria-labelledby={nameId}>
                    {plan.features.map((feature) => (
                      <li dir="auto">
                        <span class="benos-marketing-block__check" aria-hidden="true">
                          ✓
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  {plan.cta.href !== undefined ? (
                    <LinkButton
                      link={{ label: plan.cta.label, href: plan.cta.href }}
                      variant={plan.highlighted ? 'primary' : 'outline'}
                    />
                  ) : (
                    <Button
                      class="benos-marketing-block__cta"
                      variant={plan.highlighted ? 'primary' : 'outline'}
                      onClick={() => local.onChoosePlan?.(plan)}
                    >
                      {plan.cta.label}
                    </Button>
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      </section>

      <section class="benos-marketing-block__section" aria-labelledby={id + '-faq'}>
        <h3 class="benos-marketing-block__section-title" id={id + '-faq'} dir="auto">
          {text('faqTitle')}
        </h3>
        <Accordion
          id={id + '-faq-list'}
          class="benos-marketing-block__faq"
          {...(local.dir === undefined ? {} : { dir: local.dir })}
          items={local.faq.map((entry, index) => ({
            value: 'question-' + index,
            title: entry.question,
            content: entry.answer,
          }))}
        />
      </section>

      <Show when={local.footer}>
        {(footer) => (
          <footer class="benos-marketing-block__footer">
            <Separator decorative />
            <div class="benos-marketing-block__footer-row">
              {footer().brand !== undefined && (
                <div class="benos-marketing-block__footer-brand">{footer().brand}</div>
              )}
              <nav aria-label={text('footerLinks')}>
                <ul class="benos-marketing-block__footer-links">
                  {footer().links.map((link) => (
                    <li>
                      <a href={link.href} dir="auto">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
            {footer().note !== undefined && (
              <p class="benos-marketing-block__footer-note" dir="auto">
                {footer().note}
              </p>
            )}
          </footer>
        )}
      </Show>
    </article>
  )
}
