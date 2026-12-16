# DROP FLOW 3.0 API foundation

Node.js + Express + TypeScript + Prisma + PostgreSQL.

## Local setup

1. Install Node.js 20+ and Docker.
2. Copy `.env.example` to `.env` and set a random `JWT_SECRET` (32+ characters).
3. From repository root, start PostgreSQL: `docker compose up -d db`.
4. In `api/`, run `npm install`, `npm run db:generate`, `npm run db:migrate`, then `npm run dev`.
5. API health check: `GET http://localhost:4000/api/health`.

## Routes

- `POST /api/auth/register` — create user and owner workspace.
- `POST /api/auth/login` — issue a short-lived JWT.
- `GET /api/me` — current user and workspace.
- `GET/POST /api/products`, `PATCH/DELETE /api/products/:id`.
- `GET/POST /api/orders`, `GET/PATCH/DELETE /api/orders/:id`, `PATCH /api/orders/:id/status`.
- `GET /api/integrations/status`, `POST /api/integrations/avito/test`, `POST /api/integrations/telegram/test`.

Protected requests use `Authorization: Bearer <token>`. Workspace membership is rechecked on every authenticated request; all product/order queries are scoped by the workspace ID from the verified token, never a client-supplied workspace ID.

Order item purchase costs and sale prices are stored as immutable-at-creation snapshots. Cancelled and returned orders can be excluded from recognized revenue in reporting.

## Security notes

- Never commit `.env`, JWT secrets, database credentials, or Avito tokens.
- Passwords are hashed with bcrypt; auth endpoints are rate limited.
- Helmet, explicit CORS allowlist, JSON body size limit and Zod validation are enabled.
- Production must use HTTPS, managed secrets, database backups, monitoring and a proper deployment platform.
- This is a backend foundation, not a production security audit. Add email verification, password reset, refresh-token rotation, audit logs, CSRF strategy if cookie auth is introduced, and automated tests before public launch.

## Avito

OAuth/API implementation is intentionally not enabled yet. First confirm the account's approved API scopes and order-management access. Client secrets and access/refresh tokens must remain server-side and be encrypted at rest before storing. GitHub Pages cannot host this API or run background sync workers.

## Optional integrations

Set integration credentials only as server environment variables (never in browser code or committed files):

- Avito: `AVITO_CLIENT_ID`, `AVITO_CLIENT_SECRET`. The test endpoint requests a client-credentials token and checks the current account profile. This does not imply access to Delivery orders, listings write operations, or Messenger; those require the corresponding approved API scopes and account permissions.
- Telegram: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. The test endpoint sends a single test notification to the configured chat. Create the bot and start a chat with it before testing.

All integration test routes require a valid DROP FLOW API bearer token. No credential is returned to the frontend or written to application logs. Configure HTTPS and production secrets before enabling a public deployment.
