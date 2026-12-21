# Horizon

One system for Horizon (Kurunegala): the public website, the office system and the field app for site visits.

Built with **Next.js 16 + React 19 + TypeScript**, with a built-in SQLite database (Node's `node:sqlite`, so there is no separate database server to install).

| Address | Who it is for |
|---|---|
| `/` | Public website: published lands, "sell your land" and "find me land" forms |
| `/admin` | Office system: lands, filters, buyers and matching, inquiries, visits, team, settings |
| `/field` | Field app for phones: lands to visit, property and deed photos, GPS, quick add |

## Run it on your computer

You need Node.js 22.13 or newer.

```powershell
npm install
npm run dev
```

Open http://localhost:3000. The first time you open `/admin`, it asks you to create the admin account.

For daily use, run the faster production version instead:

```powershell
npm run build
npm start
```

To open the field app on a phone on the same Wi-Fi, use the "Network" address that `npm start` prints, for example `http://192.168.1.20:3000/field`.

## Roles

- **Admin**: everything, including team accounts, settings, the import and deleting lands.
- **Office**: lands, buyers, inquiries and publishing to the website.
- **Field**: sees lands, logs visits, uploads photos and adds new leads. New leads they add always start as "New lead" and are never public.

Every change is saved in the activity log with the person's name.

## Privacy

- Owner names, phone numbers, exact locations and notes **never** go to the public website or the public API.
- Deed photos are never public. Property photos are public only when "show on website" is on and the land is published and not Sold or Dropped.

## Importing from the Google Sheet

Office → **Settings & import**: in Google Sheets, download the Lands tab as CSV, then choose that file. Lands whose Land ID already exists are skipped unless you tick "Update lands that already exist".

## Data and backups

Everything lives in the `data/` folder:

- `data/horizon.db`: the database
- `data/uploads/`: the photos

To back up, stop the server and copy the whole `data/` folder somewhere safe (a USB drive or Google Drive). To use another location, set the `DATA_DIR` environment variable.

`data/` is never committed to git because it contains owner phone numbers.

## The scroll film and pictures

The home page plays 97 rendered images as you scroll: land, plan, structure, half-built, finished home. They were made with Blender in `C:\Projects\Horizon-render` (outside this project, only needed to change the film).

- `public/film/`: the finished web images, one set for computers and one for phones
- `src/components/site/Film.tsx`: plays them
- After rendering again, `node C:\Projects\Horizon-render\to-web.mjs` makes the web images. Browsers keep them for a year, so also use a new folder number.
- Plants and surfaces are from Poly Haven (CC0, free to use).

If a computer has "Animation effects" switched off in Windows, the site shows still pictures and a **Play animations** button.

## Checks

```powershell
npm run typecheck
npm run build
```

## Moving to Hostinger later

Use a plan that runs Node.js apps (Cloud or VPS; basic shared hosting cannot run Node.js).

1. Upload the project.
2. Run `npm install` and `npm run build`.
3. Start it with `npm start`.
4. Copy your `data/` folder across.
5. Put the site on HTTPS, which the login cookie needs.

## Old version

`_old/` holds the earlier plain HTML/JavaScript version, kept for reference only. It can be deleted once you are happy with this one.

## Map on the office home screen
- Shows every land for sale that has an exact position: read from its Google Maps link, or clicked by staff ("Set on map").
- Uses the free OpenStreetMap. Add a Google Maps key in **Settings & import** to switch to Google Maps. The key is only sent to logged-in office staff.
- Main filters, in the order the owner asked for: property type, road facing, perches, total price.
