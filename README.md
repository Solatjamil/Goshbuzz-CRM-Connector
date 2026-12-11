# Goshbuzz CRM Connector

A multi-tenant web portal and stateless Remote MCP server for connecting Momentum AMS (NowCerts) and GoHighLevel sub-accounts to AI clients. The app uses the official Model Context Protocol TypeScript SDK over Streamable HTTP at `/api/mcp`, an OAuth 2.1 authorization-code flow with PKCE, Prisma, and encrypted provider credentials.

> **Vercel:** Yes. The Next.js app can be deployed to Vercel. Use a managed PostgreSQL database for production; Vercel's function filesystem is ephemeral, so SQLite is for local development or persistent single-server environments only. A production deployment needs a Vercel project, public domain, database, and any provider settings required for the features you enable.

## What is included

- Email/password workspace sign-up and sign-in, optional Google sign-in, secure HTTP-only database-backed sessions.
- Organization-scoped CRM connections and GHL sub-account toggles.
- AES-256-GCM encryption for CRM credentials at rest.
- Momentum AMS / NowCerts and GoHighLevel adapters under `lib/adapters/`, plus a generic extension template.
- OAuth 2.1 authorization-code flow with required PKCE S256, DCR, consent UI, hashed one-time codes, opaque access tokens, rotating refresh tokens, and resource metadata.
- MCP Streamable HTTP endpoint at `/api/mcp` with the five requested tools. Every tool declares all four annotations: `title`, `readOnlyHint`, `destructiveHint`, and `openWorldHint`.
- Public `/privacy`, `/terms`, and `/docs` pages and an OpenAI challenge endpoint.
- `plugin.json` as a legacy/packaging manifest template. Replace `YOUR_DOMAIN`, the verification token placeholder, and support email before packaging. Current ChatGPT MCP connector submission is separate from the legacy GPT Plugins manifest; verify the target directory's current requirements before submitting.

The provider APIs and directory review rules can change. Connection tests use live credentials and should first be run against a non-production/test CRM account. Directory approval, legal compliance, and any provider-specific access review are not guaranteed by software alone.

## Requirements

- Node.js 22.x (pinned by `.nvmrc` and the package `engines` field)
- npm 10+
- PostgreSQL for production, or SQLite for local-only development
- GoHighLevel Marketplace OAuth app for GHL OAuth (optional if using a Private Integration Token)
- A Momentum/NowCerts API integration user or API token. The account may need the API Integration role enabled by the agency administrator.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL_POOLED` | Yes for PostgreSQL | Pooled/runtime PostgreSQL URL used by the app. Prisma Postgres on Vercel provides this variable automatically; for providers without a pooler, use the same value as `DATABASE_URL`. |
| `DATABASE_URL` | Yes for PostgreSQL | Direct, non-pooled PostgreSQL URL used by Prisma migrations and CLI tools. SQLite is only for local development with `prisma/schema.sqlite.prisma`. |
| `ENCRYPTION_KEY` | Yes | 32-byte key in 64-character hex or base64; used for AES-256-GCM credential encryption. Generate with `openssl rand -hex 32`. Keep stable and backed up securely. |
| `APP_URL` | Production | Canonical public HTTPS origin (no trailing slash), e.g. `https://connector.example.com`. Used for OAuth issuer/resource URLs and redirects. |
| `GHL_CLIENT_ID` | GHL OAuth | GoHighLevel Marketplace OAuth client ID. |
| `GHL_CLIENT_SECRET` | GHL OAuth | GoHighLevel Marketplace OAuth secret. Never expose this in browser code. |
| `GHL_SCOPES` | Optional | Space-separated OAuth scopes; default is contacts, locations, opportunities, and conversations read/write scopes used by the UI/tools. Confirm allowed scopes in your GHL app. |
| `MOMENTUM_API_BASE_URL` | Optional | NowCerts API root; defaults to `https://api.nowcerts.com`. Keep this operator-configured and HTTPS. |
| `MOMENTUM_TOKEN_URL` | Username/password auth | NowCerts token endpoint; defaults to `https://api.nowcerts.com/token`. Confirm the correct auth URL/payload for your API account. API-token authentication avoids this endpoint setting. |
| `GOOGLE_CLIENT_ID` | Google sign-in | OAuth web client ID; optional. |
| `GOOGLE_CLIENT_SECRET` | Google sign-in | OAuth web client secret; optional. |
| `OPENAI_DOMAIN_CHALLENGE` | OpenAI verification | The exact challenge value supplied by OpenAI; returned as plain text at `/.well-known/openai-apps-challenge`. |
| `SUPPORT_EMAIL` | Optional | Support email shown in the dynamically served plugin manifest. Update the static support links in the dashboard/login UI and real privacy/support contacts in legal pages before launch. |
| `MCP_ALLOWED_ORIGINS` | Optional | Comma-separated extra browser origins allowed by the MCP endpoint's CORS preflight handler. Server-to-server clients normally do not need this. |

Additional environment variables: `VERCEL_URL` is read automatically by Vercel if `APP_URL` is not set; `NODE_ENV` is managed by Next.js. For production, set `APP_URL` explicitly rather than relying on preview URLs.

## Local development

```bash
cp .env.example .env
# Set DATABASE_URL (direct) and DATABASE_URL_POOLED (runtime), plus ENCRYPTION_KEY and any provider settings.
openssl rand -hex 32 # copy its output into ENCRYPTION_KEY
npm install
npm run db:generate
npm run db:push
npm run dev
```

Open <http://localhost:3000>. The Postgres schema is `prisma/schema.prisma`.

### Local SQLite option

Use SQLite only for local development or a host with a genuinely persistent disk. Set `DATABASE_URL="file:./dev.db"`, then run:

```bash
npm run db:generate:sqlite
npm run db:push:sqlite
npm run dev
```

Before production builds, `npm run build` regenerates the default PostgreSQL Prisma client. The SQLite schema is maintained at `prisma/schema.sqlite.prisma` and contains the same models.

## Configure providers

### Momentum AMS / NowCerts

1. Ask an agency administrator to provision a dedicated API integration identity and grant the provider's required API role/plan.
2. On the dashboard, enter either an API token or the integration username/password. API token is preferred.
3. Use **Test & save**. Credentials are encrypted before being stored and are never returned to the browser.
4. If username/password auth does not match your account's current token endpoint, set `MOMENTUM_TOKEN_URL` to the URL specified by the tenant's API documentation. The adapter uses the `Customers/GetCustomers`, `PolicyDetailList`, `Insured/InsuredPolicies`, and `Zapier/InsertProspect`/`InsertInsured` routes; validate endpoint payload shapes and permissions against your live API account before production writes.

The built-in default lead mapping is `firstName → first_name`, `lastName → last_name`, `company → commercial_name`, `name → greeting_name`, `email → email`, `phone → phone_number`, and `source` (or `GoHighLevel`) → `lead_source[]`. These documented `InsuredIntegrationModel` fields are sent automatically; agency users do not need to edit JSON. Confirm duplicate and update behavior with your NowCerts tenant before using sync at scale.

### GoHighLevel

1. Create/configure a GHL Marketplace app with OAuth redirect URI exactly `https://YOUR_DOMAIN/api/integrations/ghl/callback`.
2. Set `GHL_CLIENT_ID`, `GHL_CLIENT_SECRET`, and (if needed) `GHL_SCOPES` in the deployment environment.
3. Use **Connect GoHighLevel** to authorize; the callback stores tokens encrypted and discovers locations where the GHL token has the required agency/location scopes.
4. A Private Integration Token can be used instead. GHL private tokens are commonly scoped to one location; enter its Location ID when asked. Use OAuth when you need agency-wide location discovery.
5. Enable only the locations you want exposed to AI tools.

## OAuth and MCP endpoints

- MCP Streamable HTTP: `https://YOUR_DOMAIN/api/mcp`
- Protected-resource metadata: `https://YOUR_DOMAIN/.well-known/oauth-protected-resource`
- Authorization-server metadata: `https://YOUR_DOMAIN/.well-known/oauth-authorization-server`
- Dynamic Client Registration: `POST https://YOUR_DOMAIN/oauth/register`
- Authorization / consent: `https://YOUR_DOMAIN/oauth/authorize`
- Token endpoint: `POST https://YOUR_DOMAIN/oauth/token`
- OpenAI domain challenge: `https://YOUR_DOMAIN/.well-known/openai-apps-challenge`
- Health check: `https://YOUR_DOMAIN/api/health`

The MCP route is stateless and uses the SDK Web Standard Streamable HTTP transport in JSON-response mode. It answers unauthenticated requests with `401` and a `WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource"` header. Public AI clients use Authorization Code + PKCE S256; the consent screen binds tokens to the signed-in user's organization. `crm:read` is required for read tools, and `crm:write` is required for sync/SMS tools. SMS additionally requires `confirmed: true` in the tool call.

DCR accepts HTTPS redirect URIs (and loopback HTTP URIs for local development). The registered URI must exactly match the authorization request. The well-known OpenAI/Claude callback URLs can be registered by the clients through DCR; do not hard-code arbitrary redirects into a manually registered client.

## Deploy to Vercel

The repository is configured as a standard Next.js deployment: Node.js 22.x, `npm ci`, and `npm run build` (`prisma generate && next build`). Keep Vercel's output directory on its default; do not set a custom static output because this app needs server functions for OAuth, Prisma, and MCP.

### 1. Prepare PostgreSQL

1. Provision a managed PostgreSQL database. You can choose a Vercel Marketplace integration or an external Prisma-compatible provider; importing this repository does **not** create a database.
2. Set `DATABASE_URL_POOLED` to the provider's pooled/runtime connection string and `DATABASE_URL` to its direct, non-pooled connection string for Prisma migrations. The Prisma Postgres Vercel integration supplies these as `DATABASE_URL_POOLED` and `DATABASE_URL`, respectively—leave those integration-managed values in place. If the provider offers no pooler, set both variables to the same valid PostgreSQL URL. Follow the provider's SSL and serverless pooling guidance.
3. Before production, use a separate staging database to test `npm run db:migrate`. The checked-in initial SQL migration is not run automatically during Vercel builds/deploys. Do not use `npm run db:push` against production.

### 2. Import the app

1. Push the repository to your Git provider, then in the Vercel dashboard choose **Add New → Project** and import the repository. Select the repository root as the Root Directory.
2. Confirm Vercel detects **Next.js**. Use Node.js **22.x** in Project Settings → General. Keep the standard settings: install command `npm ci`, build command `npm run build`, and default Next.js output. The `package-lock.json` and `.nvmrc` are checked in.
3. Choose the Production Branch in Vercel's Git settings. Branch deployments are Preview deployments; production deploys are created from the configured production branch. Do not add production database credentials to Preview unless Preview is connected to an isolated staging database.

### 3. Add environment variables

In **Project → Settings → Environment Variables**, add the production values below. Select **Production** for production secrets, and use separate staging values for Preview if you need to test integrations there. Do not commit an `.env` file or put secrets in `NEXT_PUBLIC_*` variables.

Required before the app can serve a real workspace:

- `DATABASE_URL_POOLED` — pooled/runtime PostgreSQL URL used by the app. Prisma Postgres on Vercel supplies this automatically.
- `DATABASE_URL` — direct PostgreSQL URL used by Prisma migration commands. Prisma Postgres on Vercel supplies this automatically; for providers without a pooler, set this and `DATABASE_URL_POOLED` to the same URL.
- `ENCRYPTION_KEY` — generate locally with `openssl rand -hex 32`, then paste the output into Vercel. Back it up securely and keep it stable; changing it without re-encrypting stored CRM credentials makes them unreadable.
- `APP_URL` — your final canonical HTTPS origin only, for example `https://connector.example.com`, with no trailing slash or path. Set it before the first deployment that will be used for OAuth.

Optional features:

- `GHL_CLIENT_ID` and `GHL_CLIENT_SECRET` for GoHighLevel Marketplace OAuth (private-token fallback does not use these).
- `GHL_SCOPES` only if you need to override the default; confirm scope names in your GHL app.
- `OPENAI_DOMAIN_CHALLENGE` after OpenAI provides the domain challenge value.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` if enabling Google sign-in.
- `MOMENTUM_API_BASE_URL` / `MOMENTUM_TOKEN_URL` only if the NowCerts tenant needs non-default API endpoints.
- `SUPPORT_EMAIL` and `MCP_ALLOWED_ORIGINS` if needed.

Apply variable changes to the intended Vercel environment, then redeploy—changing settings does not update an already-built deployment.

### 4. Add and verify the domain

1. In **Project → Settings → Domains**, add your custom domain and follow Vercel's DNS instructions. Wait until Vercel reports the domain is configured and its HTTPS certificate is active.
2. Set `APP_URL` to that exact HTTPS origin and redeploy. Do not leave the production value at `localhost`, a temporary preview URL, or a URL with `/api/mcp` appended.
3. Use the exact same `APP_URL` when registering third-party OAuth callback URLs.

### 5. Apply the database migration

Run the checked-in migration once, from a trusted environment that has the Production direct `DATABASE_URL` and Prisma engine available. One CLI approach is:

```bash
npx vercel login
npx vercel link
npx vercel env pull .env --environment=production
npm run db:migrate
```

Prisma CLI loads the root `.env` file, which is ignored by Git; keep it private and remove it from shared machines after use. If you already have a local `.env`, back it up before pulling Production values. Confirm `DATABASE_URL` points to the intended direct database before running the command. Validate the migration against staging first. Vercel builds intentionally do not mutate the production database.

### 6. Configure OAuth and domain verification

- In the GHL Marketplace app, set the redirect URI to exactly `${APP_URL}/api/integrations/ghl/callback`, then add `GHL_CLIENT_ID` and `GHL_CLIENT_SECRET` in Vercel.
- If using Google sign-in, add `${APP_URL}/api/auth/google/callback` to the Google OAuth client and set its client ID/secret in Vercel.
- Complete OpenAI domain verification using the value supplied by OpenAI; set that exact value as `OPENAI_DOMAIN_CHALLENGE`, then redeploy. The challenge route returns `404` until this variable is set.
- Replace the example support/privacy contacts and have counsel review `/privacy` and `/terms` before inviting customers.

### 7. Deploy and smoke-test

Deploy from Vercel or push to the configured Git branch. Before enabling write tools, verify:

1. `${APP_URL}/api/health` returns `200` (this is an app liveness check, not a database readiness check).
2. `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, and `/.well-known/ai-plugin.json` return metadata with the production host—not localhost.
3. `/.well-known/openai-apps-challenge` returns the configured challenge as plain text.
4. An unauthenticated `POST /api/mcp` returns `401` with a `WWW-Authenticate` resource-metadata challenge.
5. Create a workspace, connect a test CRM account, and test read-only MCP tools before allowing any sync or SMS operation.

Use an isolated staging database and separate `ENCRYPTION_KEY` for Preview/staging. Never point untrusted Preview deployments at production CRM credentials or production data. PostgreSQL remains a managed service separate from the Vercel app.

## Extending to another CRM

Implement the `CRMAdapter` interface in `lib/adapters/types.ts`, add the provider to `lib/adapters/index.ts`, and wire the provider's tenant-scoped credentials/connection metadata into the connection route. Keep raw credentials encrypted, normalize provider data into shared types, and gate write operations on OAuth scopes and explicit user confirmation.

## Security and compliance checklist

- Set an HTTPS `APP_URL`, use production secrets, and never commit `.env` files.
- Use a separate production encryption key and keep a secure backup. Changing the key without re-encrypting existing records makes provider credentials unreadable.
- Restrict GHL OAuth scopes to what the agency needs; do not use a staff member's personal API account where a dedicated integration user is available.
- Audit, rate-limit, monitor, and test the deployment with your agency's data retention/security requirements. Serverless in-memory throttling is not a substitute for a shared WAF/rate-limit service.
- Review `/privacy` and `/terms` with counsel and update them for your actual organization, subprocessors, retention and incident-response practices before publishing.
- The app helps retrieve and synchronize CRM records; it is not insurance, legal, coverage, or underwriting advice. Keep licensed human review for consequential coverage decisions.
