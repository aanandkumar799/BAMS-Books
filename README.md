# BAMS Books

Buy and sell used BAMS / Ayurveda books. Free to list, no commission, buyers contact sellers on WhatsApp.

Static site (HTML/CSS/JS) on GitHub Pages + Firebase (Google sign-in, Firestore) on the free Spark plan.
Photos are compressed in the browser and stored in Firestore, so no paid Cloud Storage is needed.

## Setup (one time)
1. Firebase console → Add project (Analytics off).
2. Build → Authentication → Get started → enable **Google**.
3. Build → Firestore Database → Create database (production mode, region asia-south1).
4. Firestore → Rules → paste `firestore.rules` → Publish.
5. Project settings → Your apps → Web (</>) → register → copy the config into `firebase-config.js`.
6. Authentication → Settings → Authorized domains → add `<your-github-username>.github.io`.
7. GitHub repo → Settings → Pages → Deploy from branch `main` / root.

Until step 5 is done the site runs in demo mode (data stays in your browser).

## Data
- `listings/{id}`: public card (title, author, year, subject, price, condition, city, thumb, owner, status)
- `photos/{id}`: up to 3 compressed photos, public
- `contacts/{id}`: seller phone, readable only by signed-in users
