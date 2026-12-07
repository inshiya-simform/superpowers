# Subscription Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-page React app that tracks recurring INR subscriptions — next renewals, normalised monthly/yearly totals, a 7-day upcoming list, pause/resume/cancel with history — persisted in localStorage.

**Architecture:** Pure, React-free domain functions in `src/domain/` (all take `today` as an argument); an async `SubscriptionRepository` interface with a `localStorage` implementation in `src/storage/`; one `useSubscriptions` hook joining them; small presentational components. The repository and `today` are injected into `App`, so every test is deterministic.

**Tech Stack:** React 19, TypeScript 6, Vite 8, Vitest 5, jsdom + Testing Library (component/hook tests), plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-07-subscription-tracker-design.md` — read it before any task.

## Global Constraints

- No runtime dependencies beyond `react` / `react-dom`. Dev deps added: `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.
- Nothing under `src/domain/` imports React, the DOM, `Date.now()` or `new Date()` without arguments. Only `todayISO()` reads the clock, and only `main.tsx` calls it.
- Dates are `ISODate` strings `'YYYY-MM-DD'`; calendar arithmetic uses UTC internally so the local timezone never shifts a date. ISO strings compare correctly with `<` / `>`; use that rather than adding a compare helper.
- Money is integer paise in storage (`costPaise`); totals are floating paise, rounded only in `formatINR`.
- `tsconfig` has `erasableSyntaxOnly` and `verbatimModuleSyntax`: no `enum`, no constructor parameter properties, use `import type` for types.
- localStorage key: `subscription-tracker:v1`; stored shape `{ version: 1, subscriptions: Subscription[] }`; corrupt backup key `subscription-tracker:v1:corrupt`.
- Plain CSS only, no UI library.
- Run tests with `npm test -- --run`; the full suite, `npm run lint` and `npm run build` must pass at the end of each task that touches them.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Weekly subscription started years ago** (e.g. 2015-01-04) — next renewal must still be the correct date ≥ today and computed quickly. → Task 2 test `far-past weekly start`.
2. **Clock near midnight in IST** — `todayISO` must return the *local* calendar date, not UTC's (23:30 local on 7 Dec is still `2026-12-07`). → Task 1 test `todayISO uses local date`.
3. **Cost typed the way people type it** — `"1,500"`, `" 649 "`, `"649.5"` accepted; `"649.999"`, `"abc"`, `"0"`, `"-5"` rejected with a message. → Task 5 tests `cost parsing`.
4. **Pause/resume more than once** — history keeps every entry in order, and `periodStart` is the *latest* resume date. → Task 4 test `repeated pause and resume`.
5. **Renewal exactly 7 days out, and two on the same day** — both included, sorted by date then name. → Task 3 test `upcoming boundaries`.

---

### Task 1: Test tooling, domain types and date arithmetic

**Files:**
- Modify: `package.json` (add `"test": "vitest"` script)
- Create: `src/domain/types.ts`, `src/domain/dates.ts`
- Test: `src/domain/dates.test.ts`

**Interfaces:**
- Produces (`types.ts`) — exactly the spec's types: `ISODate`, `CycleUnit`, `BillingCycle`, `Status`, `StatusEventType`, `StatusEvent`, `Subscription`, plus:
  ```ts
  interface SubscriptionDraft {
    name: string; costPaise: number; cycle: BillingCycle;
    category?: string; startDate: ISODate;
  }
  ```
- Produces (`dates.ts`):
  - `isValidISODate(s: string): boolean` — strict `YYYY-MM-DD` and a real calendar day
  - `addDays(date: ISODate, n: number): ISODate`
  - `addCycles(anchor: ISODate, cycle: BillingCycle, k: number): ISODate` — the k-th renewal from the anchor; weeks add `7·every·k` days; months add `every·k` months, years add `12·every·k` months, clamping the anchor's day to the target month's last day
  - `todayISO(now?: Date): ISODate` — local calendar date of `now` (default `new Date()`)

- [ ] **Step 1: Add the `test` script** to `package.json`: `"test": "vitest"`.

- [ ] **Step 2: Write the failing tests** in `src/domain/dates.test.ts`:

```ts
describe('isValidISODate', () => {
  it.each(['2026-12-07', '2028-02-29'])('accepts %s', (s) => expect(isValidISODate(s)).toBe(true))
  it.each(['2026-02-29', '2026-13-01', '2026-1-5', '', '07-12-2026'])('rejects %s', (s) =>
    expect(isValidISODate(s)).toBe(false))
})
it('addDays crosses month and year', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
})
describe('addCycles', () => {
  const m = { unit: 'month', every: 1 } as const
  it('keeps month-end day when the month has it', () => {
    expect(addCycles('2026-01-31', m, 1)).toBe('2026-02-28')
    expect(addCycles('2026-01-31', m, 2)).toBe('2026-03-31')
    expect(addCycles('2026-01-31', m, 3)).toBe('2026-04-30')
    expect(addCycles('2028-01-31', m, 1)).toBe('2028-02-29')
  })
  it('handles every-N months and weeks', () => {
    expect(addCycles('2026-01-15', { unit: 'month', every: 3 }, 2)).toBe('2026-07-15')
    expect(addCycles('2026-12-01', { unit: 'week', every: 2 }, 1)).toBe('2026-12-15')
  })
  it('clamps 29 Feb for yearly', () => {
    expect(addCycles('2028-02-29', { unit: 'year', every: 1 }, 1)).toBe('2029-02-28')
    expect(addCycles('2028-02-29', { unit: 'year', every: 1 }, 4)).toBe('2032-02-29')
  })
})
it('todayISO uses local date', () => {
  expect(todayISO(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07')
  expect(todayISO(new Date(2026, 11, 8, 0, 10))).toBe('2026-12-08')
})
```

- [ ] **Step 3: Run** `npm test -- --run src/domain/dates.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 4: Implement** `types.ts` and `dates.ts` per the Interfaces block.

- [ ] **Step 5: Run** `npm test -- --run src/domain/dates.test.ts` — Expected: PASS.

- [ ] **Step 6: Commit** — `feat: domain types and date arithmetic` (include `package.json`, `package-lock.json`: they carry the user's earlier `vitest` install).

---

### Task 2: Next renewal date

**Files:**
- Create: `src/domain/renewal.ts`, `src/domain/testing/fixtures.ts`
- Test: `src/domain/renewal.test.ts`

**Interfaces:**
- Consumes: `addCycles` (Task 1), types.
- Produces:
  - `nextRenewal(sub: Subscription, today: ISODate): ISODate | null`
  - `makeSub(overrides?: Partial<Subscription>): Subscription` (test fixture; default: id `'s1'`, name `'Netflix'`, `costPaise: 64900`, monthly every 1, `startDate`/`periodStart` `'2026-01-15'`, `status: 'active'`, `history: [{ type: 'started', date: '2026-01-15' }]`). Later tasks' tests reuse it.

- [ ] **Step 1: Write the failing tests:**

```ts
const today = '2026-12-07'
it('next monthly renewal on or after today', () =>
  expect(nextRenewal(makeSub(), today)).toBe('2026-12-15'))
it('renewal falling today is today', () =>
  expect(nextRenewal(makeSub({ periodStart: '2026-11-07' }), today)).toBe('2026-12-07'))
it('started today renews one cycle later', () =>
  expect(nextRenewal(makeSub({ periodStart: today }), today)).toBe('2027-01-07'))
it('future start returns the start date', () =>
  expect(nextRenewal(makeSub({ periodStart: '2027-02-01' }), today)).toBe('2027-02-01'))
it('uses periodStart, not startDate, after a resume', () =>
  // resumed 2 Jun; 2 Dec has passed, so next is 2 Jan
  expect(nextRenewal(makeSub({ startDate: '2026-01-01', periodStart: '2026-06-02' }), today)).toBe('2027-01-02'))
it('every 3 months', () =>
  expect(nextRenewal(makeSub({ periodStart: '2026-01-01', cycle: { unit: 'month', every: 3 } }), today)).toBe('2027-01-01'))
it.each(['paused', 'cancelled'] as const)('%s has no renewal', (status) =>
  expect(nextRenewal(makeSub({ status }), today)).toBeNull())
it('far-past weekly start', () =>
  // 2015-01-04 is a Sunday; 2026-12-13 is the next Sunday on/after 7 Dec 2026
  expect(nextRenewal(makeSub({ periodStart: '2015-01-04', cycle: { unit: 'week', every: 1 } }), today)).toBe('2026-12-13'))
```

- [ ] **Step 2: Run** `npm test -- --run src/domain/renewal.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `nextRenewal`: `null` unless active; return `periodStart` if it is after `today`; otherwise find the smallest k ≥ 1 with `addCycles(periodStart, cycle, k) >= today`. Jump close first (estimate k from the day gap divided by the cycle's approximate length, minus one) and then step forward, so far-past starts don't loop thousands of times.

- [ ] **Step 4: Run** the test file — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: next renewal calculation`.

---

### Task 3: Totals and upcoming list

**Files:**
- Create: `src/domain/totals.ts`, `src/domain/upcoming.ts`
- Test: `src/domain/totals.test.ts`, `src/domain/upcoming.test.ts`

**Interfaces:**
- Consumes: `nextRenewal`, `addDays`, `makeSub`.
- Produces:
  - `monthlyEquivalentPaise(sub: Subscription): number` — week `cost·52/12/every`, month `cost/every`, year `cost/12/every`, regardless of status
  - `monthlyTotalPaise(subs: Subscription[]): number` — active only
  - `yearlyTotalPaise(subs: Subscription[]): number` — `monthlyTotalPaise · 12`
  - `interface UpcomingItem { subscription: Subscription; date: ISODate }`
  - `upcoming(subs: Subscription[], today: ISODate, days = 7): UpcomingItem[]`

- [ ] **Step 1: Write the failing tests:**

```ts
// totals.test.ts
it('normalises each unit to monthly', () => {
  expect(monthlyEquivalentPaise(makeSub({ costPaise: 120000, cycle: { unit: 'week', every: 1 } }))).toBeCloseTo(520000)
  expect(monthlyEquivalentPaise(makeSub({ costPaise: 450000, cycle: { unit: 'month', every: 3 } }))).toBe(150000)
  expect(monthlyEquivalentPaise(makeSub({ costPaise: 120000, cycle: { unit: 'year', every: 1 } }))).toBe(10000)
  expect(monthlyEquivalentPaise(makeSub({ costPaise: 240000, cycle: { unit: 'year', every: 2 } }))).toBe(10000)
})
it('totals count active subscriptions only', () => {
  const subs = [makeSub({ costPaise: 64900 }), makeSub({ id: 's2', costPaise: 150000, status: 'paused' }),
                makeSub({ id: 's3', costPaise: 29900, status: 'cancelled' }), makeSub({ id: 's4', costPaise: 120000, cycle: { unit: 'year', every: 1 } })]
  expect(monthlyTotalPaise(subs)).toBe(74900)
  expect(yearlyTotalPaise(subs)).toBe(898800)
})
it('includes active future-dated subscriptions', () =>
  expect(monthlyTotalPaise([makeSub({ periodStart: '2027-03-01' })])).toBe(64900))
it('empty list totals zero', () => expect(monthlyTotalPaise([])).toBe(0))

// upcoming.test.ts
const today = '2026-12-07'
it('upcoming boundaries', () => {
  const subs = [
    makeSub({ id: 'a', name: 'Zee', periodStart: '2026-11-14' }),      // 14 Dec = today+7 → in
    makeSub({ id: 'b', name: 'Apple', periodStart: '2026-11-14' }),    // same day → sorted by name
    makeSub({ id: 'c', name: 'Today', periodStart: '2026-11-07' }),    // today → in, first
    makeSub({ id: 'd', name: 'Late', periodStart: '2026-11-15' }),     // 15 Dec → out
    makeSub({ id: 'e', name: 'Paused', periodStart: '2026-11-08', status: 'paused' }),
  ]
  expect(upcoming(subs, today).map((u) => [u.subscription.name, u.date])).toEqual([
    ['Today', '2026-12-07'], ['Apple', '2026-12-14'], ['Zee', '2026-12-14'],
  ])
})
it('one entry per weekly subscription', () =>
  expect(upcoming([makeSub({ periodStart: '2026-11-30', cycle: { unit: 'week', every: 1 } })], today)).toHaveLength(1))
```

- [ ] **Step 2: Run** `npm test -- --run src/domain/totals.test.ts src/domain/upcoming.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** both files per the Interfaces block. `upcoming` sorts by date, then `name.localeCompare`.

- [ ] **Step 4: Run** the two test files — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: spend totals and upcoming renewals`.

---

### Task 4: Creating subscriptions and status changes

**Files:**
- Create: `src/domain/status.ts`
- Test: `src/domain/status.test.ts`

**Interfaces:**
- Consumes: types, `makeSub`.
- Produces:
  - `class StatusTransitionError extends Error` (no parameter properties)
  - `createSubscription(draft: SubscriptionDraft, id: string): Subscription` — `periodStart = startDate`, `status: 'active'`, `history: [{ type: 'started', date: startDate }]`; `category` omitted when empty/whitespace
  - `pauseSubscription(sub, today): Subscription` — active only, and only when `periodStart <= today`
  - `resumeSubscription(sub, today): Subscription` — paused only; sets `periodStart = today`
  - `cancelSubscription(sub, today): Subscription` — active or paused
  - `editSubscription(sub: Subscription, draft: SubscriptionDraft): Subscription` — spec's edit rules (updates `started` entry; moves `periodStart` only if never resumed; throws `StatusTransitionError` if `draft.startDate` is after the first `paused`/`cancelled` entry; throws if cancelled)
  - `lastStatusChange(sub: Subscription): ISODate` — date of the last history entry
  - All return new objects; inputs are never mutated.

- [ ] **Step 1: Write the failing tests** (`today = '2026-12-07'`, `active = makeSub()`):
  - `createSubscription` from a draft with `category: '  '` → no `category` key, `periodStart === startDate`, history `[{ type: 'started', date: startDate }]`.
  - pause → `status 'paused'`, history ends with `{ type: 'paused', date: today }`, original object unchanged (`expect(active.status).toBe('active')`).
  - pause throws `StatusTransitionError` for a paused, a cancelled, and a not-yet-started (`periodStart: '2027-01-01'`) subscription.
  - resume → `status 'active'`, `periodStart === today`, `startDate` unchanged; resume throws on active and cancelled.
  - cancel from active and from paused → `status 'cancelled'`; cancel throws on cancelled.
  - **repeated pause and resume:** pause `'2026-03-01'` → resume `'2026-05-01'` → pause `'2026-08-01'` → resume `'2026-10-01'` gives history types `['started','paused','resumed','paused','resumed']` in date order and `periodStart '2026-10-01'`.
  - edit a never-resumed sub's start date to `'2026-02-01'` → `startDate`, `periodStart` and `history[0].date` all `'2026-02-01'`.
  - edit after a resume → `startDate` changes, `periodStart` keeps the resume date.
  - edit a sub paused on `'2026-03-01'` with start date `'2026-04-01'` → throws; with `'2026-02-20'` → succeeds and status stays `'paused'`.
  - edit a cancelled sub → throws.
  - `lastStatusChange` returns the latest history date.

- [ ] **Step 2: Run** `npm test -- --run src/domain/status.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `status.ts` per the Interfaces block.

- [ ] **Step 4: Run** the test file — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: subscription status transitions and editing`.

---

### Task 5: Form validation

**Files:**
- Create: `src/domain/validation.ts`
- Test: `src/domain/validation.test.ts`

**Interfaces:**
- Consumes: `isValidISODate`, types. The domain stays display-free, so the start-date message carries the raw ISO date; the form (Task 8) reformats it.
- Produces:
  ```ts
  interface SubscriptionFormValues {
    name: string; cost: string; every: string; unit: CycleUnit;
    startDate: string; category: string;
  }
  type FormErrors = Partial<Record<keyof SubscriptionFormValues, string>>
  type ValidationResult = { ok: true; draft: SubscriptionDraft } | { ok: false; errors: FormErrors }
  function validateForm(values: SubscriptionFormValues, existing?: Subscription): ValidationResult
  function parseCostToPaise(input: string): number | null
  ```
- Exact error messages: name `'Name is required'`; cost `'Enter a cost greater than 0, up to 2 decimals'`; every `'Enter a whole number of 1 or more'`; startDate `'Enter a valid start date'`, or when after the first pause/cancel of `existing`: `` `Start date can't be after it was ${type} on ${date}` `` (`type` = `paused`/`cancelled`, `date` ISO).

- [ ] **Step 1: Write the failing tests:**
  - **cost parsing:** `parseCostToPaise` → `'649'`→64900, `' 649 '`→64900, `'1,500'`→150000, `'649.5'`→64950, `'649.99'`→64999; `'649.999'`, `'abc'`, `'0'`, `'-5'`, `''` → `null`.
  - valid values (`name ' Netflix '`, cost `'649'`, every `'1'`, unit `'month'`, startDate `'2026-01-15'`, category `''`) → `ok: true`, draft `{ name: 'Netflix', costPaise: 64900, cycle: { unit: 'month', every: 1 }, startDate: '2026-01-15' }` with no `category` key.
  - all fields bad (`name '  '`, cost `'0'`, every `'1.5'`, startDate `'2026-02-30'`) → `ok: false` with the four exact messages.
  - `every '0'` and `every ''` rejected.
  - with `existing` paused on `'2026-03-01'`, startDate `'2026-04-01'` → `startDate` error `"Start date can't be after it was paused on 2026-03-01"`.

- [ ] **Step 2: Run** `npm test -- --run src/domain/validation.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `validation.ts`. Cost: trim, remove commas, match `/^\d+(\.\d{1,2})?$/`, convert to paise with `Math.round(Number(x) * 100)`, reject 0.

- [ ] **Step 4: Run** the test file — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: subscription form validation`.

---

### Task 6: Repository and localStorage implementation

**Files:**
- Create: `src/storage/SubscriptionRepository.ts`, `src/storage/LocalStorageRepository.ts`, `src/storage/MemoryStorage.ts`
- Test: `src/storage/LocalStorageRepository.test.ts`

**Interfaces:**
- Produces:
  - `interface SubscriptionRepository { list(): Promise<Subscription[]>; save(sub: Subscription): Promise<void>; delete(id: string): Promise<void> }`
  - `class LocalStorageRepository implements SubscriptionRepository { constructor(storage: Storage) }`
  - `export const STORAGE_KEY = 'subscription-tracker:v1'`
  - `class MemoryStorage implements Storage` — in-memory `Map`-backed fake (`length`, `key`, `getItem`, `setItem`, `removeItem`, `clear`); used by later tasks' tests.

- [ ] **Step 1: Write the failing tests** (fresh `MemoryStorage` per test):
  - empty storage → `list()` resolves `[]`.
  - `save` then `list` on a **new** repository over the same storage → deep-equals the saved subscription (round trip, including `history` and optional `category`).
  - `save` with an existing id replaces it (list length stays 1, name updated).
  - `delete` removes only that id; deleting an unknown id is a no-op.
  - stored JSON is `{ version: 1, subscriptions: [...] }` under `STORAGE_KEY`.
  - **corrupt data:** `storage.setItem(STORAGE_KEY, '{not json')` → `list()` resolves `[]`, `storage.getItem('subscription-tracker:v1:corrupt')` is `'{not json'`, `console.warn` called once (spy with `vi.spyOn(console, 'warn').mockImplementation(() => {})`). Same outcome for valid JSON of the wrong shape: `'{"version":2,"subscriptions":[]}'` and `'{"version":1,"subscriptions":[{"id":1}]}'`.
  - after recovering from corrupt data, a `save` writes a valid store.

- [ ] **Step 2: Run** `npm test -- --run src/storage` — Expected: FAIL.

- [ ] **Step 3: Implement.** Shape check per item: `id`, `name`, `startDate`, `periodStart` strings; `costPaise` number; `cycle.unit` in the unit set and `cycle.every` a positive integer; `status` in the status set; `history` an array. Any failure → treat the whole store as corrupt.

- [ ] **Step 4: Run** `npm test -- --run src/storage` — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: localStorage subscription repository`.

---

### Task 7: Display formatting and the `useSubscriptions` hook

**Files:**
- Modify: `package.json` (dev deps), `vite.config.ts` (test config), `tsconfig.app.json` (`types` add `"vitest/globals"`, `"@testing-library/jest-dom"`)
- Create: `src/test/setup.ts`, `src/format.ts`, `src/hooks/useSubscriptions.ts`
- Test: `src/format.test.ts`, `src/hooks/useSubscriptions.test.ts`

**Interfaces:**
- Consumes: repository (Task 6), status functions (Task 4), types.
- Produces:
  - `formatINR(paise: number): string` — `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`, no decimals when the rupee amount is whole after rounding to paise
  - `formatDate(date: ISODate): string` — `'9 Dec 2026'` (format in UTC from the ISO parts)
  - `formatCycle(cycle: BillingCycle): string` — `'month'`, `'3 months'`, `'week'`, `'2 weeks'`, `'year'`, `'2 years'`
  - ```ts
    function useSubscriptions(repo: SubscriptionRepository, today: ISODate,
                              newId?: () => string): {
      subscriptions: Subscription[]; loading: boolean;
      add(draft: SubscriptionDraft): Promise<void>;
      edit(id: string, draft: SubscriptionDraft): Promise<void>;
      pause(id: string): Promise<void>; resume(id: string): Promise<void>;
      cancel(id: string): Promise<void>; remove(id: string): Promise<void>;
    }
    ```
    `newId` defaults to `() => crypto.randomUUID()`. Each action applies the domain function, saves via the repo, then updates state.

- [ ] **Step 1: Install and configure.** `npm i -D jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom`. In `vite.config.ts` add `/// <reference types="vitest/config" />` and `test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts' }`. `setup.ts`: `import '@testing-library/jest-dom/vitest'`. Run `npm test -- --run` — Expected: all earlier tests still PASS.

- [ ] **Step 2: Write the failing tests:**
  - `formatINR`: `64900`→`'₹649'`, `12345600`→`'₹1,23,456'`, `64950`→`'₹649.50'`, `43333.33`→`'₹433.33'`, `0`→`'₹0'`.
  - `formatDate('2026-12-09')`→`'9 Dec 2026'`; `formatCycle` for the six cases above.
  - hook (via `renderHook` + `waitFor`, `MemoryStorage`-backed repo, `today '2026-12-07'`, `newId = () => 'id-1'`):
    - starts `loading: true`, then lists what the repo holds.
    - `add` → subscription with id `'id-1'` appears in state **and** in `repo.list()`.
    - `pause('id-1')` then `resume('id-1')` → state status `'active'`, `periodStart '2026-12-07'`, persisted.
    - `cancel`, `edit`, `remove` each reflected in state and repo.

- [ ] **Step 3: Run** `npm test -- --run src/format.test.ts src/hooks` — Expected: FAIL.

- [ ] **Step 4: Implement** `format.ts` and `useSubscriptions.ts`.

- [ ] **Step 5: Run** `npm test -- --run` — Expected: PASS (whole suite).

- [ ] **Step 6: Commit** — `feat: display formatting and useSubscriptions hook`.

---

### Task 8: Subscription form component

**Files:**
- Create: `src/components/SubscriptionForm.tsx`
- Test: `src/components/SubscriptionForm.test.tsx`

**Interfaces:**
- Consumes: `validateForm`, `SubscriptionFormValues`, `formatDate`.
- Produces: `SubscriptionForm({ initial, categories, onSubmit, onClose }: { initial?: Subscription; categories: string[]; onSubmit(draft: SubscriptionDraft): void; onClose(): void })`
- Accessible names (tests depend on them): labelled inputs **Name**, **Cost (₹)**, **Every**, **Unit** (select: `week`/`month`/`year`, default `month`), **Start date** (`type="date"`), **Category** (with `<datalist>` of `categories`); buttons **Save** and **Close form**. Each error renders next to its field and is linked with `aria-describedby`. The start-date-after-pause message shows the date via `formatDate`.

- [ ] **Step 1: Write the failing tests** (`userEvent`):
  - fill Name `Netflix`, Cost `649`, Start date `2026-01-15`, click Save → `onSubmit` called once with `{ name: 'Netflix', costPaise: 64900, cycle: { unit: 'month', every: 1 }, startDate: '2026-01-15' }`.
  - Save with everything empty → `onSubmit` not called; text `'Name is required'` and `'Enter a valid start date'` visible.
  - with `initial = makeSub({ category: 'Streaming' })` the fields are prefilled (cost shows `649`), and Save submits the edited values.
  - `categories={['Streaming','Fitness']}` → a datalist with those two options exists.
  - Close form → `onClose` called.

- [ ] **Step 2: Run** `npm test -- --run src/components/SubscriptionForm.test.tsx` — Expected: FAIL.

- [ ] **Step 3: Implement** the component (controlled inputs holding `SubscriptionFormValues`).

- [ ] **Step 4: Run** the test file — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: subscription form`.

---

### Task 9: Lists, totals, upcoming and the App page

**Files:**
- Create: `src/components/Totals.tsx`, `src/components/UpcomingList.tsx`, `src/components/SubscriptionList.tsx`, `src/components/App.tsx`, `src/components/App.test.tsx`
- Modify: `src/main.tsx`, `src/index.css`
- Delete: `src/App.tsx`, `src/App.css`, `src/assets/` (template demo)

**Interfaces:**
- Consumes: everything above.
- Produces: `App({ repository, today, newId }: { repository: SubscriptionRepository; today: ISODate; newId?: () => string })`. `main.tsx` renders `<App repository={new LocalStorageRepository(window.localStorage)} today={todayISO()} />`.
- Page content per the spec's UI sketch. Accessible names the tests depend on:
  - headings `Subscription Tracker`, `Upcoming (next 7 days)`, `Active (n)`, `Paused (n)`, `Cancelled (n)`; empty upcoming shows `Nothing renews in the next 7 days`.
  - totals text `Monthly ₹…` and `Yearly ₹…`.
  - button `Add subscription` opens the form; per-row buttons labelled with the name: `Edit Netflix`, `Pause Netflix`, `Resume Netflix`, `Cancel Netflix`, `Delete Netflix` (visible text can be just "Pause" etc.; set `aria-label`).
  - Pause hidden for not-yet-started subscriptions; cancelled rows show only Delete.
  - each row has a `<details>` with summary `History` listing entries like `Started 15 Jan 2026`, `Paused 7 Dec 2026`.
  - categories passed to the form = distinct non-empty categories of all subscriptions.
  - active rows sorted by next renewal; paused/cancelled by `lastStatusChange`, newest first.
  - Delete uses `window.confirm('Delete Netflix? This cannot be undone.')`.

- [ ] **Step 1: Write the failing tests** in `App.test.tsx` (`today '2026-12-07'`, fresh `MemoryStorage` repo, `newId` counter):
  - empty state: `Active (0)`, `Monthly ₹0`, `Nothing renews in the next 7 days`.
  - add Netflix ₹649 monthly from `2026-11-10` → listed under `Active (1)`, next renewal `10 Dec 2026`, appears in Upcoming, `Monthly ₹649`, `Yearly ₹7,788`.
  - pause Netflix → `Paused (1)`, `Active (0)`, `Monthly ₹0`, row shows `paused 7 Dec 2026`; resume → back in Active with next renewal `7 Jan 2027`; History lists `Started 10 Nov 2026`, `Paused 7 Dec 2026`, `Resumed 7 Dec 2026`.
  - cancel → `Cancelled (1)`, only `Delete Netflix` offered.
  - edit cost to `799` → `Monthly ₹799`.
  - delete with `confirm` mocked `true` → row gone; with `false` → row stays.
  - data persists: render App, add a subscription, unmount, render a new App over the same `MemoryStorage` → still listed.

- [ ] **Step 2: Run** `npm test -- --run src/components/App.test.tsx` — Expected: FAIL.

- [ ] **Step 3: Implement** the components, rewire `main.tsx`, delete the template files, replace `index.css` with minimal plain styles (readable table, section spacing, error text colour).

- [ ] **Step 4: Run** `npm test -- --run && npm run lint && npm run build` — Expected: all PASS, no lint errors.

- [ ] **Step 5: Manual check:** `npm run dev`, add / pause / resume / cancel / delete in the browser, refresh → data still there.

- [ ] **Step 6: Commit** — `feat: subscription tracker page`.
