# Subscription Tracker

A small React 19 + TypeScript app for tracking recurring subscriptions: add, edit, pause, resume and cancel them, see the next renewal date, what renews in the next 7 days, and monthly and yearly cost totals in INR.

## Scripts

- `npm run dev` - start the dev server
- `npm test -- --run` - run the test suite once
- `npm run build` - type-check and build for production
- `npm run lint` - run ESLint

## Data

Everything is stored in the browser's localStorage under the key `subscription-tracker:v1`. Unreadable data is backed up to `subscription-tracker:v1:corrupt` before the app starts empty.

## Docs

- [Design spec](docs/superpowers/specs/2026-12-07-subscription-tracker-design.md)
- [Implementation plan](docs/superpowers/plans/2026-12-07-subscription-tracker.md)

## Screenshot
<img width="1840" height="957" alt="image" src="https://github.com/user-attachments/assets/59e8303d-0e1b-4abb-8fb7-7e113cd049a6" />

