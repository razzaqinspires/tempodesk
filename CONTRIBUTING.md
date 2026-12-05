# Contributing

TempoDesk is currently proprietary software. Do not redistribute or publish source code without written permission from the copyright holder.

For authorized contributors:

1. Use Node.js 22+ and PostgreSQL 15+ (PostgreSQL 16 is used in local Docker and CI).
2. Keep database writes parameterized and organization-scoped.
3. Do not trust client-provided organization IDs, invoice totals, or payment balances.
4. Add tests for changes to money calculations, payment rules, and tenant isolation.
5. Do not add credentials, production data, or customer-identifying data to the repository.
6. Document schema changes in a new numbered migration; do not silently rewrite a migration already applied to shared environments.
