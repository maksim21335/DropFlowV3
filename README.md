# DROP FLOW 3.0

DROP FLOW 3.0 — Premium Dark workspace for managing a clothing dropshipping business.

## Frontend preview

- Dashboard with revenue, estimated profit, order activity and status breakdown.
- Product catalogue with SKU, purchase and sale prices, search and filters.
- Orders with status tracking and order-level fees/delivery costs.
- Supplier directory, expenses, finance and analytics.
- Avito integration workspace (connection is not active yet).
- Responsive Premium Dark interface.

The GitHub Pages build is a static preview. Browser data is local to the current browser and is not shared across devices.

## Backend foundation

A separate Node.js API and PostgreSQL data layer live in `api/`.

- Express + TypeScript + Prisma + PostgreSQL.
- Registration creates a user and an isolated owner workspace.
- Password hashing, JWT authentication, membership checks and workspace-scoped queries.
- Products, orders, suppliers and expenses API.
- Order-item purchase and sale prices are snapshotted at order creation to preserve historical margin.
- Docker Compose for local PostgreSQL and API development.

See [api/README.md](api/README.md) for setup instructions.

## Important deployment distinction

GitHub Pages hosts only the static frontend. It cannot run Node.js, PostgreSQL, scheduled jobs or Avito OAuth callbacks. The API and database must be deployed separately on a server/container platform. Do not put Avito client secrets, database credentials, JWT secrets or access tokens in frontend code or GitHub Pages.

Avito integration will be implemented only after confirming the account's approved API scopes and order-management access. OAuth secrets and tokens must stay server-side and be encrypted at rest.
