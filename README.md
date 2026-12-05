# TempoDesk

**Receivables and collection workspace for small distributors and wholesalers.**

TempoDesk is an early MVP foundation for tracking customers, credit invoices, partial payments, outstanding balances, and collection follow-ups. It is designed around Indonesian Rupiah (integer IDR values) and an organization-scoped data model.

> Product status: `0.1.0` — engineering foundation. This is not yet a market-validated product. Pricing and feature priorities remain hypotheses until customer interviews and pilot usage confirm them.

## Included in this version

- Organization registration and email/password sign-in.
- Organization-scoped customer records.
- Credit invoices with one or more line items.
- Partial payments with overpayment protection.
- Dashboard summary and receivables aging buckets.
- Collection notes and next-follow-up dates.
- WhatsApp click-to-chat links in the web interface (no paid WhatsApp API dependency).
- PostgreSQL migration, Docker Compose database, API tests, and responsive web UI.

## Architecture

- `apps/api`: Node.js 22, TypeScript, Express, PostgreSQL (`pg`), Zod validation.
- `apps/web`: React, TypeScript, Vite.
- `apps/api/migrations`: versioned SQL schema.

The API derives the organization scope from the signed-in user's token. Every customer, invoice, payment, and collection query is constrained by that organization ID. Client-supplied organization IDs are not accepted for data operations.

## Requirements

- Node.js 22 or later
- npm 10 or later
- Docker Desktop / Docker Engine, or a PostgreSQL 15+ database

## Run locally

1. Copy `.env.example` to `.env` and replace `JWT_SECRET` with a unique random secret of at least 32 characters.
2. Start PostgreSQL: `docker compose up -d db`
3. Install dependencies and migrate: `npm install && npm run db:migrate`
4. Start API and web app: `npm run dev`
5. Open `http://localhost:5173`. API health: `http://localhost:4000/health`.

For separate terminals, use `npm run dev:api` and `npm run dev:web`.

## Money and dates

- Monetary values are stored as whole Rupiah integers (`BIGINT`).
- Invoice totals are calculated by the API from item quantity and unit price.
- Due dates and payment dates use PostgreSQL `DATE` values.

## Security notes

This is an initial development baseline, not a production security certification. Before onboarding real financial data, add HTTPS-only deployment, managed secret storage, rate limiting, email verification, password reset, session revocation, audit logging, backups and restore drills, observability, security review, and data retention/export controls. Never commit `.env` or credentials.

## Tests

Run `npm test`. Current automated tests cover core money calculations and receivables aging boundaries. PostgreSQL integration tests should be added before production use.

## License

Proprietary. See `LICENSE`.
