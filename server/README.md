# Pillow API

The API uses Express and Mongoose. It requires a reachable MongoDB instance
before accepting traffic.

## Local development

1. Copy `.env.example` to `.env` and set `MONGODB_URI` to a MongoDB instance
   you control.
2. Install dependencies with `npm install`.
3. Start the API with `npm run dev`.

The default port is `4000`; set `PORT` to override it.

Environment variable names:

- `MONGODB_URI` is required by the API server.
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
  The optional `category` filter accepts the defined category slugs.
- `GET /api/products/:slug` returns `{ product }` for active products.

Invalid query parameters or slugs return a JSON `400`; missing or inactive
products return `404`. Unexpected read failures return a generic JSON `500`
without database error details.

## Product model

The Product model follows the storefront's Product type. It supports the
defined category, image, price, variant, material, dimensions, care-instruction,
SEO, and status fields. The slug has a unique database index; price amounts use
non-negative integer minor units, and a sale price must be lower than its
regular price in the same currency.

Stock, availability, colour, and pattern are not part of the current Product
type and are not stored by this model. Duplicate-slug enforcement is provided
by MongoDB's unique index and therefore requires a database integration test.
