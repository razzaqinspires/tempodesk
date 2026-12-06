# API Contract — 0.4.0

Base URL: `http://localhost:4000`. Protected endpoints require `Authorization: Bearer <access-token>`.

## Authentication
- `POST /api/auth/register` — `{ organizationName, fullName, email, password }`; creates organization + owner.
- `POST /api/auth/login` — `{ email, password }`.
- `GET /api/auth/me` — current user and organization.

## Customers
- `GET /api/customers?search=...` — list organization customers with outstanding amount.
- `POST /api/customers` — `{ name, phone?, email?, address?, notes? }`.
- `PATCH /api/customers/:id` — partial customer update.

## Invoices and payments
- `GET /api/invoices` — list invoices with paid and outstanding amounts.
- `POST /api/invoices` — `{ customerId, invoiceNumber?, issueDate?, dueDate, notes?, items: [{ description, quantity, unitPrice }] }`.
- `GET /api/invoices/:id` — invoice, items, payments, and collection notes.
- `POST /api/invoices/:id/payments` — records a payment against the remaining balance; accepts integer Rupiah amount, payment date, method, reference, and notes. Overpayment is rejected within a row-locked transaction.
- `POST /api/invoices/:id/payments` — `{ amount, paymentDate?, method?, reference?, notes? }`.
- `POST /api/invoices/:id/collection-notes` — `{ note, outcome?, nextFollowUpDate? }`; stores collection activity and optional next follow-up date.

Payment methods: `cash`, `bank_transfer`, `qr_payment`, `other`.
Collection outcomes: `no_answer`, `promised_to_pay`, `paid_part`, `disputed`, `other`.

## Dashboard and collections
- `GET /api/dashboard/summary` — receivables totals, due amounts, counts, and aging buckets.
- `GET /api/dashboard/recent-invoices` — urgent outstanding invoices.
- `GET /api/collections` — organization-scoped outstanding invoices with customer contact, overdue-day count, latest collection note/outcome, and next follow-up date. Results are ordered to surface due follow-ups and overdue items first.
- `GET /health` — process health indicator.

## Error format

```json
{ "error": "Human-readable Indonesian error message", "code": "MACHINE_READABLE_ERROR_CODE" }
```
