# Accounts and publishing plan

## What this prepares

M8 Study can use Supabase Auth email links for sign-in and Supabase Postgres for per-student profiles and saved progress. Students will use their EADA email; the approved domains are exactly `eada.net` and `eada.edu`. The database migration also enables row-level security so each signed-in student can access only their own saved row.

The app now has an email-link sign-in flow and progress-sync code. The URL is configured in `supabase-config.js`; enter the project's public anon/publishable key there after copying it from Supabase. Sign-in and cloud sync also require the database migration and Auth hook below. Progress continues to save locally if the cloud connection is unavailable. Notes are included in the student's private progress record.

## Supabase project setup

1. Create a Supabase project owned by the group and keep the project under a shared group account where possible.
2. In **SQL Editor**, run [`supabase/migrations/202611280001_student_accounts.sql`](supabase/migrations/202611280001_student_accounts.sql).
3. In **Authentication → Hooks**, enable **Before User Created**, choose the Postgres function `public.m8_restrict_signup_email_domain`, and save it. This is the server-side email-domain gate; checking the domain only in the browser would not be sufficient.
4. In **Authentication → URL Configuration**, add the final deployed website URL to the allowed redirect URLs. Add the local development URL while building.
5. Configure email-link sign-in. For reliable delivery to the group, use an SMTP sender the group controls; the default sender may have provider limits.
6. Put the Supabase project URL and anon/publishable key in `supabase-config.js`. The project URL is already filled in. Never put a Supabase `service_role` or secret key in browser code or Git.

## AI marking and hosting

The current grading route calls Ollama at `127.0.0.1:11434`. A hosted site cannot reach the Ollama process on a visitor's laptop. To keep AI marking online, the grading service must run on a server that can reach a hosted Ollama instance or another inference provider. This also means choosing a host with enough memory/GPU capacity for the model, or paying for a hosted model API. Until that is arranged, the app can be published for review, but online AI marking will not work for other students.

The project includes course booklets, answer keys, and past papers in `materials/`. Those assets are currently served as ordinary static files, which means a public deployment would expose them even if sign-in is added. Before public release, confirm redistribution permission with the course owner and move any restricted files behind authenticated access (or remove them from the public deployment).

## Temporary teacher demo link

For a short live demonstration that keeps local Ollama marking working, start M8 with `Start M8 Study.command`, then run `Share M8 Study with EADA.command`. The sharing launcher downloads the official Cloudflare Tunnel binary on first run (after a prompt) and creates a temporary URL restricted to `@eada.net` and `@eada.edu` email addresses. Share the printed URL with your teacher. Your Mac, Ollama, M8 server, and tunnel window must stay running. The URL changes when the tunnel is restarted.

For Supabase magic links to return to this temporary URL, add `https://*.trycloudflare.com/**` to **Authentication → URL Configuration → Redirect URLs**. Keep the local `127.0.0.1` redirect there too. Do not share the URL publicly; it gives EADA-domain visitors access to the app's currently bundled course files.

## Recommended next step

Create the Supabase project and send the project URL and anon/publishable key. These values are meant for the client when paired with correctly configured row-level security; do not send any service-role/secret key. Also decide whether the instructor wants a public URL anyone can view, or a private course-group link. Once the project is created, connect the sign-in UI and progress sync, then choose hosting for the app and grading server.
