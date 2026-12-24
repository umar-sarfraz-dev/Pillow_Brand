# Pillow API

The API uses Express and Mongoose. It requires a reachable MongoDB instance
before accepting traffic.

## Local development

1. Install dependencies with `npm install`.
2. From `server/`, start the API with `npm run dev` and keep that terminal
   running while developing the storefront.

The development command loads `.env.example` first and then an optional `.env`.
Existing `.env` and shell values take precedence; the command does not create
or edit `.env`. The example defaults connect to the local `pillow` database.
Copy `.env.example` to `.env` only when you need private local overrides.

Run the storefront separately with `npm run dev` from `client/`. Its default API
URL (`http://127.0.0.1:4000`) matches the backend's default port. If you set a
custom backend port, set `VITE_PILLOW_API_URL` for the storefront to the matching
API origin.

Environment variable names:

- `MONGODB_URI` is required in production; development uses the local example
  value unless it is overridden.
- `PORT` is optional and defaults to `4000`.
- `NODE_ENV=production` enables the `Secure` attribute on auth cookies.
- `MONGODB_TEST_URI` is optional and only used for local MongoDB integration tests.

## Health endpoints

- `GET /api/health/live` returns `200` while the process is running.
- `GET /api/health/ready` returns `200` when MongoDB is connected, otherwise
  `503`.

Run `npm test` and `npm run typecheck` to verify the API.

The opt-in MongoDB integration tests use `MONGODB_TEST_URI`. On PowerShell, set
it to the local URI from `.env.example` before running `npm test`. Tests refuse
non-local MongoDB hosts; the Product test requires an empty products collection
and the authentication test requires empty users and sessions collections.
Each removes its uniquely named temporary records when finished.

## Customer authentication

- `POST /api/auth/register` accepts `{ name, email, password }`, creates a
  customer account, and returns `201 { user }`.
- `POST /api/auth/login` accepts `{ email, password }` and returns
  `200 { user }` for valid credentials.
- `GET /api/auth/me` returns `200 { user }` for an authenticated session and
  `401 { error }` when the session is missing, invalid, or expired.

The public user object contains only `id`, `name`, `email`, and `role`.
Registration rejects additional fields, including `role`, so public callers
cannot choose an administrative role. Passwords must be 12–128 characters;
they are hashed with Node's built-in scrypt before storage. Login uses the same
generic `401` response for an unknown email and a wrong password.

Successful registration and login set an opaque `pillow_session` cookie. It is
`HttpOnly`, `SameSite=Lax`, host-only, and valid for seven days; `Secure` is
enabled when `NODE_ENV=production`, so production must use HTTPS. Only a
SHA-256 hash of the random session token is stored in MongoDB. Session records
expire after seven days, and `/me` checks expiry before returning the user.
Authentication responses are marked `Cache-Control: no-store`. No token is
returned in JSON, and no separate authentication secret is needed.

Use the existing local MongoDB configuration to run the API and exercise these
routes; the database-independent route, password, and model tests run with
`npm test`. No frontend authentication integration is included in this phase.

## Authorization and admin access

Authentication confirms the identity loaded from a valid database-backed
session. Authorization then checks that trusted user's stored role; roles
provided in request bodies, query parameters, or headers are ignored.

- `GET /api/admin/access` requires a valid session and the `admin` role. It
  returns only `{ access: "granted" }`.
- `401 UNAUTHENTICATED` means the session is missing, invalid, or expired.
- `403 FORBIDDEN` means the user is authenticated but lacks the required role.

The reusable role middleware accepts one or more permitted roles. This
foundation does not add admin UI, product write APIs, or product-management
authorization.

## Product read endpoints

- `GET /api/products` returns active products in
  `{ products, pagination: { page, limit, total, totalPages } }`.
  Pagination defaults to page `1` and limit `20`; limit is capped at `100`.
- `GET /api/products/facets` returns full-dataset matching counts in `{ facets }`.
- Both endpoints accept repeated `category`, `color`, `size`,
  `sleeperPosition`, `loft`, and `material` parameters. Values within a filter
  group use OR logic; separate groups use AND logic. `minPrice` and `maxPrice`
  use integer minor units and require a three-letter `currency` code. Product
  search (`q`) and name sorting (`sort=name-asc|name-desc`) are also supported.
- Facet counts apply the other selected filters but exclude the facet's own
  selection, so counts are not limited to the current product page. Price
  facets are returned only when matching products use one currency.
- `GET /api/products/:slug` returns `{ product }` for active products.

Invalid query parameters or slugs return a JSON `400`; missing or inactive
products return `404`. Unexpected read failures return a generic JSON `500`
without database error details.

## Product image catalogue

The Shop renders active Product records only. Image-derived entries without
verified pricing or product specifications use `detailsStatus: "coming-soon"`;
they have no invented details and the product page does not offer purchase
controls.

From `server/`, run `npm run seed:catalogue-products` to insert the five
identified product-photo records into the local
`mongodb://127.0.0.1:27017/pillow` database. The command refuses other database
URIs, never updates or deletes existing Product records, skips matching image
or slug conflicts, and reports the resulting Product count. It is safe to run
again.

The older `product_samples` collection and development API are separate from
the Shop catalogue and are not included in its product grid.

## Product model

The Product model follows the storefront's Product type. It supports the
defined category, image, price, variant, material, dimensions, care-instruction,
SEO, status, and `detailsStatus` fields. `detailsStatus` defaults to `complete`
for compatibility with existing records. The slug has a unique database index;
price amounts use non-negative integer minor units, and a sale price must be
lower than its regular price in the same currency. Optional `stockQuantity`
stores a non-negative whole-number inventory count; it remains unset when stock
is unknown. Variant options carry supported product sizes and colours.

Availability and pattern are not part of the current Product type. Duplicate-
slug enforcement is provided by MongoDB's unique index and therefore requires
a database integration test.

## One-time admin bootstrap

There is no public HTTP endpoint for creating or promoting admin accounts.
Public registration (`POST /api/auth/register`) rejects extra fields such as
`role` and always assigns the `customer` role so unprivileged callers can never
escalate their privileges.

To provision the first operator-controlled `admin` account:

1. In development, the command uses the local database URI from
   `server/.env.example`; an optional `server/.env` or shell environment can
   override it. For another environment, ensure `MONGODB_URI` points to the
   intended MongoDB instance before continuing.
2. From the `server/` directory, run:

   ```sh
   npm run bootstrap:admin
   ```

3. Enter the admin name, email address, and a strong password (12–128
   characters) when prompted. Password input is hidden in interactive terminals
   and is never echoed, logged, or accepted as a command-line argument.

### Credential protection and initial-provisioning rule

- Never pass credentials on the command line or store real passwords in source
  control, shell scripts, or `.env.example`.
- Use the bootstrap script **only for initial provisioning**. Once any `admin`
  account exists in MongoDB, the script refuses to run again.
- The script also refuses to modify or promote any existing `customer` or
  `staff` account that already uses the supplied email address.
