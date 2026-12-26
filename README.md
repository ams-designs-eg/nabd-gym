# نبض جيم — تطبيق النادي (حسابات أعضاء حقيقية)

Arabic RTL gym app for members with real accounts (username + password) on Supabase.

- `index.html` — member app (signup/login, home, classes with booking, plans, workouts, coach, account)
- `admin.html` — gym admin panel (members, plans and expiry, today's bookings, password-reset requests)
- `assets/config.js` — Supabase project URL + publishable key (public by design)
- `assets/api.js` — small Supabase Auth/REST client
- `assets/app.js`, `assets/admin.js` — UI

Data is protected with Postgres Row Level Security: a member reads and writes only their own rows;
admins (profiles.role = 'admin') read all members and bookings.

Static site, GitHub Pages. Built by AMS Designs.
