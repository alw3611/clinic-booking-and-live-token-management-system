<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/08200abf-5104-4154-964f-d90209fb39c0

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## MongoDB Setup

The backend requires MongoDB before it starts. For a hosted database, create a MongoDB Atlas cluster, create a database user, and allow your current IP address in Network Access. Copy the Atlas connection string and replace its password placeholder with the database user's password. If the password contains special characters, URL-encode them.

In PowerShell, copy the example environment file and edit `.env`:

```powershell
Copy-Item .env.example .env
```

Set `MONGODB_URI` in `.env` to the Atlas connection string. `.env` is ignored by Git; do not share or commit it. Start the app with `npm.cmd run dev` in PowerShell, then open `http://localhost:3000/api/health`. A connected response reports `"database":"connected"`. Existing `.data/clinic_store.json` records are imported into MongoDB collections that are empty; subsequent app records are stored in MongoDB.
