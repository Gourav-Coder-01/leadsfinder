# Lead Finder (free, no API key)

Data source: OpenStreetMap (Nominatim + Overpass). No key, no card, no billing.

## Run locally
    npm run install:all
    npm run dev
Open http://localhost:5173, choose a business type and city, click Find leads.

## Deploy on Vercel
1. Push this folder to a GitHub repo.
2. vercel.com > Add New > Project > import the repo. Settings are read from vercel.json, so just click Deploy.
3. Open the live URL. The page calls /api/search, which runs as a Vercel function (max 120s, set in vercel.json).

## Deploy on Render instead
Push to GitHub, then Render > New > Blueprint (render.yaml included).

## Notes
- OpenStreetMap has no Google ratings or review counts.
- Coverage of small Indian businesses varies. Search localities (e.g. "Baner, Pune") for more results.
