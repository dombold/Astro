# Astro

A small private site for sharing astrophotography: finished shots to look at, and the raw files behind them to download. Everything needs a sign-in, and there is no sign-up.

Next.js 16, Prisma 7, PostgreSQL, Tailwind CSS 4.

- The **gallery** (the home page) shows final images, grouped by M, NGC or IC number and common name, read from each file name (`M8_Lagoon-Nebula_18092026.jpg`).
- **Raw files** are grouped by object, then by the date in the file name. Each date downloads as a ZIP.
- A **shoot** is one target or night. Any signed-in user can add files to any shoot.
- Only the person who uploaded a file can delete it, and only a shoot's creator can edit it, or delete it once it's empty.
- Files upload in 8 MB chunks, so large files survive a brief dropped connection. The limit is 20 GB per file.
- Originals are stored and downloaded unchanged. The previews shown on the site carry no metadata.

## Run it locally

```bash
cp .env.example .env    # then fill it in
npm install
npx prisma migrate dev
npm run user:set -- "Name"
npm run dev             # http://localhost:3003
```

`npm run user:set -- "Name"` adds a user, or changes the password of an existing one and signs them out everywhere. It asks for the password.

## Import a folder

For loads too big for the browser, run this where the site is installed:

```bash
npm run import -- "User name" /path/to/folder
```

Images in `Final Images/` go to the gallery. Files in any other folder are raw files for the object it's named after, such as `M8 - Lagoon Nebula/`. Running it again skips what's already there.

## Import from a Seestar

Shoots has an **Import from Seestar** button if `SEESTAR_REMOTE` and `RCLONE_PATH` are set in `.env` (see `.env.example`). It reads the telescope's shared folder over the local network with [rclone](https://rclone.org/), and adds the files to the matching object, by date. It never writes to the telescope. Importing a session again adds only the files that are missing.

## Back up to a NAS

Run `./deploy/setup-nas.sh` on the server once, then use **Backup to NAS** on Shoots (everything) or on one object. Files go in `M8 - Lagoon Nebula/2026-09-08/`. A folder that already exists for the object is used whatever its exact name, and files it has are skipped. Nothing on the NAS is ever replaced or deleted.

## What stays out of git

Photos live in `STORAGE_DIR`, never in the repository. `.gitignore` also blocks image, raw and FITS file types anywhere in the tree, along with `.env` and database dumps. Users and passwords exist only in the database.

## Server

`sudo bash deploy/setup-server.sh` does the one-time setup: folders, database, `.env`, nginx and the certificate. Photos go in `/srv/astro-storage`. **Back up that folder as well as the database**; neither is any use without the other.
