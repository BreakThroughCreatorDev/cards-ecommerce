# Deploying to Vercel (free)

The project deploys as **three Vercel projects from the same GitHub repo**, plus a free **PostgreSQL** database (these steps use [Neon](https://neon.tech); any PostgreSQL 15+ host works, e.g. Supabase or Vercel's Neon integration):

| Vercel project | Root Directory | What it is |
| --- | --- | --- |
| `breakthrough-admin-api` | `admin/backend` | NestJS admin backend (a Vercel Function) |
| `breakthrough-admin` | `admin/frontend` | Admin portal UI (Next.js) |
| `breakthrough-shop` | *(leave empty: repo root)* | The shop (Next.js) |

> **Vercel's free Hobby plan is for personal, non-commercial use only** ([terms](https://vercel.com/terms)). It's fine for testing and showing the site. A live store selling to customers needs Vercel Pro; no code changes are needed to switch.

Free-plan limits worth knowing:
- **Uploads are limited to 4 MB** (Vercel accepts at most 4.5 MB per request). Set `MAX_UPLOAD_MB=4` as below.
- **Neon's free storage is 0.5 GB** per project. Uploaded files are stored in the database, so large PDFs fill it fastest.

---

## 1. Create the database (Neon, free)

1. Sign up at <https://neon.tech>.
2. **Create a project** → PostgreSQL 16 or newer → region **AWS US East 1 (N. Virginia)**. This is the same region as Vercel's default, which keeps it fast.
3. On the project dashboard, click **Connect**, turn **Connection pooling** on, and copy the connection string. It looks like:
   ```
   postgresql://USER:PASSWORD@ep-xxxx-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require
   ```
   The pooled address (with `-pooler`) suits Vercel, which opens many short-lived connections.

## 2. Create the tables and copy your data

On your computer, in the project folder:

```bash
# PowerShell
$env:DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"
npm run db:migrate          # creates the tables
npm run db:from-mongo       # copies everything from MongoDB (MONGODB_URI in .env.local)
```
```bash
# Git Bash / macOS / Linux
export DATABASE_URL="postgresql://..."
npm run db:migrate && npm run db:from-mongo
```

`db:from-mongo` copies products, categories, settings, content, customers, orders, enquiries, the admin account and your uploaded files (from MongoDB, or from the `uploads/` folder). Records keep their identity, so links between them still work. It refuses to run on a database that already has data; add `-- --force` to replace it.

*Starting fresh instead?* Run `npm run db:migrate` then `npm run seed`.

Run `npm run db:migrate` again (with the hosted `DATABASE_URL`) whenever an update adds a new file to `drizzle/`.

## 3. Generate a secret for admin sign-in

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Keep the output for `AUTH_SECRET` below.

## 4. Create the three Vercel projects

Sign up at <https://vercel.com/signup> with GitHub. For each project: **Add New → Project → Import** the `cards-ecommerce` repo, then set the options below **before** clicking *Deploy*. Use the project names shown, so the web addresses match the settings. If a name is taken, Vercel gives a different address. Use the real address in the settings and redeploy.

### 4a. `breakthrough-admin-api` (deploy first)
- **Root Directory:** `admin/backend` (click *Edit*). Framework Preset: **Other**.
- **Environment Variables:**

  | Name | Value |
  | --- | --- |
  | `DATABASE_URL` | your Neon connection string |
  | `AUTH_SECRET` | the secret from step 3 |
  | `NEXT_PUBLIC_ADMIN_URL` | `https://breakthrough-admin.vercel.app` |
  | `MAX_UPLOAD_MB` | `4` |

- Deploy. Check `https://breakthrough-admin-api.vercel.app/api/admin/auth/branding` shows your store name.

### 4b. `breakthrough-admin`
- **Root Directory:** `admin/frontend`. Framework Preset: **Next.js**.
- **Environment Variables:**

  | Name | Value |
  | --- | --- |
  | `ADMIN_API_URL` | `https://breakthrough-admin-api.vercel.app` |
  | `NEXT_PUBLIC_SITE_URL` | `https://breakthrough-shop.vercel.app` |

### 4c. `breakthrough-shop`
- **Root Directory:** leave as the repository root. Framework Preset: **Next.js**.
- **Environment Variables:**

  | Name | Value |
  | --- | --- |
  | `DATABASE_URL` | your Neon connection string |
  | `NEXT_PUBLIC_SITE_URL` | `https://breakthrough-shop.vercel.app` |
  | `NEXT_PUBLIC_ADMIN_URL` | `https://breakthrough-admin.vercel.app` |
  | `MAX_UPLOAD_MB` | `4` |
  | `STRIPE_SECRET_KEY` | *(optional, only for card payments)* |

In every project, keep **Settings → General → Root Directory → "Include files outside the root directory in the Build Step"** turned **on** (the default). The admin apps use shared code from the repo root.

## 5. After the first deploy

1. Open `https://breakthrough-admin.vercel.app/admin` and sign in with your admin account.
2. **Change the admin password** under *Settings → Admin profile*. The starting password appears in `.env.example` on GitHub.
3. If any project got a different address than the table above, update the matching variables in the other projects and **Redeploy** them. `NEXT_PUBLIC_*` and `ADMIN_API_URL` are read when the site is built.

Every `git push` to `main` redeploys all three projects automatically.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Admin pages show an error | Check `ADMIN_API_URL` in `breakthrough-admin` matches the API project's address, then redeploy. |
| Sign-in says "Cross-origin request blocked" | `NEXT_PUBLIC_ADMIN_URL` in `breakthrough-admin-api` must be the admin address exactly (https, no trailing slash). |
| "Something went wrong" everywhere | Open `https://breakthrough-shop.vercel.app/api/health`: it says whether `DATABASE_URL` is set, reachable and has its tables, with a hint. Check the project's *Logs*. |
| Upload fails | Files must be under 4 MB on Vercel's free plan. |
