# Liquor Owner Mobile App - Build Plan

This plan is designed for a beginner-friendly, step-by-step build of an owner-only liquor store app using:
- Backend: Django + Django REST Framework + SQLite
- Frontend: React Native with Expo
- No Docker, no Postgres

## Phase 1) Backend Setup
Goal: Create a clean Django + DRF project foundation.

Tasks:
- Create and activate a Python virtual environment.
- Install dependencies (`django`, `djangorestframework`, test tools).
- Start Django project and a core app structure.
- Configure settings for local development (SQLite, installed apps, basic DRF settings).
- Set up URL routing and health-check endpoint.
- Create `.env` pattern and `.gitignore` updates for local secrets.

Milestone output:
- Backend server runs locally.
- `/health/` (or similar) endpoint returns success.
- Project structure is committed and understandable.

## Phase 2) Models
Goal: Define the data structure for products, inventory, and sales.

Tasks:
- Design core entities first on paper:
  - Product (name, SKU, category, price, active)
  - Stock/Inventory state (current quantity, reorder level)
  - Sale (timestamp, total amount)
  - SaleItem (sale, product, quantity, unit price at sale time)
  - InventoryAdjustment (reason, quantity delta, timestamp, notes)
- Implement Django models with clear field names and helpful `__str__` methods.
- Add model constraints/validation basics (non-negative prices, reasonable quantities).
- Create and run migrations.
- Register models in Django admin for easy inspection.

Milestone output:
- All core tables exist in SQLite.
- Admin can create/view products, sales, and adjustments.
- Model relationships are working as expected.

## Phase 3) Stock/Sales Service Layer
Goal: Keep inventory and sale logic out of views by using service functions/classes.

Tasks:
- Create a service module for stock operations:
  - increase/decrease stock
  - reject invalid negative stock outcomes
  - create adjustment records
- Create a sales service:
  - validate requested quantities
  - calculate totals safely
  - create sale + sale items in one transaction
  - decrement stock atomically
- Add clear, beginner-readable error messages for business-rule failures.

Milestone output:
- Stock changes and sale creation are handled through service layer only.
- Sale creation updates stock correctly in one transaction.
- Business rules are centralized and reusable.

## Phase 4) API Endpoints
Goal: Expose backend functionality with predictable REST endpoints.

Tasks:
- Create serializers for product, inventory view, sales, and adjustments.
- Build DRF views/viewsets for:
  - Auth (login endpoint/token/session choice)
  - Products (list/create/update/deactivate)
  - Inventory adjustments (create/list)
  - Sales (create/list/detail)
  - Dashboard/report summary endpoints
- Add URL routes with versioned prefix (example: `/api/v1/...`).
- Add basic permissions so only authenticated owner can access APIs.
- Document request/response examples in `docs/`.

Milestone output:
- API endpoints are reachable and return JSON.
- Owner auth is required for protected routes.
- Core CRUD and sale flows are available via API.

## Phase 5) Backend Tests
Goal: Protect core logic and reduce regressions.

Tasks:
- Add model tests for constraints and relationships.
- Add service-layer tests for:
  - valid sale flow
  - insufficient stock failure
  - adjustment behavior
  - transaction safety expectations
- Add API tests for authentication, permissions, and major endpoints.
- Set a simple local test command (`python manage.py test`).

Milestone output:
- Test suite runs successfully locally.
- Critical stock/sale rules are covered by automated tests.
- Regressions are easier to catch before frontend integration.

## Phase 6) Mobile App Setup
Goal: Prepare Expo React Native project to consume backend APIs.

Tasks:
- Initialize Expo app (or clean existing scaffold).
- Set up folder structure (`screens`, `components`, `services`, `navigation`, `store`).
- Configure API client module (base URL, timeout, auth header injection).
- Add environment handling for local backend URL.
- Add navigation library and base navigation container.

Milestone output:
- Mobile app launches in Expo.
- App can call backend health endpoint and display success/failure.
- Navigation shell is ready for feature screens.

## Phase 7) Auth Screen
Goal: Let owner sign in and persist auth state.

Tasks:
- Build login UI (username/email + password, submit button, loading/error states).
- Connect login form to backend auth endpoint.
- Store token/session securely for app restarts.
- Add guarded navigation (unauthenticated -> login; authenticated -> app).
- Add logout flow.

Milestone output:
- Owner can log in successfully from mobile app.
- Auth state persists across app restarts.
- Unauthorized users are blocked from protected screens.

## Phase 8) Dashboard Screen
Goal: Show owner a quick business snapshot on app open.

Tasks:
- Build dashboard layout with key cards (today sales, low stock count, total products).
- Fetch summary data from dashboard API endpoint.
- Show loading, empty, and error states clearly.
- Add simple refresh action.

Milestone output:
- Dashboard displays real backend numbers.
- Owner gets immediate visibility into store status.

## Phase 9) Products Screens
Goal: Manage products from mobile app.

Tasks:
- Build product list screen with search/filter basics.
- Build create/edit product form.
- Support active/inactive toggle instead of hard delete.
- Add field validation and clear form errors.

Milestone output:
- Owner can view, add, and edit products from mobile.
- Product updates reflect immediately after refresh.

## Phase 10) Inventory Adjustment Screen
Goal: Record manual stock changes safely.

Tasks:
- Build screen to select product, choose adjustment type, input quantity, and reason.
- Submit adjustments via API using service-backed backend logic.
- Show before/after stock preview when possible.
- Confirm success and show validation errors from backend.

Milestone output:
- Owner can increase/decrease stock with an audit trail.
- Invalid adjustments are blocked with clear feedback.

## Phase 11) New Sale Screen
Goal: Create sales quickly while protecting stock integrity.

Tasks:
- Build sale composer UI (add multiple products, set quantities, see line totals).
- Calculate subtotal/total on device for UX, but trust backend final calculation.
- Submit sale payload to backend.
- Handle out-of-stock or insufficient-stock errors gracefully.

Milestone output:
- Owner can complete a sale from mobile.
- Backend stock updates correctly after sale.

## Phase 12) Sales History
Goal: Review past sales and inspect sale details.

Tasks:
- Build sales list screen sorted by newest first.
- Add filters (date range/basic search) as beginner-friendly enhancement.
- Build sale detail screen with line items and totals.
- Add pull-to-refresh and pagination/incremental loading if needed.

Milestone output:
- Owner can browse recent and past sales.
- Sale details are clearly visible and consistent with backend data.

## Phase 13) Reports Screen
Goal: Provide simple insights useful for day-to-day decisions.

Tasks:
- Build reports UI with selectable period (today/week/month/custom later).
- Show core metrics:
  - total revenue
  - sales count
  - top-selling products
  - low-stock items
- Add chart/table presentation with readable labels.
- Ensure numbers come from backend report endpoints.

Milestone output:
- Owner can view practical sales and inventory insights.
- Reports are accurate and match transaction history.

## Phase 14) Polish/Security/Deployment Prep
Goal: Make the app safer, more stable, and ready for handoff/release prep.

Tasks:
- Backend hardening:
  - tighten DRF permissions
  - validate all input paths
  - review error responses for sensitive data leaks
- Mobile polish:
  - improve loading/empty/error states
  - unify spacing/typography/colors
  - test common device sizes
- Performance checks:
  - reduce unnecessary API calls
  - add basic pagination where needed
- Operational readiness:
  - write `README` run steps for backend/mobile
  - define manual QA checklist
  - prepare `.env.example` files and secret handling notes

Milestone output:
- App is stable for daily owner usage.
- Security basics are in place for an owner-only product.
- Team has clear runbook for local setup and next deployment steps.

## Suggested Phase Gate Rule
Before moving to the next phase, confirm:
- current phase milestone output is demonstrably complete
- key errors are handled (not just happy path)
- changes are committed with clear messages

This keeps progress steady and avoids late-stage rework.
