# Naman WhatsApp admin frontend

React 19, Vite 7, and Tailwind CSS 4 frontend based on the supplied dashboard design.

## Run locally

1. Configure the backend `.env` from the project-root `.env.example`, including `DATABASE_URL` and an `ADMIN_AUTH_SECRET` generated with `openssl rand -hex 32`.
2. Apply the project-root `schema.sql` to PostgreSQL.
3. Create the first admin account from the project root with `npm run admin:create`.
4. Start the backend with `npm start` and the frontend in a second terminal:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

Vite proxies `/api` to `http://localhost:3000` by default. Set `API_PROXY_TARGET` if the backend runs elsewhere.

## Deploy frontend on Hostinger and API on Render

Use custom domains under the same parent domain, for example `naman.noyela.com` for Hostinger and `api.noyela.com` for Render. They are different origins, so the API needs CORS, but remain same-site for the admin session cookie. The current cookie uses `SameSite=Strict`; using unrelated provider domains such as a Hostinger temporary domain and `*.onrender.com` can prevent the browser from sending the login cookie.

### Render API service

Create a Render **Web Service** from this repository with the repository root as its root directory, `npm ci` as the build command, and `npm start` as the start command. Attach `api.example.com` as a custom domain. Configure these environment variables in Render:

- `DATABASE_URL`: reachable PostgreSQL connection string
- `REDIS_URL`: reachable Redis connection string
- `ADMIN_AUTH_SECRET`: random secret of at least 32 bytes (`openssl rand -hex 32`)
- `ADMIN_FRONTEND_ORIGINS`: exact frontend origin, `https://naman.noyela.com` (no trailing slash)
- `ADMIN_COOKIE_SAME_SITE`: `strict`
- `NODE_ENV`: `production`
- Meta webhook values: `VERIFY_TOKEN`, `APP_SECRET`, `WA_TOKEN`, and `PHONE_NUMBER_ID`

Apply the project `schema.sql` to the hosted PostgreSQL database and create the first admin account with `npm run admin:create` from the Render Shell after the database is ready. The Web Service's `npm start` runs both the HTTP API and the BullMQ consumer (the worker) in the same process, so this setup does not need a separate Render Background Worker. Set the same Upstash `REDIS_URL` and database/WhatsApp environment variables on the Web Service. Do not also run `npm run worker` as a second service with this setup.

### Hostinger frontend

Set `VITE_API_BASE_URL` to `https://api.noyela.com/api/admin` **before building**. From the `frontend` directory, run `npm ci && npm run build`, then publish the generated `frontend/dist` directory as the static site on Hostinger. Vite embeds `VITE_API_BASE_URL` at build time, so rebuild and redeploy after changing it. Configure DNS so `naman.noyela.com` points to the Hostinger site and `api.noyela.com` points to the Render service.

The frontend sends credentialed requests and the API only accepts configured origins. Keep `ADMIN_FRONTEND_ORIGINS` limited to the exact deployed frontend URL; do not use `*`. For local development, `http://localhost:5173` is allowed by default.

## Authentication API

All frontend HTTP calls are centralized in `src/apicalls.jsx`:

- `POST /api/admin/auth/login`
- `GET /api/admin/auth/me`
- `POST /api/admin/auth/logout`
- `GET /api/admin/contacts`
- `POST /api/admin/contacts`
- `PUT /api/admin/contacts/:id`
- `POST /api/admin/contacts/import`
- `GET /api/admin/services`
- `POST /api/admin/services`
- `PUT /api/admin/services/:id`
- `GET /api/admin/tickets`
- `PATCH /api/admin/tickets/:id/status`
- `GET /api/admin/settings`
- `PUT /api/admin/settings`
- `POST /api/admin/users`

The login session is an HttpOnly cookie. Logout clears the cookie and sends a `Clear-Site-Data` header for cookies, browser storage, and cache. Contacts are stored in the backend `users` table and act as the WhatsApp allowlist. Services and their leaf questions are stored in `qa_node`; removed questions are retired to preserve ticket references. Requests are paginated from `tickets`, and settings are loaded from `bot_settings`.
