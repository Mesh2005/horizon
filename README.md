# Horizon

One system for Horizon (Kurunegala): the public website, the office system and the field app for site visits.

Built with **Next.js 16 + React 19 + TypeScript**, with its data in **Supabase** (Postgres), or in a SQLite file on this computer until you make the move.

| Address | Who it is for |
|---|---|
| `/` | Public website: published lands, "sell your land" and "find me land" forms |
| `/sell` | Owners offer their land for sale. It arrives in the office under Website inquiries |
| `/admin` | Office system: dashboard, follow-ups, lands, buyers, inquiries, visits, sales, reports, team, settings |
| `/field` | Field app for phones: lands to visit, property and deed photos, GPS, quick add |
| `/partner` | For partner firms: the verified lands that are still available, to look at only |

## Run it on your computer

You need Node.js 22.13 or newer.

```powershell
npm install
npm run build
npm start
```

Open http://localhost:3000. The first time you open `/admin`, it asks you to create the admin account.

While changing the code, use `npm run dev` instead. It is slower, but shows changes at once. After a change, run `npm run build` again.

To open the field app on a phone on the same Wi-Fi, use the "Network" address that `npm start` prints, for example `http://192.168.1.20:3000/field`.

## Roles

- **Super admin**: everything. Only a super admin can add team members, change roles and see land owners.
- **Admin**: settings, the import, deleting lands, and looking at the team. Only the super admin changes team accounts and passwords.
- **My profile** (`/admin/profile`): everyone in the office system changes their own picture and username there. A forgotten password is set again by the super admin on the Team page.
- **Office**: the daily work. Adding and editing lands, buyers, inquiries, follow-ups, visits, offers, sales, payments, documents, posters and publishing to the website. Not: land owners' names and phones after saving, deleting lands, buyers or sales, reports, targets, team, settings and the activity log.
- **Field**: sees lands, logs visits, uploads photos and adds new leads. New leads they add always start as "New lead" and are never public.
- **Partner**: someone from an outside firm. Sees the available lands at `/partner` once they are past "New lead" and "Called" (or on the website), and nothing else: no adding, editing or deleting. Not shown: owners, exact locations, map links, notes, deed photos, documents, offers, sales, lead sources and photos hidden from the website. `requireUser()` without roles means staff only, so every new route is closed to partners.

Every change is saved in the activity log with the person's name.

## Login screen

Opening `/admin`, `/field` or `/partner`, or any page inside them, always asks for the username and password, unless Horizon is already open in another tab of the same browser. A login ends when all Horizon tabs are closed, and after 12 hours at the latest (`src/lib/client/login.ts`, `src/lib/auth.ts`).

`/admin`, `/field` and `/partner` share one login screen (`src/components/staff/Login.tsx`). Beside the form, the Horizon logo puts itself together (`src/components/staff/LiveLogo.tsx`, movement in `src/styles/login.css`). The pin hops while someone is logging in.

## Privacy

- Owner names, phone numbers, exact locations and notes **never** go to the public website or the public API.
- The public map shows a circle of about 1 km, never the exact place. The server rounds the position before it sends it.
- Legal checks (Land > Website) appear on the public page only after at least one is set to "Checked".
- Open website pages check for changes every 4 seconds (`LiveUpdates`), so what the office saves appears without a refresh. The check returns only a code that changes, never land details.
- Deed photos are never public. Property photos are public only when "show on website" is on and the land is published and not Sold or Dropped.

## Super admin

Only a super admin sees the name and phone number of land owners: on lands, in the activity log, in the export and on "wants to sell" inquiries. Everyone else can enter the owner of a new land, but not see or change it afterwards. Only a super admin can change a super admin account.

To create one, or to set a new password for one, run `npm run super-admin` and type the password. The username is `sadmin`; for another one use `npm run super-admin -- name`.

Deed photos and notes stay visible to staff, so do not write owner details in notes.

## Buyer matches

Every new or changed land is checked against all active buyers, and every new or changed buyer against all lands that are not Sold or Dropped. A pair that scores 70% or more appears under the bell in the office, with a message for everyone who has the office open. Pairs that no longer fit are removed.

## Daily work in the office

- **Follow-ups**: "Follow up" on a land, buyer or inquiry sets a call for a day. Late and today's calls show on the dashboard. The number of calls marked as done counts towards a person's monthly target.
- **Visits**: "Plan a visit" puts it in the calendar and in the field app of that person. Logging the visit closes the plan.
- **Offers and sales** (on a land, "Offers & sale"): an offer with an advance marks the land Reserved, which the website shows as "Under offer". Saving the sale sets the land to Sold and the buyer to Bought. Payments can be split over months; late ones turn red.
- **Documents** (on a land): deed, survey plan, owner's ID and other papers, at most 4 MB each. The owner's ID opens only for a super admin. None of them reach the website or the field app.
- **Poster** (on a land): a 2160 x 2700 picture or a PDF, made in the browser. It uses the phone number from Settings and never the exact location.
- **Reports & targets**: admins only. Website views are counted per day without anything about the visitor; staff are not counted.
- **Search**: Ctrl+K on any page.
- **Live updates**: every open office screen asks `/api/changes` every 4 seconds (field app 10) and reloads its data when someone else saved something. Forms that are open keep what was typed, and saving sends only the fields that changed.
- **Fill in missing details** (`/admin/lands/complete`): one land at a time, with only the empty fields. "Write it for me" makes a website description from the saved details; read it before saving.
- **Private list**: tick lands on the Lands page or on a buyer, and send one link. It works for 30 days, can be stopped on the buyer's page, and never shows the owner, exact place or notes.
- **Receipts and agreements** (`/print`): from "Offers & sale", saved as PDF from the browser. The agreement says DRAFT until someone ticks that a lawyer has checked the wording.
- **Nothing done for 30 days** marks slow lands, and each land shows its price history.
- **Commission for each person** is on the Reports page.
- **Full backup** (Settings, super admin only): one Excel file with everything except pictures and passwords.
- **One owner, many lands**: the same phone number can be on any number of lands. "Save & add another of this owner" keeps the owner in the form, and a land's page lists the other lands of its owner (super admin only).
- **Road**: one of the list in Settings, or typed by hand. A typed road is saved only on that land.
- **Recycle bin** (admins): deleted lands, buyers and sales with everything that belongs to them, for 30 days. Only a super admin can delete something for good.
- **Phone alerts** (My profile): a new inquiry or a late payment shows on the phone even when the panel is closed. Each person turns it on once per device. On an iPhone the panel has to be added to the home screen first. The keys are made by the system on first use.
- **Automatic backup** (Settings, super admin only): the same Excel file as the full backup, every morning at 8:00 Sri Lanka time, the last 30 days. It is kept in the private bucket `horizon-backups` (on this computer: `data/backups`). `vercel.json` starts `/api/cron/daily`, which also sends the late payment alerts and empties the old part of the bin. If it did not run by 9:00, the first open panel starts it. Setting `CRON_SECRET` on Vercel is optional.
- **Login lock**: 5 wrong passwords lock an account for 15 minutes and tell the super admins. A device that person used before is counted separately, so a stranger cannot lock them out. The Team page unlocks accounts, lists logged in devices and logs them out.
- **Field app without signal**: visits and photos wait on the phone (IndexedDB) and are sent when the app is open, logged in and online. Owner details are never kept on the phone.
- **Horizon mark**: added when a photo is shown on the website, in private lists and to partners. The saved photos stay clean.
- **Dark mode**: each person's own choice, on every device they log in to.
- **Field app and the map**: a visit saved with a good GPS position puts a land that is not on the map yet on it. It never moves a land that already has a position.

## Importing from the Google Sheet

Office → **Settings & import**: in Google Sheets, download the Lands tab as CSV, then choose that file. Lands whose Land ID already exists are skipped unless you tick "Update lands that already exist".

## Moving to Supabase

1. Create a project at supabase.com. Choose the region **South Asia (Mumbai)**, the closest to Sri Lanka, and keep the database password.
2. Copy `.env.example` to `.env` and fill in the three values. The file says where to find each one. Never share `.env`.
3. Stop the system, then run `npm run move-to-supabase`. It copies every row and photo, compares them with the originals, and switches only if all of them match. The files on this computer are not changed.
4. Start the system again with `npm start`. Everyone logs in again with the same password.

### On Vercel

In the Vercel project, open **Settings > Environment Variables** and add the same three values as in `.env`: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. Then redeploy. Run the move on this computer first, so the tables and accounts exist. Servers run in Sydney (`vercel.json`), next to the database.

The command `npm run send-to-vercel` copies the three values from `.env` to Vercel and rebuilds the live site.

### After an update

Some new versions need a new table. Run `npm run update-database` before publishing such a version. It only adds what is missing and leaves every row as it is.

To go back, remove the line `DATABASE=supabase` from `.env`. Changes made in Supabase after the move are not copied back.

Tables are closed to Supabase's public Data API, and photos (including deeds) are in a private bucket. Only the Horizon server can read them.

## Data and backups

Before the move to Supabase, everything lives in the `data/` folder:

- `data/horizon.db`: the database
- `data/uploads/`: the photos

To back up, stop the server and copy the whole `data/` folder somewhere safe (a USB drive or Google Drive). To use another location, set the `DATA_DIR` environment variable.

`data/` is never committed to git because it contains owner phone numbers.

## The scroll film and pictures

The home page opens with a drawn view over the land and the search. A scroll film is kept but switched off: an empty plot of land with its boundary, then a house being built on it. It was made from five short AI-made clips and sharpened to full HD.

- `public/film/5/`: `d` for computers and `m` for phones (five H.264 tracks and six stage pictures each)
- `src/components/site/Film.tsx` plays the film. `src/lib/film.json` holds the size of every picture in the tracks, so it must always match them.
- Browsers keep these files for a year. After changing one, use a new folder number.
- The website shows only the photos of your own properties. A listing without photos shows its size in large letters. The website pages are `/`, `/buy`, `/sell`, `/services`, `/about` and `/contact`. Their pictures are in `public/home` and are scenes, not listings: `buy` (Velvet Motion) and `road` (Lou Lou B Photo) are free photos from Unsplash, `sell` and `house` are computer-made. To use your own photos, save them under the same names.
- To open with the house film instead, set `OPENING` to `'house'` in `src/lib/opening.ts`.

Animations are on for every visitor of the website, also when Windows has "Animation effects" switched off. The link **Stop animations** at the bottom of the page turns them off. The office and the field app still follow the setting of the device.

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
- Shows every land for sale that has an exact position: read from its Google Maps link, or clicked by staff ("Set on map"). The newest of the two counts. The land form says right away whether a pasted link holds a location.
- Uses the free OpenStreetMap. Add a Google Maps key in **Settings & import** to switch to Google Maps. The key is only sent to logged-in office staff.
- Main filters, in the order the owner asked for: property type, road facing, perches, total price.

## Negotiable prices

The **Negotiable** checkbox beside the total price puts that word next to the price in the office, on the website, on posters, in the WhatsApp text and on the partner page.
