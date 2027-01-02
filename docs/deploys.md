# How changes reach production

```
push to a branch  ->  Vercel builds a preview link (dev database)
open a pull request into main  ->  GitHub runs the checks
merge (only possible when they pass)
   |-- Vercel builds the site, runs new database migrations, then goes live
   '-- Trigger.dev updates the background jobs (reminders, expiries, imports)
```

**Merging is the "go live" button.** Nothing else needs to be run by hand.

| Part | Where it lives | What it does |
|---|---|---|
| Checks | `.github/workflows/checks.yml` | Type check, tests, build, migration rules. No secrets; it never touches a real database |
| Website | `vercel.json` | Builds the site. In production, then runs `scripts/migrate.mjs` |
| Database | `supabase/migrations/`, `scripts/migrate.mjs` | Runs each new migration once, in order |
| Background jobs | Trigger.dev's own GitHub app | Deploys `src/trigger/` when `main` changes |

If the build or a migration fails, the deploy fails and the site that was
already live stays up. A migration that fails is undone completely.

## Set it up (once)

### 1. Tell the production database what has already run

Migrations were pasted in by hand until now, so the database has no record of
them.

1. Supabase -> the **production** project (`jappbqntqogmnoluifzx`) -> **SQL Editor** -> **New query**.
2. Paste all of `supabase/baseline.sql` and press **Run**.
3. Read the `result` column:
   - **ran**: fine.
   - **will run on the next deploy**: new. Nothing to do.
   - **MISSING: safe to run now**: paste that file from `supabase/migrations/`, run it, then run `baseline.sql` again.
   - **LOOK AT THIS**: stop here and get it looked at before step 2.

### 2. Turn on automatic migrations

Vercel -> the project -> **Settings** -> **Environment Variables**:

1. Check that `SUPABASE_CONNECTION_STRING` is there for **Production**.
2. Add `RUN_MIGRATIONS` = `on`, for **Production** only.

### 3. Make the checks required

The checks have to have run once first, so open the pull request before this.

GitHub -> the repository -> **Settings** -> **Rules** -> **Rulesets** -> **Protect**:

1. Tick **Require status checks to pass**.
2. Under it, tick **Require branches to be up to date before merging**.
3. **Add checks** -> type `All checks` -> pick it.
4. Tick **Block force pushes**.
5. **Save changes**.

## Every time after that

1. Open a pull request into `main`.
2. Look at the preview link Vercel posts on it.
3. Wait for **All checks** to go green, then **Merge**.
4. A few minutes later, check Vercel -> **Deployments** says **Ready**.

## When something goes wrong

- **A check is red.** Nothing is live. Open it on the pull request to see the error.
- **The production deploy failed.** The old site is still up. In Vercel, open the deploy's **Build Logs** and look for `[migrate]`.
- **The new version is live but broken.** Vercel -> **Deployments** -> the last good one -> **...** -> **Instant Rollback**. This puts the old site back, not the old database. Vercel then stops going live from `main` until you promote a deployment again.
- **Stop automatic migrations.** Delete `RUN_MIGRATIONS` in Vercel. Takes effect on the next deploy.

## Rules for migrations

- **Only add.** The old site keeps running while a migration runs, and after a rollback. So add columns and tables; remove old ones in a later release, once nothing uses them.
- **Never edit one that's in `main`.** It won't run again. Write a new one. The checks enforce this.
- **Try it on dev first:** `node scripts/migrate.mjs --dev` (`--dev --list` only shows what would run).
- The code must work before its migration has run (`hasColumn` in `src/lib/db/columns.ts`): it's built before the migration runs.

## Not covered yet

- **Lint.** `npm run lint` has about 150 old errors, so it isn't a required check.
- **Browser tests.** None are in the repository, so clicking through the preview link is still the check that pages look right.
