# Marketing block

`MarketingBlock` is a landing page: a hero with calls to action, a feature
grid, pricing cards, an FAQ accordion, and a footer.

```sh
npx benos add marketing-block
```

**API:** `hero` (`{ eyebrow?, title, lead, primary?, secondary? }`, where the
actions are `{ label, href }` links), `features` (`{ title, description,
icon? }`) with optional `featuresLead`, `plans` (`{ name, price, period?,
description, features, cta, highlighted?, badge? }`) with optional
`pricingLead`, and `faq` (`{ question, answer }`) are required. A plan's
`cta` with an `href` is a link; without one it is a button that calls
`onChoosePlan(plan)`. `footer` (`{ brand?, links, note? }`) is optional.
`copy` holds the section headings; `dir`, `id`, `class`, callback `ref` (the
root `article`).

```tsx
import { MarketingBlock } from '@/components/ui/marketing-block'

export function Landing() {
  return (
    <MarketingBlock
      hero={{
        title: 'Plan your week in minutes',
        lead: 'A calm planner for small teams.',
        primary: { label: 'Start free', href: '/signup' },
      }}
      features={[
        { title: 'Shared boards', description: 'Everyone sees the same plan.' },
      ]}
      plans={[
        {
          name: 'Team',
          price: '$24',
          period: 'per month',
          description: 'For growing teams.',
          features: ['Unlimited boards'],
          cta: { label: 'Choose Team', href: '/signup?plan=team' },
          highlighted: true,
          badge: 'Most popular',
        },
      ]}
      faq={[{ question: 'Can I cancel?', answer: 'Yes, at any time.' }]}
      footer={{ links: [{ label: 'Privacy', href: '/privacy' }] }}
    />
  )
}
```

**Accessibility:** the block is an `article` named by the hero's `h2`; each
section is a named region with an `h3`, and features and plan names are
`h4`. Feature and plan lists are real lists; each plan's feature list is
named by the plan. Check marks and icons are hidden from assistive
technology. Calls to action are links styled as buttons, so they open in new
tabs and announce as links. The FAQ is the registry accordion (buttons with
`aria-expanded`); pass `dir="rtl"` for RTL. The footer links are a `nav`
named "Footer". The hero title scales with the container and the grids
reflow; the layout mirrors in RTL.

Builds on `accordion`, `badge`, `button`, `card` and `separator`.
