# Finance Tracker — AI-Powered Personal Finance Management Platform

> A production-ready full-stack personal finance management platform built with Angular 20, Express.js, TypeScript, and MongoDB.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-20+-green.svg)
![Angular](https://img.shields.io/badge/angular-20-red.svg)
![TypeScript](https://img.shields.io/badge/typescript-5.4-blue.svg)

---

## Features

### Expense Management
- Add, edit, delete expenses with soft delete support
- Multi-category tagging with 12 built-in categories
- Recurring expense tracking (daily/weekly/monthly/yearly)
- Filter by category, date, payment method, and search
- Payment method tracking (Cash, UPI, Credit/Debit Card, Bank Transfer)

### Income Tracking
- Multiple income sources (Salary, Freelance, Investment, Rental, Business)
- Recurring income support
- Monthly income analytics

### Budget Planning
- Category-wise monthly budgets
- Real-time utilization tracking
- Smart alerts at configurable thresholds (default 80%)
- Over-budget warnings

### Savings Goals
- Create and track savings goals with deadlines
- Contribution tracking with progress visualization
- Projected completion dates
- Goal completion notifications

### Subscription Tracker
- Track recurring subscriptions (Netflix, Spotify, AWS, etc.)
- Upcoming renewal reminders (30-day window)
- Monthly subscription cost normalization
- Active/inactive toggle

### Advanced Analytics
- Financial health score (A–F grading)
- Spending trends (7d, 30d, 90d, 1y)
- Cash flow analysis (income vs expenses)
- Category breakdown with percentages
- Monthly comparison charts

### Reports & Export
- Monthly and yearly financial reports
- CSV export (expenses, income, or all)
- Category breakdowns
- Year-over-year comparison

### Notifications
- Budget alerts
- Subscription renewal reminders
- Goal completion notifications
- Overspending warnings

---

## Architecture

```
finance-tracker/
├── server/                     # Express.js Backend
│   └── src/
│       ├── config/             # Database, env, logger
│       ├── modules/            # Feature modules (10 modules)
│       │   ├── auth/           # JWT authentication
│       │   ├── users/          # User management
│       │   ├── expenses/       # Expense CRUD + analytics
│       │   ├── income/         # Income tracking
│       │   ├── budgets/        # Budget planning
│       │   ├── goals/          # Savings goals
│       │   ├── subscriptions/  # Subscription management
│       │   ├── analytics/      # Dashboard + financial score
│       │   ├── reports/        # Report generation + CSV export
│       │   └── notifications/  # In-app notifications
│       ├── middleware/         # Auth, error, rate-limit, validation
│       ├── types/              # Shared TypeScript types
│       ├── constants/          # Enums, categories, error codes
│       └── utils/              # JWT, pagination, dates, API response
│
├── client/                     # Angular 20 Frontend
│   └── src/app/
│       ├── core/               # Guards, interceptors, services
│       ├── shared/             # Reusable components, pipes, types
│       ├── layout/             # Sidebar, navbar, main layout
│       └── features/           # Feature pages
│           ├── auth/           # Login, register, forgot password
│           ├── dashboard/      # Overview with charts
│           ├── expenses/       # Expense list + form
│           ├── income/         # Income list + form
│           ├── budgets/        # Budget management
│           ├── goals/          # Savings goals
│           ├── subscriptions/  # Subscription tracker
│           ├── analytics/      # Advanced analytics
│           ├── reports/        # Reports + export
│           └── settings/       # Profile + preferences
│
├── docker-compose.yml          # Production Docker setup
├── docker-compose.dev.yml      # Development Docker setup
└── README.md
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Angular 20, TypeScript, Tailwind CSS, Chart.js |
| State Management | Angular Signals, RxJS |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, Mongoose |
| Authentication | JWT (access + refresh tokens), bcrypt |
| Validation | Zod |
| Logging | Winston |
| Security | Helmet, CORS, Rate Limiting |
| DevOps | Docker, Docker Compose, Nginx |

---

## Quick Start

### Prerequisites

- Node.js 20+
- MongoDB 7.0+ (local or Atlas)
- npm 10+

### 1. Clone and Install

```bash
git clone <repository-url>
cd finance-tracker

# Install backend dependencies
cd server && npm install

# Install frontend dependencies
cd ../client && npm install
```

### 2. Configure Environment

```bash
# Copy backend env template
cp server/.env.example server/.env

# Edit server/.env with your values
# At minimum, set MONGO_URI and JWT secrets
```

### 3. Start Development Servers

```bash
# Terminal 1: Start backend
cd server && npm run dev

# Terminal 2: Start frontend
cd client && npm start
```

- **Frontend**: http://localhost:4200
- **Backend API**: http://localhost:3000/api
- **Health Check**: http://localhost:3000/health — returns `200` when the API and its MongoDB connection are healthy, and `503` (`{ status: "degraded" }`) when the database is unreachable, so load balancers and container orchestrators stop routing to an unhealthy instance.

### 4. Seed demo data (optional)

Provision a demo account pre-filled with a few months of realistic data (income, categorised expenses, current-month budgets, savings goals and subscriptions):

```bash
cd server && npm run seed          # uses $MONGO_URI, defaults to local Mongo
```

The script is **idempotent** — it find-or-creates the demo user and replaces only that user's data, so it is safe to re-run and never touches other accounts.

```
Demo login → demo@financetracker.app / Demo1234
```

In a Docker deployment, run it inside the backend container after the stack is up:

```bash
docker compose exec backend npm run seed:prod
```

---

## Docker Deployment

### Production

```bash
# Create .env file with production secrets
cat > .env << EOF
JWT_SECRET=your-production-jwt-secret-minimum-32-chars
JWT_REFRESH_SECRET=your-production-refresh-secret-minimum-32-chars
CLIENT_URL=https://your-domain.com
EOF

# Build and start all services
docker compose up -d

# View logs
docker compose logs -f

# Stop
docker compose down
```

Services started:
- Frontend: http://localhost:4200 (Nginx)
- Backend: http://localhost:3000
- MongoDB: localhost:27017

### Development with Docker

```bash
docker compose -f docker-compose.dev.yml up -d
```

---

## API Reference

### Authentication
```
POST   /api/auth/register        Register new user
POST   /api/auth/login           Login + receive tokens
POST   /api/auth/logout          Logout (requires auth)
POST   /api/auth/refresh         Refresh access token
POST   /api/auth/forgot-password Request password reset
POST   /api/auth/reset-password  Reset with token
GET    /api/auth/me              Get current user
```

### Expenses
```
GET    /api/expenses             List (paginated, filterable)
POST   /api/expenses             Create expense
GET    /api/expenses/:id         Get by ID
PATCH  /api/expenses/:id         Update expense
DELETE /api/expenses/:id         Soft delete
GET    /api/expenses/analytics   Category breakdown + trends
```

### Income
```
GET    /api/income               List income entries
POST   /api/income               Create income
PATCH  /api/income/:id           Update
DELETE /api/income/:id           Delete
GET    /api/income/analytics/summary  Monthly summary
```

### Budgets
```
GET    /api/budgets              List budgets
POST   /api/budgets              Create budget
PATCH  /api/budgets/:id          Update budget
DELETE /api/budgets/:id          Delete budget
GET    /api/budgets/status       Current utilization
```

### Goals
```
GET    /api/goals                List goals
POST   /api/goals                Create goal
PATCH  /api/goals/:id            Update goal
DELETE /api/goals/:id            Delete goal
POST   /api/goals/:id/contribute Add contribution
```

### Subscriptions
```
GET    /api/subscriptions             List subscriptions
POST   /api/subscriptions             Create
PATCH  /api/subscriptions/:id         Update
DELETE /api/subscriptions/:id         Delete
GET    /api/subscriptions/upcoming    Next 30 days
GET    /api/subscriptions/monthly-spend Monthly totals
```

### Analytics
```
GET    /api/analytics/dashboard        Full dashboard data
GET    /api/analytics/spending-trends  Trends (period query)
GET    /api/analytics/cash-flow        Income vs expenses
GET    /api/analytics/financial-score  Health score A-F
```

### Reports
```
GET    /api/reports/monthly     Monthly report
GET    /api/reports/yearly      Yearly report
GET    /api/reports/export      CSV export
```

### Notifications
```
GET    /api/notifications             List notifications
PATCH  /api/notifications/:id/read    Mark read
PATCH  /api/notifications/read-all    Mark all read
DELETE /api/notifications/:id         Delete
```

---

## Security

- **JWT Access Tokens**: 15-minute expiry, RS256-compatible
- **Refresh Tokens**: 7-day expiry, stored in DB, rotated on use
- **Password Hashing**: bcrypt with salt rounds 12
- **Rate Limiting**: 200 req/15min global, 10 req/15min for auth
- **Security Headers**: Helmet.js (CSP, HSTS, XSS protection)
- **Input Validation**: Zod schemas on all endpoints
- **Soft Delete**: Data never permanently deleted (privacy control)

---

## Performance

### Backend
- MongoDB compound indexes on frequent query patterns
- Aggregation pipelines for analytics (no N+1 queries)
- Pagination on all list endpoints (default 20, max 100)
- Compression middleware (gzip)

### Frontend
- Lazy-loaded route modules (code splitting)
- Angular Signals for fine-grained reactivity
- OnPush change detection strategy
- Chart.js canvas rendering (not SVG)

---

## MongoDB Collections

| Collection | Purpose | Key Indexes |
|-----------|---------|-------------|
| users | User accounts | email (unique) |
| expenses | Expense transactions | (userId, transactionDate), (userId, categoryId) |
| incomes | Income entries | (userId, transactionDate) |
| budgets | Monthly budgets | (userId, categoryId, year, month) unique |
| goals | Savings goals | userId |
| subscriptions | Recurring subscriptions | (userId, isActive), nextBillingDate |
| notifications | User notifications | (userId, isRead), (userId, createdAt) |

---

## Development Scripts

### Backend
```bash
npm run dev        # Start with hot reload (ts-node-dev)
npm run build      # Compile TypeScript
npm run start      # Run compiled JS
```

### Frontend
```bash
npm start          # Development server (port 4200)
npm run build      # Production build
npm run build:prod # Optimized production build
```

---

## AI Roadmap

This codebase is architected for seamless AI integration:

- **AI Service Layer**: `server/src/services/ai/` ready for LLM integration
- **Smart Categorization**: Expense titles → auto-categorization via embeddings
- **Spending Predictions**: Time-series ML on historical data
- **Natural Language Queries**: "How much did I spend on food last month?"
- **Financial Advice**: Personalized recommendations based on spending patterns
- **OCR Receipt Scanning**: File upload + vision model parsing
- **Anomaly Detection**: Unusual spending pattern alerts

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

Built with Angular 20, Express.js, and MongoDB.
