# PILLOW --- PROJECT STATUS, ADMIN PANEL & AI HANDOFF REPORT

**Report date:** 25 December 2026\
**Project:** Pillow --- Premium Home & Living Store\
**Workspace:** `C:\project\pillow-store`\
**Recommended project-folder location:**
`docs/PILLOW_PROJECT_STATUS_AND_ADMIN_HANDOFF.md`

> **Source and accuracy note:** This report consolidates the Pillow
> master plan, project conversation history, Copilot work reports and
> screenshots. It is a handoff snapshot, not a substitute for inspecting
> the current repository. Before editing, every new AI assistant must
> inspect the actual workspace, Git status, source files, environment,
> running services and database. If this report and the code disagree,
> inspect the code and explain the discrepancy before changing anything.

------------------------------------------------------------------------

# 1. PROJECT OVERVIEW AND BUSINESS GOAL

Pillow is a premium home-textile e-commerce brand intended initially for
the Pakistan market. Initial product range:

-   Bedsheets
-   Pillows
-   Pillow covers

Long-term ambition: expand towards the brand's own manufacturing and
more advanced inventory workflows.

This is intended to become a real, production-quality e-commerce
business, not merely a demo or portfolio mockup.

## Business goals

1.  Establish a recognizable premium brand identity.
2.  Help customers discover products easily.
3.  Present accurate images, descriptions, materials, dimensions, care
    instructions, prices and availability.
4.  Build customer trust through clear, truthful policies.
5.  Provide a smooth mobile-first shopping experience.
6.  Support secure cart, checkout, orders and customer accounts.
7.  Give the owner a secure Admin Panel for day-to-day store operations.
8.  Build technical SEO into the storefront architecture.
9.  Improve search visibility and conversion using real data after
    launch.
10. Keep the architecture ready for future manufacturing and inventory
    operations.

**Core owner-experience requirement:** The owner should manage normal
store operations through a simple visual Admin Panel. The owner should
not need to understand MongoDB, API endpoints, JSON, filesystem paths or
code just to add a product.

# 2. BRAND AND DESIGN DIRECTION

The brand should feel premium, calm, elegant, minimal and editorial.

## Brand palette

  -----------------------------------------------------------------------
  Token                   Hex                     Intended use
  ----------------------- ----------------------- -----------------------
  Raw Cotton Cream        `#FAF7F2`               Main page backgrounds

  Roasted Espresso        `#2B231D`               Primary text, dark
                                                  controls and sidebar

  Warm Cashmere           `#EAE0D5`               Section backgrounds and
                                                  soft surfaces

  Toasted Almond          `#C6B49E`               Borders and subtle
                                                  accents

  Satin Champagne Gold    `#C4A47C`               Premium highlights
  -----------------------------------------------------------------------

## Visual rules

-   Responsive desktop, tablet and mobile layouts.
-   Clear typography hierarchy and generous whitespace.
-   High-quality, optimized product photography.
-   Consistent buttons, fields, cards, tables, spacing and borders.
-   Restrained shadows and subtle transitions.
-   Accessible labels, keyboard support, focus states and sufficient
    contrast.
-   Reduced-motion support.
-   Avoid unnecessary animation and heavy dependencies.
-   Do not copy another brand's logo, unique identity, exact text or
    proprietary assets.

## Hardware constraint

Development laptop: approximately 4 GB RAM, integrated graphics, 128 GB
storage; CPU not confirmed. Keep the workflow lightweight. Avoid
unnecessary dependencies, heavy Docker stacks, multiple simultaneous
heavy tools, large textures and expensive 3D effects.

# 3. TECHNOLOGY AND ARCHITECTURE

The project uses a MERN-oriented architecture with server rendering for
SEO.

## Current reported stack

**Frontend** - React 19 - TypeScript - Vite - React Router Framework
Mode / SSR - Existing project CSS and design tokens - Three.js / React
Three Fiber for the lightweight 3D hero - Motion and selected animation
utilities where already implemented

**Backend** - Node.js - Express - TypeScript - MongoDB - Mongoose

## Local development addresses previously reported

  Service          Address
  ---------------- ----------------------------------------
  Frontend         `http://localhost:5173`
  Backend API      `http://127.0.0.1:4000`
  MongoDB          `mongodb://127.0.0.1:27017/pillow`
  Admin entry      `http://localhost:5173/admin`
  Admin products   `http://localhost:5173/admin/products`
  Public shop      `http://localhost:5173/shop`

These are local development values, not production URLs. Inspect current
`.env`, `.env.example`, package scripts and running ports before relying
on them.

## Important localhost networking lesson

A previous admin connectivity problem occurred when `localhost` resolved
to IPv6 `::1`, while Express was listening on IPv4 `0.0.0.0:4000`.
During diagnosis, `http://127.0.0.1:4000` worked. Do not casually
replace this with `http://localhost:4000` without checking name
resolution and the server bind address.

## Security principles

-   Admin APIs must require authenticated administrator access.
-   Never bypass authentication to make a page appear functional.
-   Never expose passwords, secrets or private environment values in
    frontend bundles or reports.
-   Passwords must be securely hashed.
-   Validate all input on the server, not only in the browser.
-   Validate uploaded file type, size and storage destination.
-   Protect file paths against traversal.
-   Do not trust client-provided prices or stock during checkout.
-   Never store sensitive payment-card data in localStorage.
-   Do not claim payment integration until a provider has been selected,
    configured and tested.
-   Use rate limiting and secure session handling for sensitive
    operations.
-   Important admin actions should eventually have audit logs.

# 4. STOREFRONT WORK COMPLETED SO FAR

## Homepage

Reported implemented: - Announcement bar - Premium Pillow
header/navigation - Editorial hero and calls to action - Existing
lightweight 3D pillow hero - Featured categories - Featured products
from the real products API - Brand story section - Lifestyle
imagery/gallery - Newsletter frontend UI - Footer - Responsive styling
and design tokens - Scroll reveal animations

Newsletter is frontend-only unless a real subscription
backend/integration is later implemented. Do not claim subscriptions are
stored.

## 3D hero and motion

The existing 3D hero must be preserved. Reported protections: - Lazy
loading - IntersectionObserver-based loading/visibility - WebGL error
boundary/fallback - Reduced-motion support - Static fallback for
smaller/low-power screens - Lightweight procedural pillow scene and
restrained lighting - Responsive behavior

The owner requested a more visible animated 3D hero and later confirmed
that the design improved.

## Organic wave transition

An organic wave transition between the hero and next section exists and
must be preserved.

Reported design: - Warm Cashmere `#EAE0D5` - Toasted Almond `#C6B49E`
hairline accent - Raw Cotton Cream `#FAF7F2` base - Full width,
responsive height and SVG preserveAspectRatio behavior

Do not remove or redesign this transition during unrelated admin work.

## Shop/catalogue

Reported features: - Shop page connected to the real products API -
Product cards - Category browsing - Search - Sorting - Pagination -
Product count - Empty/error states - Responsive product grid - Product
image display - Sale-price presentation only when real sale data exists

The owner specifically wanted real products in the main Shop listing,
not a separate preview section. A previous preview section was removed
so the main Shop grid uses API products.

## Product detail page

Reported features: - Product detail route - Breadcrumbs - Product image
gallery and thumbnails - Sale badge only when a real sale price exists -
Variant selection when variants are available - Quantity control -
Conditional product information sections - Incomplete product purchase
controls hidden

Cart and checkout are not confirmed as fully implemented. A previous
product page displayed a message that checkout was coming soon. Do not
claim the full buying flow works until implemented and tested
end-to-end.

# 5. CURRENT DATABASE CATALOGUE

Five catalogue records were imported into local MongoDB using a
repeatable seed process.

  ----------------------------------------------------------------------------------------------------
  Product                 Known image path                                     Known state
  ----------------------- ---------------------------------------------------- -----------------------
  Bedsheet                `/images/optimized/bedsheet-product-shot.webp`       Incomplete details /
                                                                               Coming Soon

  Pillow Cover            `/images/optimized/pillow-cover-product-shot.webp`   Incomplete details /
                                                                               Coming Soon

  Pillow                  `/images/optimized/pillow-product-shot.webp`         Incomplete details /
                                                                               Coming Soon

  Stacked White Pillows   `/images/stacked-white-pillows.jpg`                  Incomplete details /
                                                                               Coming Soon

  White Pillow            `/images/white-pillow-yellow-backdrop.jpg`           Incomplete details /
                                                                               Coming Soon
  ----------------------------------------------------------------------------------------------------

Important: - These five products were confirmed in the local
database/API in previous reports. - No prices or product specifications
were invented during import. - They were created with
incomplete/coming-soon product details. - They must remain
non-purchasable until verified product information is entered. - The
import script was designed to be repeatable and avoid overwriting
existing records. - Do not casually delete, duplicate or overwrite these
five records.

Only enter facts supplied or verified by the owner. Never invent prices,
sale prices, fabric composition, dimensions, sizes, colours, stock,
certifications, delivery promises, warranties, reviews, ratings or
performance claims. Unknown values should remain unset or incomplete.

# 6. ADMIN PANEL --- THE OWNER'S STORE CONTROL ROOM

The Admin Panel should let the owner manage the store without coding.
Desired visual direction is based on the owner's reference: dark
espresso sidebar, cream workspace, clean summary cards, product tables
and clear actions.

## Long-term desired navigation

1.  Dashboard
2.  Products & Inventory
3.  Orders
4.  Customers
5.  Categories / Collections
6.  Discounts / Coupons
7.  Storefront / Content
8.  Reviews
9.  Analytics / Reports
10. Staff / Roles
11. Settings
12. Logout

Not all modules are implemented. Never show a module as operational
unless its real functionality exists. Future modules may be labelled
"Coming soon" or hidden.

## Latest screenshot-confirmed dashboard layout

The owner's latest screenshot showed: - Public storefront header - Dark
espresso admin sidebar - Pillow Admin Portal branding - Dashboard
navigation - Products & Inventory with count 5 - Storefront navigation -
Administrator session indicator - Dashboard heading and search - System
operational indicator - Create Product action - Session Protected
notice - Four summary cards - Products & Inventory table - Category
Breakdown - Storefront Links - Storefront footer

The screenshot showed: - Total Products: 5 - Active Catalogue: 5 -
Inventory Tracked: --- (stock quantities not set) - Purchase-Ready: 0% -
Categories: Bedsheets 1, Pillows 3, Pillow Covers 1

Dashboard values must come from real database records. "Active
Catalogue" must remain distinct from product completeness. A product can
be active/visible in the catalogue but still be "Coming Soon" and
non-purchasable.

## Admin module A --- Dashboard

Desired accurate summaries: - Total Products - Active Catalogue - Draft
Products - Archived Products - Inventory Tracked - Low Stock - Out of
Stock - Purchase-Ready - Category Breakdown - Storefront shortcuts

Do not invent revenue, sales, orders, customer counts, conversion rates
or reviews. Those cards should appear only when real underlying data
exists.

"Purchase-Ready" must be derived from verified product completeness and
purchasability rules. Active status alone must not make a product
purchase-ready.

## Admin module B --- Products & Inventory

This is the current priority and has received the most implementation
work.

### Product list

The owner should be able to: - View all products - Search by product
name or slug - Filter by category - Filter by status: All, Active,
Draft, Archived - View product image, name, slug and category - View
actual price or "Not set" - View catalogue status - View actual stock or
"Not set" - Edit a product - Archive/delete with confirmation - Navigate
pages if pagination is needed

### Create Product fields

**Basic details** - Product name - Product URL slug - Category -
Catalogue status - Product details status (complete or coming soon) -
Description

**Images** - Multiple product images - Upload from computer - Drag and
drop - Image preview - Primary image selection - Optional alt text -
Remove image - Existing project asset presets - WebP, JPEG/JPG and PNG -
Maximum 5 MB per image (reported implementation)

**Pricing** - Regular price - Optional sale price - Currency (ISO 4217,
e.g. PKR)

**Options and inventory** - Sizes - Colours - Stock quantity

**Specifications and care** - Materials and optional percentages -
Dimensions: unit, length, width and height - Care instructions

Required fields must be validated. Unknown values must remain blank.

### Edit Product

-   Load selected product's current values.
-   Preserve unchanged fields and images.
-   Allow image additions/removals.
-   Allow primary image selection.
-   Save changes to the real backend/database.
-   Show clear success/error feedback.

### Archive/delete

-   Show confirmation before action.
-   Reported implementation archives a product from the active catalogue
    through the existing delete endpoint.
-   Explain the behavior to the owner; do not silently hard-delete
    important catalogue data.

### Inventory

-   Show actual stock only.
-   Support In Stock, Low Stock and Out of Stock states.
-   Support stock updates.
-   Unknown stock should show "Not set", not zero.
-   Do not invent stock.
-   Low-stock threshold should be configurable or documented; do not
    silently invent a business threshold.

### Publication and purchase readiness

Keep these concepts separate: - Catalogue status: Active / Draft /
Archived - Details status: Complete / Coming Soon - Purchase readiness:
derived from verified required fields

An Active product with incomplete details must not automatically become
purchasable. Draft and archived products should not appear as normal
purchasable public products. The storefront must enforce the same rules
as the admin.

# 7. PRODUCT IMAGE UPLOAD UX

The owner found the old native file input too small and the manual
image-path textarea confusing.

Desired owner experience: 1. Prominent drag-and-drop upload area. 2.
Clearly visible "Choose Images" button. 3. Explanation of supported
formats and file size. 4. Preview thumbnails after selection. 5. Visible
Primary badge. 6. Set Primary action for other images. 7. Optional Alt
Text for each image. 8. Remove action. 9. Visual project asset presets.
10. Existing images visible in Edit mode. 11. Upload progress and
validation errors. 12. No manual filesystem path or URL typing.

## What an image path means

A path such as:

`/images/optimized/pillow-product-shot.webp`

is an internal web address the website uses to locate an image. The
normal owner workflow should be: - Choose an image from the computer. -
The application uploads it to configured server storage. - The server
returns/records the generated web path. - The product record stores that
path. - The Shop/Product page uses it to display the image.

The owner should not type or edit paths.

## Latest reported implementation

Copilot reported: - Drag-and-drop upload zone. - Prominent Choose Images
button. - WebP/JPEG/PNG validation and 5 MB limit. - Thumbnail
previews. - Primary badge and Set Primary action. - Optional alt text. -
Remove action. - Visual project asset presets. - Manual "Selected image
paths" textarea removed. - Hidden form values synchronize selected paths
and upload data. - Existing server upload architecture reused. - Path
traversal protection added to image path parsing. - Redundant topbar
toggle state/action issue addressed.

Reported storage location: `client/public/images/uploads/`. Verify the
actual current implementation and runtime path before changing it.

**Verification gap:** Automated tests, typechecks and build passed in
the last report, but actual browser upload, disk save, preview,
edit-mode preservation and final Shop rendering still require direct
browser/API verification. Do not call upload production-verified until
those steps pass.

# 8. CURRENT ADMIN IMPLEMENTATION STATUS

## Reported implemented

-   Admin dashboard and products route.
-   Admin authentication/session-protected API access.
-   Admin product list and summary data.
-   Create Product form.
-   Edit Product form.
-   Product archive/delete confirmation.
-   Search by product name/slug.
-   Category and status filters.
-   Product details fields.
-   Pricing fields.
-   Sizes, colours, material and dimensions.
-   Care instructions.
-   Stock quantity editing.
-   Image upload and preset-selection UX.
-   Dashboard cards and category breakdown from database data.
-   Storefront links.
-   Server-side image path validation improvement.

## Browser evidence received

The owner supplied a screenshot showing the authenticated admin
dashboard, five products, category breakdown and storefront links.
Another screenshot showed the Create Product form with product fields
and the original image input/path textarea.

After that screenshot, the owner requested a better image upload
experience. Copilot reported implementing drag/drop, previews and
removal of the manual path textarea. The updated upload UI still needs
screenshot and real upload verification.

The earlier Create Product screenshot was very long and appeared to show
repeated product-table/action areas below the form. Copilot reported
addressing redundant topbar toggle state. Verify that only one form and
one product table appear.

## Latest automated checks reported after image UI changes

  Check                          Last reported result
  ---------------------------- ----------------------
  Client typecheck                             Passed
  Client unit tests                         85 passed
  Client production build                      Passed
  Server typecheck                             Passed
  Server tests                              60 passed
  Optional integration tests                4 skipped
  Git commit/push                                None

These are the latest reported results, not a guarantee that the current
workspace still has the same state. Rerun after future edits.

## API checks previously reported

-   `http://127.0.0.1:4000/api/health/ready` → HTTP 200 when backend was
    running.
-   `http://127.0.0.1:4000/api/admin/access` → HTTP 401 when
    unauthenticated; expected.
-   `http://127.0.0.1:4000/api/admin/products?page=1&limit=100` → HTTP
    401 when unauthenticated; expected.
-   `http://localhost:5173/admin/products` → HTTP 200; SSR response
    showed Administrator sign-in when unauthenticated.
-   `/admin` redirects to `/admin/products`.

A later owner screenshot showed the authenticated dashboard. Do not
confuse expected unauthenticated HTTP 401 responses with a backend
failure.

## Git status

Recent reports explicitly said no commit or push was made. Run
`git status` before future changes. Preserve uncommitted work. Do not
commit or push unless the owner explicitly asks.

# 9. WHAT IS STILL LEFT IN THE ADMIN PANEL

## Priority 1 --- Finish and verify Products & Inventory

Complete this before unrelated modules: - Verify real image upload in
browser. - Verify files save to intended storage. - Verify returned
image paths load. - Verify images remain after refresh. - Verify Edit
mode loads existing images. - Verify
adding/removing/reordering/primary-image behavior. - Verify Alt Text
persists. - Verify Create Product saves to MongoDB. - Verify Edit
Product updates MongoDB. - Verify archive/delete confirmation and list
state. - Verify stock update persists and recalculates status. - Verify
search and filters against real API data. - Verify active/draft/archived
behavior in public Shop. - Verify incomplete products remain
non-purchasable. - Verify no duplicate form/table/action area. - Test
desktop, tablet and mobile. - Check accessibility and keyboard
operation. - Verify success/error messages. - Run full client/server
tests, typechecks and production build.

## Priority 2 --- Category / Collection Management

Owner should be able to create/edit categories, slug, description,
image, visibility and ordering; assign products; and safely handle
categories that still contain products. Initial categories: Bedsheets,
Pillows, Pillow Covers.

## Priority 3 --- Orders

Only after cart/checkout exist: - View/search/filter orders. - View
customer and delivery details with privacy controls. - View line items
and quantities. - Keep payment state separate from fulfilment state. -
Update lifecycle: pending, confirmed, processing, dispatched, delivered,
cancelled, returned/refunded where supported. - Store tracking details
only when available. - Never claim payment received unless verified. -
Preserve order history/audit trail.

## Priority 4 --- Customers

-   Customer list and search.
-   Customer profile and order history.
-   Accurate contact information from real records.
-   Privacy-aware access.
-   No fake customer data.

## Priority 5 --- Discounts / Coupons

-   Create/edit coupon codes.
-   Fixed or percentage discounts where supported.
-   Validity dates and usage limits.
-   Minimum order rules.
-   Active/expired state.
-   Server-side checkout validation.
-   Document stacking/abuse rules.

## Priority 6 --- Storefront / Content Management

Eventually manage homepage banners/editorial content, featured
categories/products, About, FAQs, contact details, shipping policy,
returns/refunds policy, care guide and blog/journal. All claims and
policies must be supplied and approved by the owner.

## Priority 7 --- Reviews Moderation

Only real customer-submitted reviews. Approve/hide/report; no fake
seeded reviews or invented ratings.

## Priority 8 --- Analytics / Reports

Only after real orders and sales exist: revenue, orders, average order
value, best sellers, inventory reports, date filters, CSV export,
refund/cancellation reports. No fabricated metrics.

## Priority 9 --- Staff Accounts / Roles

Owner/admin/staff roles, least-privilege permissions, secure
invitations/account creation, session revocation and audit of sensitive
changes. Never expose admin account creation publicly.

## Priority 10 --- Store Settings

Store branding, verified contact details, delivery charges/zones, return
rules, tax settings where applicable, currency, payment settings,
notifications and policies.

# 10. COMPLETE STORE DEVELOPMENT ROADMAP

The master plan defines these phases. Status reflects available reports
and must be reconfirmed from the repository.

  ---------------------------------------------------------------------------------------
  Phase                   Scope                   Current status
  ----------------------- ----------------------- ---------------------------------------
  0                       Project setup and       Reported established
                          architecture            

  1                       Brand design system and Substantially implemented; continue QA
                          storefront shell        

  2                       Homepage and 3D hero    Implemented; continue
                                                  performance/visual QA

  3                       Product catalogue       Baseline implemented; verify filters
                                                  and real behavior

  4                       Backend and database    Core product API/database implemented;
                                                  continue validation

  5                       Authentication and      Foundations implemented; Products &
                          admin                   Inventory verification remains

  6                       Cart, checkout and      Not confirmed complete; future major
                          orders                  phase

  7                       Content and trust       Some storefront sections exist;
                                                  policy/contact/FAQ/blog need completion
                                                  and verified content

  8                       SEO and OpenSEO audit   Not confirmed complete

  9                       Quality, security and   Ongoing; requires full
                          performance             responsive/accessibility/security/E2E
                                                  audit

  10                      Deployment and business Not confirmed complete
                          growth                  
  ---------------------------------------------------------------------------------------

## Required public storefront pages

-   Home
-   Shop / all products
-   Product categories
-   Product details
-   Search results
-   About
-   Contact and support
-   FAQs
-   Shipping policy
-   Returns/refunds policy
-   Blog / home-living journal
-   Cart
-   Checkout
-   Order confirmation
-   Customer account
-   Customer order history

A route existing does not mean a page is complete. It needs real
content, correct behavior, responsive layout and appropriate tests.

# 11. CART, CHECKOUT, PAYMENTS AND PAKISTAN

Future buying flow: - Server-validated product prices and stock. - Cart
persistence. - Variant validation. - Delivery rules. - Checkout form. -
Order creation. - Order confirmation. - Customer order history. - Secure
payment integration or a clearly supported alternative payment method.

Research current Pakistan provider availability and eligibility before
choosing a payment provider. Do not assume a provider supports this
business or region. Do not store card data. Never display "paid" based
only on client-side success.

# 12. SEO, PERFORMANCE, ACCESSIBILITY AND SECURITY

## SEO

-   SSR or reliable prerendering for important public routes.
-   Unique page titles and meta descriptions.
-   Canonical URLs.
-   XML sitemap and robots.txt.
-   Valid structured data for real product/business facts.
-   Image alt text and optimized images.
-   Internal linking.
-   Search Console setup.
-   OpenSEO audit during SEO phase.

Never invent review/rating schema, stock, price, delivery or brand
claims.

## Performance

-   Optimized modern image formats.
-   Responsive image sizes.
-   Lazy loading below the fold.
-   Lazy-loaded 3D hero.
-   Static fallback for low-power devices.
-   Avoid layout shift.
-   Avoid unnecessary dependencies.
-   Measure before optimizing.
-   Respect 4 GB RAM development constraint.

## Accessibility

-   Semantic HTML.
-   Keyboard navigation and visible focus.
-   Accessible dialogs and confirmations.
-   Labels for every input.
-   Helpful validation messages.
-   Alt text.
-   Reduced motion.
-   Readable contrast and zoom.

## Security

-   Server-side validation.
-   Secure authentication and role checks.
-   Rate limiting for sensitive routes.
-   Secure cookie/session settings.
-   Safe image upload and path handling.
-   No secrets in client bundle.
-   No unsafe file paths.
-   No fake API success.
-   Audit logs for important admin actions as the system grows.

# 13. HOW THE OWNER SHOULD USE THE ADMIN PANEL

## Add a product

1.  Sign in to Admin.
2.  Open Products & Inventory.
3.  Click Create Product.
4.  Enter the real product name.
5.  Select category.
6.  Enter verified description.
7.  Click Choose Images or drag files into the upload area.
8.  Review thumbnails.
9.  Choose primary image.
10. Add optional alt text.
11. Enter only verified price, size, colour, material and dimensions.
12. Enter stock only if actual quantity is known.
13. Keep Draft until details are ready.
14. Save.
15. Review in Admin.
16. When all required information is verified, set product
    Active/complete according to app publication rules.
17. Check public Shop and product detail page.

## Edit a product

1.  Find product using search/filter.
2.  Click Edit.
3.  Confirm existing values loaded.
4.  Change only required fields.
5.  Keep or replace images.
6.  Save.
7.  Verify in Admin and public Shop.

## Update stock

1.  Find product.
2.  Use stock adjustment control.
3.  Enter actual physical available quantity.
4.  Save.
5.  Verify quantity and status.

## Archive a product

1.  Find product.
2.  Click Delete/Archive.
3.  Read confirmation.
4.  Confirm only if it should leave active catalogue.
5.  Verify archived state.

The UI should use clear non-technical labels. The owner should not need
to type an image path, call an API or edit database records manually.

# 14. WORKING RULES FOR EVERY FUTURE AI CODING ASSISTANT

## Communication

-   Speak in simple Roman Urdu.
-   Keep code, filenames and technical terms in English.
-   Explain important decisions simply.
-   Give one practical task at a time.
-   Be concise but include important risks.
-   Avoid huge code dumps unless requested.

## Before editing

1.  Inspect repository structure.
2.  Read README, AGENTS.md if present, package scripts and relevant
    docs.
3.  Read exact files to be changed.
4.  Run `git status` and inspect existing diffs.
5.  Check routes, APIs, schemas and tests.
6.  Confirm running services.
7.  Understand current implementation before replacing anything.

## During implementation

-   Reuse existing architecture and working features.
-   Avoid duplicate APIs or duplicate UI state.
-   Do not redesign unrelated pages.
-   Do not break homepage, 3D hero, organic wave, Shop or product
    details.
-   Avoid unnecessary dependencies.
-   Do not invent product/business data.
-   Do not use mock data as proof of integration.
-   Do not weaken security to make tests pass.
-   Do not modify/delete the five original products without an explicit
    reason and approval.

## After implementation

1.  Run focused tests.
2.  Run client typecheck.
3.  Run server typecheck.
4.  Run client tests.
5.  Run server tests.
6.  Run production build.
7.  Run `git diff --check`.
8.  Verify actual API responses.
9.  Verify browser UI at desktop and mobile widths.
10. Test real database persistence for data features.
11. Report exactly what was and was not verified.
12. List changed files.
13. Mention skipped tests and why.
14. Do not commit or push unless explicitly requested.

## Required coding-agent final report

-   Task completed
-   Root cause, if fixing a bug
-   Features implemented
-   Files changed
-   API/database verification
-   Browser verification
-   Client tests/typecheck/build
-   Server tests/typecheck
-   Known limitations
-   Next recommended task
-   Confirmation unrelated areas were not changed
-   Git commit/push status

# 15. IMMEDIATE NEXT TASK --- DO NOT SKIP

**Immediate priority: verify Product Images and Products & Inventory in
a real browser.**

Latest Copilot report says upload UX was implemented and automated
checks passed. Actual browser upload and persistence still need
confirmation.

Perform in order: 1. Open `http://localhost:5173/admin/products`. 2.
Confirm authenticated admin session. 3. Open Create Product. 4. Confirm
only one form and no duplicated product table/actions. 5. Confirm Choose
Images is obvious and clickable. 6. Select a real local WebP/JPG/PNG
file below 5 MB. 7. Confirm thumbnail preview. 8. Confirm Primary badge
and Set Primary. 9. Confirm Alt Text and Remove. 10. Save a safe test
product in local development DB or isolated test DB. 11. Confirm product
record and image path persist after refresh. 12. Confirm image URL
returns successfully and displays. 13. Confirm Edit mode loads the saved
image. 14. Confirm incomplete details do not make the product
purchasable. 15. Confirm public Shop behavior matches product status.
16. Clean up only the test record created for this verification; never
remove the five original products. 17. Run relevant checks.

Do not start Orders, Customers or Analytics until Products & Inventory
is genuinely verified.

# 16. NEXT ADMIN DEVELOPMENT ORDER

After Products & Inventory is fully verified: 1. Category / Collection
Management 2. Storefront content management 3. Store settings and
verified policies 4. Cart and checkout foundation 5. Orders management
6. Customer management 7. Discounts / coupons 8. Reviews moderation 9.
Analytics and CSV reports 10. Staff roles and audit logs

Adjust only when dependencies require it. Do not build fake dashboard
modules before underlying data and APIs exist.

# 17. NEW AI CHAT / CODING AGENT HANDOFF PROMPT

Copy this when starting with a new AI assistant or coding agent:

------------------------------------------------------------------------

You are continuing the existing **Pillow --- Premium Home & Living
Store** project.

First read this entire file:
`PILLOW_PROJECT_STATUS_AND_ADMIN_HANDOFF.md`.

Also read `Pillow_Project_Master_Plan_and_3D_Guide.md` and the original
3D setup PDF if available.

The local project is expected at `C:\project\pillow-store`, but verify
the actual workspace.

This is a premium home-textile MERN e-commerce platform for bedsheets,
pillows and pillow covers, with future manufacturing ambitions.

Communicate in simple Roman Urdu. Keep code and technical terms in
English. Work one practical task at a time.

The public storefront already has a premium homepage, responsive shell,
Shop catalogue, product details and a lightweight 3D hero. Preserve the
homepage, 3D hero, organic wave, Shop and existing product data unless
the task explicitly requires a change.

The Admin Panel is the current focus. It has an authenticated dashboard
and Products & Inventory implementation. Five existing products are in
local MongoDB. Their details are incomplete, and they must not become
purchasable until verified data is entered.

The latest reported admin features include create/edit/archive,
search/filter, pricing and product details, stock editing, image upload
with drag/drop, previews, primary-image selection, alt text, remove
actions and visual asset presets. Automated tests/typechecks/build were
reported passing, but the latest real image-upload browser flow still
needs verification.

Your first task is NOT to add a new module. Inspect the repository, Git
status and running services, then verify Product Images upload and
Products & Inventory end-to-end. Do not delete or alter the five
original catalogue products.

Never invent prices, specifications, materials, stock, reviews, delivery
claims or business facts. Do not use mock data as proof of real
integration. Do not bypass authentication. Do not commit or push without
explicit permission.

Before editing, inspect exact files and current architecture. After
editing, run tests, typechecks, production build, API checks and real
browser verification. Report changed files and clearly separate
automated checks from actual browser/database verification.

Follow this report and the master plan as project source of truth. If
anything conflicts with the actual repository, explain the discrepancy
and ask only when an important business or technical decision is
genuinely unclear.

------------------------------------------------------------------------

# 18. FINAL PROJECT GOAL

The final goal is a complete, secure, responsive, SEO-friendly,
production-quality Pillow e-commerce business.

**Customer experience** - Discover bedsheets, pillows and pillow
covers. - Search, filter and compare accurate products. - View detailed
product information and images. - Select available variants. - Add
products to cart. - Complete checkout using a verified payment/delivery
flow. - Receive order confirmation. - Access account and order history.

**Owner experience** - Securely sign in to Admin. - Manage products,
images, categories and inventory. - Manage orders and customers. -
Manage discounts and content. - Moderate real reviews. - View accurate
reports. - Manage store settings and staff access. - Prepare for future
manufacturing workflows.

The website must be premium, consistent with Pillow branding, fast on
ordinary devices, responsive, accessible, secure, SEO-friendly, based on
real business data and tested before each milestone is considered
complete.

**Do not treat the project as finished when the UI merely looks
complete. It is finished only when real data, APIs, browser behavior,
security, mobile experience and the business workflow have been
verified.**
