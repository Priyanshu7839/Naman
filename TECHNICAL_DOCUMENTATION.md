# Naman WhatsApp Helpdesk — Technical Documentation

**Purpose:** Describe the implemented WhatsApp helpdesk, its admin dashboard, data model, APIs, runtime configuration, and deployment workflow.

**Last updated:** 2026-12-07

## 1. Project overview

This repository contains a Meta WhatsApp Cloud API webhook and a React admin console for managing the helpdesk. The backend receives and verifies WhatsApp callbacks, queues inbound messages, runs a menu-driven question flow, checks senders against an allowlist, and creates tickets from typed queries. Administrators use the web console to manage contacts, services, tickets, bot messages, and admin accounts.

The frontend is a static Vite build. The backend is an Express web service with a BullMQ worker started in the same Node process. PostgreSQL is the durable data store; Redis (including Upstash Redis) carries background jobs.

## 2. Architecture

```text
WhatsApp Cloud API (Meta)
        │ GET verification / signed POST callbacks
        ▼
Express API (Render Web Service) ──────── Admin dashboard (Hostinger static site)
        │                                          │ credentialed /api/admin requests
        │ BullMQ                                   │
        ▼                                          ▼
Redis / Upstash                              Admin API + HttpOnly session cookie
        │                                          │
        ▼                                          ▼
Worker: bot flow and outbound WhatsApp       PostgreSQL / Neon
```

The web service listens on `process.env.PORT` (default `3000`) and binds to `0.0.0.0`, so Render can detect its HTTP port. `GET /health` returns `ok`. `index.js` imports `worker.js`, so the BullMQ consumer runs alongside the HTTP server; a separate Render background worker is not required for the documented setup.

### Main source files

| Path | Responsibility |
| --- | --- |
| `index.js` | Express app, webhook/admin route mounting, CORS, health endpoint, HTTP listener and worker startup |
| `Controllers/` | Request parsing, validation, and HTTP responses |
| `Routes/` | HTTP route definitions |
| `Services/bot.service.js` | WhatsApp menu state machine, query flow, and ticket creation |
| `Services/whatsapp.service.js` | Meta Graph API outbound text, image, list, and button messages |
| `Services/ticket.service.js` | Ticket listing, open count, creation, and transactional status updates |
| `queue.js`, `worker.js`, `redis.js` | BullMQ queue, worker processor, and Redis connection |
| `schema.sql` | PostgreSQL tables, indexes, and baseline settings/mock seed rows |
| `sql/` | Additional SQL migrations and mock service seed data |
| `frontend/src/App.jsx` | Admin UI and page-level behavior |
| `frontend/src/apicalls.jsx` | Centralized authenticated frontend API requests |
| `frontend/src/data.js` | Frontend seed/demo data and CSV/XLSX contact-file parsing |
| `frontend/README.md` | Local run and Hostinger/Render deployment procedure |

## 3. WhatsApp webhook and bot flow

### Webhook security and processing

- `GET /webhook` implements Meta's one-time subscription handshake using `VERIFY_TOKEN`.
- `POST /webhook` validates `X-Hub-Signature-256` against the raw request body using `APP_SECRET` and a timing-safe comparison.
- Invalid signatures receive HTTP 401. Valid inbound messages are queued to BullMQ with the WhatsApp message ID as the job ID to avoid duplicate processing on callback retries.
- The HTTP callback returns promptly after queueing. The worker retries failed jobs three times with exponential backoff.
- Callback status notifications with no `messages` array are accepted and ignored by the bot-message handler.

### Member conversation

1. The sender's phone is looked up in `users`. Unknown or inactive/unauthorized senders do not receive a bot response.
2. The bot creates or resumes an active `sessions` row for the member. If `users.language` is empty, the first response offers English and Hindi buttons. The choice is stored on the allowlisted user; members can switch from menu/query prompts later.
3. Root and child choices are loaded from `qa_node`, filtered by the member's `role`, and presented as WhatsApp buttons/lists in the saved language when Hindi text is available.
4. Long menus are paginated to fit WhatsApp interactive-message limits. `Back`, `View more`, `End chat`, and `Cancel` actions are supported.
5. When a leaf is selected, the bot asks the member to type a query. The `Other`/submit-request option also leads to a typed query.
6. A ticket is inserted into `tickets` and associated with the WhatsApp message ID for idempotency. A confirmation message is sent; the session is closed after successful confirmation.

The first interaction can include `bot_settings.welcome_image_url` on the language selector. If image delivery fails, the bot logs the failure and attempts the selector without the image. `bot_settings.value_hi` stores Hindi settings text; `qa_node.title_hi`, `description_hi`, and `prompt_hi` store translated service labels and prompts. Blank Hindi values fall back to English. Message strings support placeholders such as `{name}`, `{topic}`, `{ticket}`, and `{category}` where applicable.

## 4. Admin dashboard

### Authentication and browser session

- Admin identities are stored in `admin_users`; passwords are stored as scrypt hashes.
- `POST /api/admin/auth/login` sets a signed, eight-hour `naman_admin_session` HttpOnly cookie. The token is HMAC-SHA256 signed and checked against an active database admin on protected requests.
- `GET /api/admin/auth/me` validates the cookie when the app starts or refreshes. If the session is missing or expired, the UI shows a sign-in notice and returns to the login view.
- Protected API requests receiving 401 also signal the UI to clear its authenticated state and request sign-in again.
- `POST /api/admin/auth/logout` clears the cookie and emits `Clear-Site-Data` for cookies, cache, and browser storage; the frontend also clears web storage and Cache Storage.
- Cookie settings are controlled by `ADMIN_COOKIE_SAME_SITE`. The deployment guide recommends related custom domains (for example, `naman.noyela.com` and `api.noyela.com`) to keep requests same-site while remaining cross-origin. The API must allow the exact frontend origin and credentialed requests.

### Dashboard areas

- **Overview:** summary cards and shortcuts to Contacts, Services, and Tickets.
- **Contacts:** paginated allowlist with search; add/edit one number; import CSV or XLSX (first sheet, up to 5 MB) with preview. The table shows the saved language preference. Backend validation accepts 8-15 phone digits, expects country code, and bulk import accepts up to 5,000 records per request. Existing numbers are updated/upserted by phone.
- **Services:** paginated/searchable question-tree roots from `qa_node`; create and edit English/Hindi service labels, descriptions, prompts, and leaf sub-questions. Draft, approved, and retired states are supported. Retiring preserves IDs referenced by tickets.
- **Conversations:** the dashboard implementation remains in code, but its sidebar entry is currently commented out. Operational chatbot processing is performed by the backend worker.
- **Tickets:** paginated ticket queue with search and status filter (`open`, `in_progress`, `resolved`). Ticket status updates show `Saving…`, persist transactionally, and enqueue a WhatsApp notification only when the status changes. The sidebar badge counts all open tickets from PostgreSQL, independent of the selected page, search, or filter.
- **Settings:** editable English and Hindi `bot_settings` values and an option to create another admin account. Empty Hindi values use the English value.

Ticket status notifications use three settings keys: `ticket_status_open_message`, `ticket_status_in_progress_message`, and `ticket_status_resolved_message`. The message is sent by the background worker. The API response distinguishes a saved status from a successfully queued notification; the dashboard tells the admin if queueing failed. A queued message can still fail at Meta delivery. Free-form WhatsApp text may be rejected outside the customer-service window; Meta may require an approved message template in that case.

### Frontend API handling

All frontend network calls are centralized in `frontend/src/apicalls.jsx`, use `credentials: 'include'`, and disable HTTP caching for API responses. `VITE_API_BASE_URL` selects the API root at build time; without it, the frontend uses `/api/admin`.

## 5. HTTP API reference

All `/api/admin` routes require the signed admin cookie except login, logout, and the session-check route as shown below. The webhook routes are public but POST requests must pass Meta signature validation.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/webhook` | Meta webhook subscription verification |
| `POST` | `/webhook` | Receive and queue Meta WhatsApp callbacks |
| `POST` | `/api/admin/auth/login` | Authenticate and set admin cookie |
| `GET` | `/api/admin/auth/me` | Validate cookie and return current admin |
| `POST` | `/api/admin/auth/logout` | Clear session cookie and browser site data |
| `GET` | `/api/admin/contacts` | Search and page through allowlisted users |
| `POST` | `/api/admin/contacts` | Add one allowlisted contact |
| `PUT` | `/api/admin/contacts/:id` | Edit a contact name/number |
| `POST` | `/api/admin/contacts/import` | Bulk upsert contacts |
| `GET` | `/api/admin/services` | Search and page through service trees |
| `POST` | `/api/admin/services` | Create a service and its leaf questions |
| `PUT` | `/api/admin/services/:id` | Edit service and question tree |
| `GET` | `/api/admin/tickets` | Page/search/filter tickets; includes `openCount` |
| `PATCH` | `/api/admin/tickets/:id/status` | Update status and queue configured member notification |
| `GET` | `/api/admin/settings` | Load editable bot settings |
| `PUT` | `/api/admin/settings` | Save editable bot settings |
| `POST` | `/api/admin/users` | Create an admin account |
| `GET` | `/health` | Render health check (`ok`) |

## 6. PostgreSQL data model

`schema.sql` is safe to rerun for the declared tables and seed rows; it does not drop tables. It includes baseline mock rows intended for setup/testing. Review or remove test seed data before using a production database.

| Table | Role |
| --- | --- |
| `users` | WhatsApp allowlist: phone, display name, role, active flag, nullable `language` preference (`en`/`hi`) |
| `qa_node` | Hierarchical bilingual service/question tree, prompts, order, role visibility, lifecycle status |
| `sessions` | Active chat state, current node, typed-query step and selected category |
| `audit_log` | User/node interaction metadata; schema comment specifies no message text |
| `tickets` | Escalated queries, member phone, category, query text, status, WhatsApp message ID, timestamps |
| `bot_settings` | English `value` and Hindi `value_hi` configuration for bot text, image URL, labels, and ticket status messages |
| `admin_users` | Admin name/email, password hash, active flag, timestamps |

Important constraints include unique contact phone, case-insensitive unique admin email, unique inbound WhatsApp message ID for tickets, and a partial unique index allowing at most one active session per member. Ticket statuses in the current admin flow are `open`, `in_progress`, and `resolved`.

### Existing database migration

For an already-created database, apply [sql/add_language_preferences.sql](sql/add_language_preferences.sql) to add member language preference and Hindi translation columns. Apply [sql/add_ticket_status_messages.sql](sql/add_ticket_status_messages.sql) to add the three editable status message defaults without overwriting existing values. A fresh setup can use `schema.sql`, which already contains these columns and keys.

Mock service seed content is in `sql/seed_mock_services.sql`; the older mock Q&A sample is in `mock_questions.sql`.

## 7. Runtime configuration

Provide secrets through local environment configuration or the hosting provider's secret/environment settings. Do not place live secrets in source control or the static frontend build.

| Variable | Used for |
| --- | --- |
| `PORT` | HTTP listener port; Render supplies this at runtime |
| `DATABASE_URL` | PostgreSQL/Neon connection string |
| `REDIS_URL` | Redis/Upstash connection used by BullMQ |
| `VERIFY_TOKEN` | Meta webhook GET verification token |
| `APP_SECRET` | Meta webhook POST signature validation |
| `WA_TOKEN` | WhatsApp Cloud API bearer token |
| `PHONE_NUMBER_ID` | WhatsApp sender phone-number ID for Graph API |
| `ADMIN_AUTH_SECRET` | At least 32 bytes; signs admin session cookies |
| `ADMIN_FRONTEND_ORIGINS` | Comma-separated exact allowed admin origins |
| `ADMIN_COOKIE_SAME_SITE` | `strict`, `lax`, or `none`; production `none` also requires HTTPS |
| `NODE_ENV` | Set to `production` in production; enables secure cookie behavior |
| `VITE_API_BASE_URL` | Frontend build-time API URL, e.g. `https://api.example.com/api/admin` |
| `API_PROXY_TARGET` | Optional local Vite proxy target for `/api` |

`ADMIN_FRONTEND_ORIGINS` is an origin list, not a wildcard when credentials are used. Use `https://` for production endpoints. Build the frontend after setting `VITE_API_BASE_URL`; it is embedded in the static bundle and cannot be changed by adding an `.env` file after the `dist` upload.

## 8. Local development

1. Install backend dependencies from the repository root with `npm ci`.
2. Set up PostgreSQL and Redis, then configure the backend environment values.
3. Apply `schema.sql` to the selected PostgreSQL database.
4. Create the first admin account with `npm run admin:create` from the repository root.
5. Start the API and embedded worker with `npm start`.
6. In a second terminal, run `cd frontend && npm ci && npm run dev`.
7. Vite proxies `/api` to `http://localhost:3000` by default. Set `API_PROXY_TARGET` if the backend is elsewhere.

The standalone `npm run worker` script exists for deployments that intentionally run a separate worker. For the Render web-service configuration documented here, `npm start` starts both the API and worker, so do not also launch a second worker unless you deliberately change the process topology.

## 9. Deployment layout

The documented split-hosting layout is:

- **Frontend:** build `frontend/dist` and upload it to Hostinger static hosting.
- **Backend:** deploy repository root as a Render Web Service, build with `npm ci`, start with `npm start`.
- **PostgreSQL:** Neon, configured with `DATABASE_URL`.
- **Redis:** Upstash, configured with a BullMQ-compatible Redis URL in `REDIS_URL`.
- **Webhook callback:** set Meta's callback URL to the Render backend domain plus `/webhook`, with the matching verify token and subscribed message events.

Set exact frontend origin(s) in `ADMIN_FRONTEND_ORIGINS`; set `VITE_API_BASE_URL` to the Render API URL ending in `/api/admin` before building; and configure the cookie `SameSite` policy consistently with the frontend/API domain relationship. The full step sequence and environment checklist are also in [frontend/README.md](frontend/README.md).

## 10. Recent implementation notes

- Admin sign-in, current-admin verification, signed HttpOnly cookie, and logout clearing.
- Contacts management tied to the `users` allowlist table, including add, edit, search, pagination, and CSV/XLSX import flow.
- Services management backed by `qa_node`, including parent prompts and child question leaves.
- Ticket queue backed by `tickets` with pagination and status filtering.
- Bot setting controls and admin-user creation in the Settings page.
- Configurable WhatsApp status notices for ticket status changes, delivered through the BullMQ worker.
- Overview shortcuts to the corresponding tabs; the ticket destination is named **Tickets**.
- Sidebar ticket badge reads the total open-ticket count from the API/database instead of preview/mock request rows.
- English/Hindi language choice on first contact, saved preference on `users`, and Hindi counterparts for bot settings and service-tree labels/prompts.
- Render port binding and same-process worker startup; Neon/Upstash and Hostinger/Render environment guidance.

## 11. Verification performed

The frontend production build (`npm run build` from `frontend/`) succeeded after the ticket badge and naming change. `node --check` passed for the changed ticket service and `git diff --check` reported no whitespace errors. These checks validate compilation/syntax and patch formatting; they do not validate credentials, connectivity to hosted Neon/Upstash services, Meta delivery, or a live browser session.
