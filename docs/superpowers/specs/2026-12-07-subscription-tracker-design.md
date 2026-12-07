# Subscription Tracker — Design

Date: 2026-12-07
Status: Draft, awaiting approval

## Intent

A small single-page app for tracking recurring subscriptions (streaming, gym,
domain renewals…) so the user can see what they pay and what renews soon.

It is a proof of concept for trying the Superpowers workflow end to end
(brainstorm → plan → TDD → review → finish). Quality of the build process —
well-tested, cleanly separated logic — matters more than feature breadth.

## Goals

1. Add, edit and delete a subscription: name, cost (INR), billing cycle
   ("every N weeks / months / years"), start date, optional category.
2. Show each active subscription's next renewal date.
3. Show total spend per month and per year, every cycle normalised to the
   same basis.
4. An "Upcoming in the next 7 days" section.
5. Pause, resume and cancel subscriptions without losing them; the user can
   see which and how many are paused or cancelled, and each subscription's
   status history.
6. Data persists across page refreshes.

## Non-goals

Auth, backend, payments, notifications/reminders, multiple currencies (INR
only), drag-and-drop, mobile app, payment history / actual-spend tracking,
importing or exporting data.

## Anti-goals (failure even if it "works")

- Business logic (dates, totals, status changes) living in React components.
- Tests that depend on the real clock or real `localStorage` state.
- Pulling in a UI, state-management or date library for a one-page app.
- Date bugs from timezones (e.g. a renewal shown a day early in IST).

## Constraints

- React 19 + TypeScript + Vite, as already scaffolded (the template demo in
  `src/App.tsx`, `App.css` and `src/assets/` is replaced).
- Vitest for tests (already in `package.json`; add a `test` script).
- `localStorage` persistence behind a repository interface, so it can be
  swapped for an API later.
- Plain CSS, no UI library.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Pure domain module + repository interface + one `useSubscriptions` React hook | Simplest wiring; domain logic is tiny pure functions, ideal for TDD. |
| B | Same split, state via `useReducer` + Context store | Tested reducer is nice for growth, but extra ceremony for one page. |
| C | Event log (added/paused/resumed/cancelled) as source of truth, everything derived | Matches "history" literally, but far more complexity than a per-subscription status timeline. |

The user picked **A**.

## Domain model

### Subscription statuses (user's definitions)

- **Active** — currently being paid for.
- **Paused** — the paid period has ended and the user is deliberately holding
  off renewing for now, intending to return (e.g. a gym membership paused
  for two months while travelling, resumed on return).
- **Cancelled** — the user decided never to renew (not worth it). Final.

Pausing or cancelling never deletes anything. **Delete** is separate and
really removes the record (for mistakes).

### Types

```ts
type ISODate = string;              // 'YYYY-MM-DD', a calendar date, no time/zone
type CycleUnit = 'week' | 'month' | 'year';
interface BillingCycle { unit: CycleUnit; every: number }   // integer >= 1

type Status = 'active' | 'paused' | 'cancelled';
type StatusEventType = 'started' | 'paused' | 'resumed' | 'cancelled';
interface StatusEvent { type: StatusEventType; date: ISODate }

interface Subscription {
  id: string;                 // crypto.randomUUID()
  name: string;
  costPaise: number;          // integer paise; ₹649.00 → 64900
  cycle: BillingCycle;
  category?: string;
  startDate: ISODate;         // original start, as entered
  periodStart: ISODate;       // anchor for renewal maths; = startDate until a resume
  status: Status;
  history: StatusEvent[];     // chronological; first entry is { 'started', startDate }
}
```

### Status transitions

| From | Action | To | Effect |
|---|---|---|---|
| active | pause | paused | append `{paused, today}` |
| paused | resume | active | `periodStart = today`; append `{resumed, today}` |
| active / paused | cancel | cancelled | append `{cancelled, today}` |
| cancelled | — | — | final; only delete is allowed |

Invalid transitions (e.g. resume an active one) throw in the domain; the UI
only offers valid actions.

*(Builder's call)* A subscription that hasn't started yet
(`periodStart > today`) **cannot be paused** — pause means "the paid
period ended", and nothing has been paid yet. The domain throws and the UI
hides Pause for it. Cancelling it is allowed.

Pause takes effect immediately on the day it's clicked. Resume restarts the
schedule from the resume day: a monthly gym resumed on 2 June next renews
on 2 July.

### Renewal dates

Renewal dates are `periodStart + k × cycle` for k = 1, 2, 3…, each computed
directly from `periodStart` (not chained), so a month-end day is kept
whenever the month has it: a monthly subscription anchored on 31 Jan
renews 28 Feb (29 in leap years), 31 Mar, 30 Apr, 31 May. Same clamping for
yearly on 29 Feb.

`nextRenewal(sub, today)`:
- only for active subscriptions (paused/cancelled have none → `null`);
- if `periodStart > today` (future start): `periodStart` (the first payment);
- otherwise the earliest `periodStart + k × cycle` (k ≥ 1) that is `>= today`.
  A renewal falling on today counts as today's renewal.

### Totals

Only **active** subscriptions count (including future-dated starts — they
are a commitment). Per subscription, the monthly equivalent is:

- week: `cost × 52 / 12 / every`
- month: `cost / every`
- year: `cost / 12 / every`

`monthlyTotal` = sum of monthly equivalents; `yearlyTotal` = sum of the
yearly equivalents (`monthly × 12`, i.e. weekly × 52). Compute in paise as
floating point and round only when formatting for display.

### Upcoming

`upcoming(subs, today, days = 7)`: active subscriptions whose next renewal
falls between `today` and `today + 7 days` inclusive, one entry per
subscription (its next renewal), sorted by date then name.

### Purity

All domain functions are pure and take `today: ISODate` as an argument.
Only the UI layer reads the clock (`todayISO()` from the local date, not
UTC). Status-change functions return a new subscription object.

## Persistence

```ts
interface SubscriptionRepository {
  list(): Promise<Subscription[]>;
  save(sub: Subscription): Promise<void>;     // insert or replace by id
  delete(id: string): Promise<void>;
}
```

Async so an HTTP implementation can drop in later. `LocalStorageRepository`
stores `{ version: 1, subscriptions: [...] }` under the key
`subscription-tracker:v1`, and takes a `Storage` object in its constructor
(tests pass an in-memory fake). If the stored value doesn't parse or has
the wrong shape, it copies the raw value to
`subscription-tracker:v1:corrupt` for recovery, logs a warning, and starts
empty.

## UI

One page, top to bottom:

```
Subscription Tracker
Monthly ₹3,489   ·   Yearly ₹41,868

Upcoming (next 7 days)
  Netflix        9 Dec   ₹649
  Domain         12 Dec  ₹899

[ + Add subscription ]   (form: name, cost ₹, every [1] [months ▾],
                          start date, category — inline, same form for edit)

Active (4)
  Name     Category   Cost            Next renewal   Actions
  Netflix  Streaming  ₹649 / month    9 Dec 2026     Edit Pause Cancel Delete
  Gym      Fitness    ₹4,500 / 3 mo   15 Jan 2027    Edit Pause Cancel Delete
  ▸ History: Started 1 Jan · Paused 1 Apr · Resumed 2 Jun

Paused (1)
  Swimming  ₹1,200 / month  paused 3 Dec 2026     Resume Edit Cancel Delete

Cancelled (2)
  Hotstar   ₹299 / month    cancelled 12 Nov 2026   Delete
```

- Active list sorted by next renewal; paused and cancelled lists by most
  recent status change. Section headings show counts.
- History per subscription in a collapsible `<details>`.
- Category: free text with a `<datalist>` of categories already used.
- Money shown with `Intl.NumberFormat('en-IN', { style: 'currency',
  currency: 'INR' })`; whole rupees shown without `.00`.
- Dates shown like `9 Dec 2026`.
- Validation on the form: name required (trimmed), cost > 0, `every` a
  whole number ≥ 1, start date required. Errors shown next to the field.
- Delete asks for confirmation (`window.confirm`).
- Paused subscriptions can be edited; cancelled ones can only be deleted.
- *(Builder's call)* Editing goes through a domain `editSubscription`
  function with its own tests. Editing the start date:
  - also updates the `started` history entry, so history stays truthful;
  - also moves `periodStart` if the subscription has never been resumed;
    after a resume, `periodStart` stays at the resume date;
  - must not be later than the subscription's first pause/cancel entry
    (if any), so history stays in date order — a validation error
    ("Start date can't be after it was paused on 3 Dec 2026").

## Code layout

```
src/
  domain/      types.ts, dates.ts, cycle.ts (renewals), totals.ts,
               upcoming.ts, status.ts, validation.ts — pure, no React
  storage/     SubscriptionRepository.ts, LocalStorageRepository.ts
  hooks/       useSubscriptions.ts — loads via repo, exposes actions
  components/  App, Totals, UpcomingList, SubscriptionForm,
               SubscriptionList, SubscriptionRow
  format.ts    currency/date display helpers
```

## Testing

- **Domain:** full unit coverage, test-first. Must include month-end and
  leap-year clamping, future starts, renewal-on-today, every-N cycles,
  resume re-anchoring, invalid transitions, weekly normalisation.
- **Repository:** round-trip, update, delete, corrupt-data recovery, using an
  in-memory `Storage` fake.
- **Components:** a few Testing Library tests (jsdom) for the main flows: add,
  edit, pause/resume, cancel, delete, and totals updating. Inject the
  repository and today's date so they're deterministic.
- Add dev deps: `jsdom`, `@testing-library/react`,
  `@testing-library/user-event`, `@testing-library/jest-dom`.

## Left to the builder

- Exact component split and CSS.
- Hook internals (optimistic update vs refetch after save).
- How the repository and `today` are injected (props, context or hook args),
  as long as tests can control both.
