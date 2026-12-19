# QSEKGET LEAK — version Vercel
1. Pousse ce dossier sur GitHub, importe-le dans Vercel (racine = ce dossier, Framework "Other").
2. Storage → crée une base **Neon / Postgres** et connecte-la au projet (ajoute DATABASE_URL).
3. Settings → Environment Variables : SESSION_SECRET (longue chaîne aléatoire), ADMIN_EMAIL, ADMIN_PASSWORD.
4. Deploy. Ouvre /admin, connecte-toi, change le mot de passe, puis SUPPRIME ADMIN_PASSWORD de Vercel et redéploie.
Optionnel : crée un store **Vercel Blob** (ajoute BLOB_READ_WRITE_TOKEN) pour stocker les fichiers hors de Postgres.
Local : crée .env.local (voir .env.example ; sans DATABASE_URL, une base en mémoire est utilisée), `cd frontend && npm i && npm run build`, `npm run dev`.
