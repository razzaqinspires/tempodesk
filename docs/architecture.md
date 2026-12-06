# TempoDesk Architecture — 0.4.0

## System boundary

The web client is an interface only. Business rules, tenant identity, invoice totals, payment validation, and receivables calculations are enforced by the API and PostgreSQL.

```mermaid
flowchart LR
  U[Business owner / staff] --> W[React web app]
  W -->|Bearer token + JSON| A[Express API]
  A -->|JWT verification| I[Authentication middleware]
  I --> R[Domain routes]
  R -->|Parameterized SQL| P[(PostgreSQL)]
  P --> O[Organization-scoped records]
```

## Organization isolation

1. Registration creates one organization and its owner account in a single database transaction.
2. Login issues a signed token containing the user ID and organization ID.
3. Protected routes derive `organization_id` from the verified token only.
4. Queries filter by that organization ID; request bodies do not accept it.
5. Composite foreign keys connect related records within the same organization.

Composite foreign keys are defense in depth; they do not replace organization filters in application queries.

## Data model

- `organizations`: tenant root.
- `users`: members and roles.
- `customers`: debtor/customer master data.
- `invoices`: issued credit invoices and server-calculated total.
- `invoice_items`: descriptions, quantity, unit price, and line total.
- `payments`: one row per full or partial payment.
- `collection_notes`: collection activity, outcome, and next follow-up date.

Payments are append-only in the current API. A payment transaction locks its invoice row before checking remaining balance to prevent concurrent overpayment through this API.

## Monetary rules

- Use integer Rupiah values in API requests and PostgreSQL `BIGINT` columns.
- Quantity supports up to two decimal places; unit price is an integer Rupiah value.
- The API calculates line totals and invoice totals.
- Values are checked against JavaScript's safe-integer range before use.

## Known constraints

- JWT access tokens are stateless and cannot yet be revoked individually.
- The first invoice form enters one line item; the API accepts multiple lines.
- WhatsApp click-to-chat opens a prefilled message only; no automated WhatsApp API messaging is included.
- The collections workspace surfaces outstanding balances and follow-up priorities. Invoice detail workflows record payments and collection notes using organization-scoped API routes.
- Demo payment and collection actions are client-side simulations only and never call the API.
- No PDF invoice, tax calculation, inventory, accounting ledger, recurring invoice, or multi-currency support.
- PostgreSQL integration testing is required before production use.
