# Car Wash System — Server

Express.js REST API for the Car Wash System project. This backend handles service data, booking/payment flow, JWT-protected routes, and admin user management.

> This repository contains the **backend** (Express + MongoDB). The frontend lives in the companion client repository: [car-wash-system-client](https://github.com/riaduldev/car-wash-system-client).

## Project Overview

The Car Wash System backend provides APIs for:

- Public service listing
- Service creation/deletion (role-protected)
- Stripe Checkout session creation
- Stripe webhook processing
- Booking listing and booking status sync (success/cancel verification)
- Admin user listing and role updates
- Signed-in user profile read/update (`/users/me`)

The server verifies Better Auth JWTs (via JWKS from the client app) and loads the user's role from MongoDB before allowing protected actions.

## Live Demo & Repository Links

- **Server repository:** https://github.com/riaduldev/car-wash-system-server
- **Client repository:** https://github.com/riaduldev/car-wash-system-client
- **Live demo:** https://car-wash-system-client.vercel.app

## Key Features

- **Express 5** API with modular route files.
- **MongoDB (native driver)** for application data.
- **JWT verification** using `jose` + Better Auth JWKS.
- **Role-based access control** (`user`, `branchManager`, `admin`).
- **Branch-aware rules** for branch managers (service create/delete scope, booking scope).
- **Stripe Checkout** session creation for bookings.
- **Stripe webhook** endpoint with raw-body signature verification.
- **Payment sync endpoints** for success/cancel flows (handles delayed/missing webhook cases).
- **Consistent API response format** for success and errors.
- Centralized 404 and error handling middleware.

## Technology Stack

- **Node.js** (ESM)
- **Express 5**
- **MongoDB** (`mongodb` driver)
- **jose** (JWT/JWKS verification)
- **Stripe** (Checkout + webhook)
- **CORS**
- **dotenv**

## Installation & Setup Instructions

### Prerequisites

- Node.js 20+ (recommended)
- npm
- MongoDB database (`car-wash-system`, same as client)
- Running client app for Better Auth/JWKS (`BETTER_AUTH_URL`)
- Stripe test secret key (and webhook secret for webhook verification)

### 1. Clone the repository

```bash
git clone https://github.com/riaduldev/car-wash-system-server.git
cd car-wash-system-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root. You can start from `.env.example`:

```bash
cp .env.example .env
```

Then set the real values (see [Environment Variables](#environment-variables-envexample)).

### 4. Run the server

Development (watch mode):

```bash
npm run dev
```

Production/start:

```bash
npm start
```

Default local URL: `http://localhost:5000`

## Environment Variables (`.env.example`)

```env
# Server
PORT=5000

# MongoDB connection string (same database as the Next.js client)
MONGO_DB_URI=mongodb+srv://<user>:<password>@<cluster>/car-wash-system

# Frontend origin allowed by CORS
CLIENT_ORIGIN=http://localhost:3000

# Stripe secret key (server-side only)
STRIPE_SECRET_KEY=sk_test_your_key_here

# Stripe webhook signing secret (stripe listen --forward-to localhost:5000/payments/webhook)
STRIPE_WEBHOOK_SECRET=whsec_your_secret_here

# Better Auth origin (used to fetch the JWT public keys)
BETTER_AUTH_URL=http://localhost:3000
```

| Variable | Description |
|---|---|
| `PORT` | Port the Express server listens on. |
| `MONGO_DB_URI` | MongoDB connection string. |
| `CLIENT_ORIGIN` | Allowed frontend origin for CORS. |
| `STRIPE_SECRET_KEY` | Stripe secret key used by the server. |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (from Stripe CLI/dashboard). |
| `BETTER_AUTH_URL` | Client/Better Auth base URL used to fetch JWKS. |

## Project Structure

```text
src/
├── config/
│   ├── branches.js             # Hardcoded branch list
│   ├── db.js                   # MongoDB connection and collections
│   ├── env.js                  # Environment variable loading
│   └── stripe.js               # Stripe client setup
├── middleware/
│   ├── auth.middleware.js      # JWT verification + role checks
│   └── error.middleware.js     # 404 and error handlers
├── modules/
│   ├── bookings/
│   │   └── bookings.routes.js  # Booking list/detail routes
│   ├── payments/
│   │   ├── payments.helpers.js # Shared payment/booking sync helpers
│   │   ├── payments.routes.js  # Checkout/verify/cancel routes
│   │   ├── payments.service.js # Payment-related service/helper file
│   │   └── payments.webhook.js # Stripe webhook handler
│   ├── services/
│   │   └── services.routes.js  # Service list/create/delete routes
│   └── users/
│       └── users.routes.js     # User admin/profile routes
├── utils/
│   ├── api-error.js            # ApiError class
│   └── response.js             # Shared success response helper
└── index.js                    # App entry point
```

## API Documentation

### Response Format

Success:

```json
{
  "success": true,
  "message": "..."
}
```

Error:

```json
{
  "success": false,
  "message": "..."
}
```

> Success responses may also include a `data` field.

### Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public | Health check |
| `GET` | `/services` | Public | Get all services |
| `POST` | `/services` | JWT (`branchManager`, `admin`) | Create a service (branch manager is forced to own branch) |
| `DELETE` | `/services/:id` | JWT (`branchManager`, `admin`) | Delete a service (branch manager limited to own branch) |
| `POST` | `/payments/create-checkout-session` | JWT | Create pending booking + Stripe Checkout session |
| `POST` | `/payments/verify-session` | JWT | Verify Stripe session and sync booking |
| `POST` | `/payments/cancel-session` | JWT | Mark pending booking as cancelled |
| `POST` | `/payments/webhook` | Stripe signature (raw body) | Handle Stripe webhook events |
| `GET` | `/bookings` | JWT | Get role-scoped bookings |
| `GET` | `/bookings/session/:sessionId` | JWT | Get one booking by Stripe session (permission checked) |
| `GET` | `/users` | JWT (`admin`) | List users |
| `GET` | `/users/me` | JWT | Get signed-in user's profile |
| `PATCH` | `/users/me` | JWT | Update signed-in user's name/email/phone |
| `PATCH` | `/users/:id/role` | JWT (`admin`) | Update a user's role/branch |

## Authentication & Security

- Protected routes require `Authorization: Bearer <JWT>`.
- JWTs are verified using JWKS from `BETTER_AUTH_URL`.
- After token verification, the server loads the user from MongoDB and uses the stored role/branch.
- Role access is enforced with middleware (`verifyToken`, `requireRole`).
- Branch manager actions are scoped (for example service create/delete and booking visibility).
- Stripe webhook uses `express.raw()` and signature verification.
- CORS is restricted to `CLIENT_ORIGIN`.

## Database Structure

MongoDB database: `car-wash-system`

### Application Collections
- `services` — service records (name, branch, image, description, price, duration, features, slots, createdBy, timestamps)
- `bookings` — booking/payment records (user/service/branch/payment status/Stripe IDs/timestamps)

### Better Auth Collections (shared with client)
- `user`
- `session`
- `account`
- `verification`

> The server reads user role/branch data from the Better Auth `user` collection.

## Future Improvements

- Add `PATCH /services/:id` (update service).
- Add stronger request validation for service payloads.
- Add pagination/filtering for bookings/users/services.
- Add automated tests.
- Add rate limiting and production logging/monitoring.

## License & Author

- **License:** ISC (as declared in `package.json`).
- **Author:** [riaduldev](https://github.com/riaduldev)
- **Project:** Car Wash System (Server) — with frontend companion repo [car-wash-system-client](https://github.com/riaduldev/car-wash-system-client)
