# Giant Strides Online School – Student Accountability & Programme Management Portal

## Quick Setup Guide

1. **Supabase Database & RLS**
   - Create a new Supabase project.
   - Open the **SQL Editor** and run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
   - Create a Storage bucket named `score-screenshots` (for optional daily score screenshots).

2. **Environment Variables**
   - Copy `.env.example` to `.env.local` and fill in:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` & `PAYSTACK_SECRET_KEY`
     - `MAKE_WEBHOOK_URL` (for WhatsApp Business / Email automation)
     - `CRON_SECRET`

3. **Run Locally**
   ```bash
   npm run dev
   ```
