# Zargar A Jabbar & Son's Jewellers — React + Supabase

This build uses React + Vite and Supabase (PostgreSQL + Supabase Auth) directly from the browser. The ASP.NET Core API and SQL Server LocalDB backend have been removed.

## 1. Configure Supabase

1. Open the Supabase project: https://supabase.com/dashboard/project/xwhkczdagodzlzbrksng
2. In **SQL Editor**, run `frontend/supabase/migrations/001_initial_schema.sql`.
3. In **Authentication → Users**, create the shop owner's user. Use the owner's email address and password. The login screen now accepts that email and password. Keep public sign-ups disabled for a private shop system.
4. In **Authentication → URL Configuration**, add your local and deployed frontend URLs as allowed redirect URLs.

The migration enables Row Level Security (RLS) and restricts rows to the authenticated Supabase user. Do not disable RLS and do not use a secret/service-role key in the frontend.

## 2. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Vite reads `frontend/.env.local`, which contains this project's URL and publishable key. `.env.local` is excluded from Git. For another machine, copy `.env.example` to `.env.local` and enter the project URL and publishable key.

## 3. Build for deployment

```bash
cd frontend
npm run build
npm run preview
```

Deploy the `frontend/dist` folder to Vercel or another static hosting provider. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the hosting provider's environment variables.

## Important notes

- This is a fresh Supabase database. No LocalDB records are migrated.
- The publishable key is intended for browser use; database security depends on RLS. Never put a Supabase secret/service-role key in this project.
- Invoice and payment writes currently use multiple PostgREST requests from the browser. For production-grade atomic invoice/payment updates, move these operations into PostgreSQL RPC functions before relying on concurrent multi-user editing.
- Test customer create/edit/delete, purchase and sale multi-item invoices, payment edits, print layout, and dashboard totals before entering live records.
