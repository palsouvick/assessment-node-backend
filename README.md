# Task 5 (Bonus) — Node.js / Express / PostgreSQL Variant

Re-implements the **entire** Task 1 + Task 2 API (not just one endpoint) in
Node.js/Express against PostgreSQL, wire-compatible with the existing React
frontend (`frontend/`). Point `frontend/.env`'s `VITE_API_BASE_URL` at this
server instead of the PHP one and the UI works unchanged — no frontend code
was written specifically for this backend.

This is intentionally a second, independent backend, not a shared one — it
has its own PostgreSQL database and its own users. Logging in against one
backend doesn't log you in against the other; each issues/verifies its own
JWTs against its own `users` table.

## Architecture

Mirrors the PHP backend's layering exactly:

```text
HTTP Request
    ↓
Express Router (src/routes/api.js)
    ↓
authMiddleware (JWT verify → 401)      [same job as AuthMiddleware.php]
    ↓
Controller (src/controllers/)          [HTTP boundary, validation]
    ↓
Service (src/services/)                [business rules, ownership → 403]
    ↓
Repository (src/repositories/)         [SQL only]
    ↓
pg.Pool → PostgreSQL
```

```text
backend-node/
├── src/
│   ├── config/config.js       # env-driven config (mirrors config/config.php)
│   ├── db/pool.js              # pg.Pool + type-parser overrides
│   ├── middleware/
│   │   ├── authMiddleware.js   # bearer token → req.authUser, else 401
│   │   └── errorHandler.js     # centralized error → JSON envelope
│   ├── repositories/           # userRepository.js, taskRepository.js
│   ├── services/               # authService.js, taskService.js
│   ├── controllers/            # authController.js, taskController.js
│   ├── routes/api.js
│   ├── utils/
│   │   ├── errors.js           # AppError hierarchy (mirrors Exceptions/*.php)
│   │   ├── response.js         # {success, data, message} envelope
│   │   └── jwt.js
│   └── app.js                  # Express app assembly (CORS, JSON, routes, errors)
├── database/schema.sql
├── .env.example
├── server.js                   # entry point
└── package.json
```

## Setup

### 1. PostgreSQL

You need a running PostgreSQL server. Two ways to get one on Windows:

**A — Normal installer (recommended if you have admin rights):**
Install from https://www.postgresql.org/download/windows/, then create a
database (e.g. `assessment_db_node`) and a user with access to it.

**B — Portable, no-install, no-admin-rights binaries** (what was used to
build and test this — this session had no admin rights available, so
Chocolatey's installer failed):

```bash
# Download EnterpriseDB's zip distribution (no installer/service registration)
curl -L -o pg.zip https://get.enterprisedb.com/postgresql/postgresql-16.4-1-windows-x64-binaries.zip

# Extract with `unzip`, not PowerShell's Expand-Archive - the zip bundles
# pgAdmin 4's Python distribution with extremely deeply-nested paths that
# trip Windows' MAX_PATH limit under Expand-Archive. unzip handles it fine.
# (You don't need pgAdmin 4 at all for this - it's just along for the ride.)
unzip -q pg.zip -d /c/pgtemp

# Initialize a data directory and start the server (any writable folder,
# no admin rights needed - this is just running executables, not
# installing a Windows service)
mkdir -p /c/pgtemp/data
echo "postgres" > /c/pgtemp/pwfile
/c/pgtemp/pgsql/bin/initdb.exe -D /c/pgtemp/data -U postgres --pwfile=/c/pgtemp/pwfile -E UTF8
/c/pgtemp/pgsql/bin/pg_ctl.exe -D /c/pgtemp/data -o "-p 5433" -l /c/pgtemp/logfile.txt start

# Create the database
PGPASSWORD=postgres /c/pgtemp/pgsql/bin/psql.exe -h 127.0.0.1 -p 5433 -U postgres -c "CREATE DATABASE assessment_db_node;"
```

Apply the schema (either method):

```bash
psql -h <host> -p <port> -U <user> -d assessment_db_node -f database/schema.sql
```

### 2. Backend

```bash
cd backend-node
npm install
copy .env.example .env   # fill in PG_* and a JWT_SECRET
node server.js
```

`.env` needs:

```text
PORT=4000
APP_DEBUG=true

PG_HOST=127.0.0.1
PG_PORT=<5432 or 5433 for the portable setup above>
PG_DATABASE=assessment_db_node
PG_USER=postgres
PG_PASSWORD=postgres

JWT_SECRET=<any long random string>
JWT_TTL=3600

INITIAL_ADMIN_NAME=System Administrator
INITIAL_ADMIN_EMAIL=admin@example.com
INITIAL_ADMIN_PASSWORD=ChangeMe123!
```

The `INITIAL_ADMIN_*` variables mirror the PHP backend's bootstrap-admin
mechanism — on startup, `ensureInitialAdmin()` idempotently creates (or
promotes) that account to `admin`, since there's still no public way to
self-register as admin (by design, in both backends).

### 3. Point the frontend at it

```bash
# frontend/.env
VITE_API_BASE_URL=http://localhost:4000
```

Restart `npm run dev` in `frontend/` after changing this (Vite only reads
`.env` at startup). Switch back to `http://localhost:8000` to return to the
PHP backend — same frontend code, no rebuild needed either way.

## API (identical surface to the PHP backend)

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | No | Liveness check |
| POST | `/api/auth/register` | No | Create a `user`-role account |
| POST | `/api/auth/login` | No | Verify credentials, issue a JWT |
| POST | `/api/auth/logout` | No | Stateless — tells the client to discard its token |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/users` | Yes (admin) | List all users — populates the Add Task owner dropdown |
| POST | `/api/tasks` | Yes | Create task |
| GET | `/api/tasks` | Yes | List tasks (`?status=`, `?limit=`, `?offset=`) |
| GET | `/api/tasks/:id` | Yes | Get one task |
| PUT | `/api/tasks/:id` | Yes | Update task |
| DELETE | `/api/tasks/:id` | Yes | Delete task |

Same `{success, data, message}` envelope, same field names (snake_case:
`title`, `due_date`, `user_id`, ...), same status codes (`200`/`201`/`204`/
`401`/`403`/`404`/`422`/`500`), same ownership rule (`user` → own tasks
only, `admin` → all tasks, `user_id` forced to the acting user's own id
unless admin).

## Meaningful differences from the PHP/MySQL backend

These are the ones the task asked to highlight, plus a few discovered
while actually building and testing this side by side with the PHP one:

- **Query syntax.** Postgres uses `$1, $2, ...` positional placeholders
  instead of PDO's named (`:name`) or `?` placeholders. Postgres also
  supports `INSERT ... RETURNING` / `UPDATE ... RETURNING`, so a
  create/update gets the resulting row back in the *same* round trip —
  the PHP `TaskRepository`/`UserRepository` need a second `SELECT` after
  `INSERT` since MySQL/PDO has no equivalent.

- **Enum enforcement.** Postgres has a real `CREATE TYPE ... AS ENUM`
  type, always strictly enforced. MySQL's inline `ENUM(...)` column type
  is *not* always strictly enforced — Task 1 Step 1 found that this
  project's MariaDB instance's non-strict `sql_mode` silently truncates an
  invalid value to `''` instead of rejecting it, which is why the MySQL
  schema also carries `CHECK` constraints as a workaround. No such
  workaround exists or is needed in the Postgres schema.

- **`updated_at` auto-maintenance.** MySQL supports `ON UPDATE
  CURRENT_TIMESTAMP` as a column option. Postgres has no equivalent — this
  schema uses a `BEFORE UPDATE` trigger function (`set_updated_at()`)
  attached to both tables instead.

- **The idempotent-update ambiguity disappears.** Task 1 Step 5 found and
  had to work around a real bug: MySQL's `UPDATE` affected-rows count
  reflects rows *changed*, not rows *matched* — resubmitting identical
  data reports 0 affected rows, which the PHP `TaskController` has to
  specifically guard against (pre-fetching the row first) or it would
  wrongly report a 404. Since this backend uses `UPDATE ... RETURNING`,
  a `null` result unambiguously means "no row matched" — the ambiguity
  doesn't exist here at all. (`TaskService.js` still pre-fetches the
  existing row before an update, but only for the ownership/authorization
  check, not to work around this.)

- **Connection handling.** `App\Core\Database` opens one PDO connection
  per PHP process (i.e., per request, under `php -S`'s one-process-per-
  request model). `pg.Pool` keeps a small set of already-authenticated
  connections open (`max: 10` here) and hands them out to concurrent
  requests, avoiding a new TCP+auth handshake per request — this is where
  Node's persistent-process model actually benefits from pooling in a way
  a per-request PHP process doesn't as much.

- **Auth middleware wiring.** The PHP `Router` has no native middleware
  concept (Task 1 Step 5 added `{param}`/`Closure` support to it, and
  `AuthMiddleware::authenticate()` is called as the first line inside each
  route's closure in `routes/api.php`). Express has first-class
  middleware (`router.get(path, authenticate, handler)`) — a route
  declares its own middleware chain directly, which reads a bit more
  explicitly than the PHP closures.

- **CORS.** The PHP entry point sets CORS headers manually with
  `header()` calls and an `if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS')`
  short-circuit (added in Task 1 Step 6, then fixed again once `Task 2`
  started sending an `Authorization` header that the original
  `Access-Control-Allow-Headers` list didn't include). Express has the
  `cors` npm package — `cors({ origin: true, credentials: true })` is one
  line and handles the `OPTIONS` preflight automatically.

- **JSON body parsing.** `Request.php` manually reads
  `file_get_contents('php://input')` and `json_decode`s it, tracking
  whether parsing failed itself (`hasInvalidJsonBody()`). Express's
  built-in `express.json()` does this for you, throwing a `SyntaxError`
  (`err.type === 'entity.parse.failed'`) on malformed input, which
  `errorHandler.js` catches and converts to the same 422
  "Request body must be valid JSON." response.

- **Bigint/timestamp JSON shape (a real bug found during testing, not just
  a stylistic note).** `node-postgres` returns `BIGINT`/`BIGSERIAL`
  columns (every `id`/`user_id`) as JS **strings**, and bare `TIMESTAMP`
  columns with microsecond precision — neither matches the PHP API's JSON
  shape (PDO returns ids as numbers, and MySQL's default `TIMESTAMP` has
  no fractional seconds). Fixed by overriding `pg`'s type parsers for
  `int8`/`date`/`timestamp` in `src/db/pool.js`, and declaring the schema's
  timestamp columns as `TIMESTAMP(0)`. Without this fix, the frontend
  would still mostly work (JS is loose about `"1"` vs `1` in most of the
  places this app compares ids) but the two APIs' raw JSON would visibly
  differ.

- **JWT signature-failure handling (a real bug found during testing).**
  Both `backend/app/Core/Jwt.php` and this backend's `src/utils/jwt.js`
  had to broadly catch *any* decode failure and turn it into a 401 - a
  structurally malformed token doesn't just fail signature verification,
  it can fail JSON-decoding the payload entirely, which is a different
  exception type than "invalid signature" or "expired" in both
  `firebase/php-jwt` and `jsonwebtoken`. `jsonwebtoken`'s `verify()`
  already throws a reasonably uniform error for all of these cases, so
  this backend didn't hit the issue as a *bug*, but it's the same
  underlying hazard the PHP fix addresses — see the PHP backend's git
  history/README for that one, since it was caught and fixed there first.

## What was NOT re-implemented

- No password-reset/refresh-token/audit-logging bonus items (Task 2's own
  bonus list — not attempted there either).
- No Docker (Task 4).
- This is a second, independent backend for demonstration/comparison
  purposes — it is not wired into any deployment or CI process.

## Verification

Actually executed against the real PostgreSQL database and a running
Express server (nothing assumed):

- **Registration:** valid → 201; duplicate email → 422; password under 8
  chars → 422; invalid email format → 422 — all with the same messages the
  PHP backend returns
- **Login:** wrong password → 401 (`"Invalid email or password."`); valid
  → 200 + JWT + user object
- **Bootstrap admin:** confirmed created on server startup from
  `INITIAL_ADMIN_*` env vars, with a real bcrypt hash (verified login
  against it)
- **`GET /api/users`:** 200 with `[{id, name, email, role}]` for an admin;
  403 for a regular user
- **Task ownership:** a `user` creating a task with a spoofed `user_id` in
  the body gets silently overridden to their own id; a second `user`
  (Bob) sees an empty list while Alice's tasks exist; Bob gets 403 on
  direct `GET`/`PUT`/`DELETE` of Alice's task by id
- **Admin authorization:** an admin sees all users' tasks in one list,
  can `GET`/`PUT`/`DELETE` any task, and can create a task explicitly
  assigned to another user
- **Idempotent update:** resubmitting a task with unchanged data returns
  200 (not a false 404) — confirms the `RETURNING`-based approach works
  as designed
- **Ownership reassignment:** a `user` attempting to change a task's
  `user_id` to someone else is silently ignored (stays theirs)
- **404s:** `GET`/`PUT`/`DELETE` on a non-existent task id
- **401s:** no token, garbage token, and a tampered (truncated-signature)
  token — all three correctly 401, not 500
- **422s:** malformed JSON body, invalid `status`/`priority`/`due_date`,
  invalid `limit` query param
- **204:** successful delete, and the deleted task subsequently 404s
- **Debug on/off:** with `APP_DEBUG=true`, error responses include the
  exception name/stack (parity with the PHP backend's debug-mode
  behavior); with `APP_DEBUG=false`, verified clean — no stack trace, no
  exception name, `data: null`
- **End-to-end through the actual React UI's code path:** a *separate*,
  temporary Vite dev server instance was started with
  `VITE_API_BASE_URL` overridden to point at this backend (the user's own
  running dev session on port 5173, pointed at the PHP backend, was left
  completely untouched throughout). Every request `taskService.js`/
  `authService.js` sends was replayed with matching headers (including a
  real `Origin` header, confirming CORS) against this backend: register →
  login → Add Task → Task List load → Edit Task → Delete Task, all
  returning exactly the shape the frontend code expects and unwraps
  (`response.data.data`)
- **Module resolution:** every changed/relevant frontend file (`App.jsx`,
  `AuthContext.jsx`, `authService.js`, `taskService.js`, `TasksPage.jsx`,
  `TaskForm.jsx`) fetched `200` through that temporary Vite instance,
  confirming nothing in the frontend is backend-specific
- All test users/tasks created during verification were deleted
  afterward, leaving only the bootstrap admin account

**Not performed, disclosed rather than claimed:** literal browser
interaction (opening a real browser tab and clicking through the UI). No
browser/screenshot tool is available in this environment — the same
limitation noted for the PHP backend's own frontend verification.
