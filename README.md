# Loadline

Centralized team workload and task management. Every person has a load line: their real capacity for each day, after leave and holidays. Loadline draws everything committed to them against it, so overload is visible before work is assigned.

- Product specification, market scan and user flows: [docs/SPEC.md](docs/SPEC.md)
- Product context: [PRODUCT.md](PRODUCT.md)
- Design system: [DESIGN.md](DESIGN.md)

## Run it

```bash
npm install
cp .env.example .env        # then set SESSION_SECRET (openssl rand -hex 32)
npm run db:reset            # creates the SQLite database and seeds the demo organization
npm run dev
```

Open http://localhost:3000. With `DEMO_MODE="true"` the sign-in page offers one-click sign-in for each role in the demo organization (Meridian Learning, synthetic data).

The seed anchors every date on today, so run `npm run db:reset` again on the day of a demo. To demo on a weekend, pin the date: `LOADLINE_TODAY=2026-11-23 npm run db:reset` and start the app with the same variable.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` then `npm start` | Production build and server |
| `npm test` | Capacity engine tests (capacity, spreading, risk, recommendation, fairness, rebalance) |
| `npm run db:push` | Apply the schema to the database |
| `npm run db:seed` | Re-seed the demo organization (destroys existing data) |
| `npm run db:reset` | Recreate the database and seed it |

One development quirk: the stylesheet is compiled against the class names in use at that moment. If a class you just added to `globals.css` does not apply, restart `npm run dev`. Production builds are not affected.

## How it is put together

| Path | What lives there |
|---|---|
| `prisma/schema.prisma` | Data model: one unit tree, people, memberships with shares, tasks and history, leave, holidays, time entries, timesheets, alerts, resource requests, audit log |
| `src/lib/engine.ts` | The capacity engine: pure functions for capacity, load spreading, risk, recommendation, fairness and rebalance. Covered by `engine.test.ts` |
| `src/lib/load.ts` | Loads what the engine needs from the database |
| `src/lib/scope.ts`, `src/lib/auth.ts` | Sessions and role scopes. Every page and action checks these on the server |
| `src/lib/actions/` | Server actions: every write in the product |
| `src/lib/alerts.ts` | Computed alerts, reconciled against stored notifications |
| `src/components/` | Design system components: title block, load chart, load table, forms |
| `src/app/(app)/` | The six portals: `me`, `team`, `planner`, `pulse` and `reports`, `admin`, plus tasks, people, projects, inbox |

## Going to production

1. **Database.** In `prisma/schema.prisma` set `provider = "postgresql"`, point `DATABASE_URL` at Postgres, and run `npx prisma migrate dev` to create the first migration. Enumerations are stored as strings so the schema is the same on both.
2. **Secrets.** Set a long random `SESSION_SECRET`. Leave `DEMO_MODE` unset.
3. **Real people.** Sign in as an admin, build the unit tree under Organization, then import people by CSV under People.
4. **Not built yet:** company single sign-on, email or chat delivery of alerts, calendar sync. See section 10 of the specification.

Known limits are marked in the code with `shortcut:` comments: the alert sync recomputes the whole organization in one pass, and the sign-in attempt limiter is per process.
