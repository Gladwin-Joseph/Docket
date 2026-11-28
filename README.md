# Docket: consumer court case tracker

A web app for your legal notice and consumer court case register. It keeps the same 38 columns as your Excel sheet, puts every hearing on a calendar, and reminds you before each date in court.

- **Login:** dummy admin login (`admin` / `admin123`)
- **Dashboard:** the next 14 days of hearings, open and overdue counts, and charts by state, ZSM, advocate and year
- **Cases:** search, filter, sort, show or hide any of the 38 columns, add, edit, delete, bulk delete
- **Case page:** every field grouped into your 13 sections, a hearing timeline and that case's reminders
- **Calendar:** month, week and agenda views. Click a hearing to see the case and update it.
- **Reminders:** a bell icon with a count. By default each reminder fires 7 days before a hearing. You can change that default, or set your own reminders on any case (for example 7 days and 1 day before).
- **Excel:** import your sheet and export in the exact same format (same headers, same column order)
- **Dark mode**, and `Ctrl` + `K` to jump to any case

All data is stored on your computer in one SQLite file: `data/docket.db`.

---

## Run it in VS Code

### 1. Install Node.js (one time)

Download the **LTS** version from https://nodejs.org (version 20.9 or newer; 22 or 24 recommended) and install it.
To check, open a terminal and run:

```bash
node -v
```

### 2. Open the project

1. Unzip `docket-case-tracker.zip`.
2. In VS Code, choose **File > Open Folder** and pick the `docket-case-tracker` folder.
3. Open a terminal inside VS Code: **Terminal > New Terminal** (or `` Ctrl + ` ``).

### 3. Install and start

```bash
npm install
npm run dev
```

`npm install` takes a minute or two the first time. It may print a `deprecated` warning from a sub-package; that's normal. When you see `Ready`, open **http://localhost:3000** in your browser.

### 4. Sign in

| Username | Password   |
| -------- | ---------- |
| `admin`  | `admin123` |

The first start creates the database and loads the two rows from your sample sheet.

To stop the app, click in the terminal and press `Ctrl + C`. Run `npm run dev` again to start it. Your data stays.

---

## First things to try

- **Load your full register:** go to **Cases > Import**, then drop your `.xlsx`. You see how many rows will be added or updated before anything changes. Rows that match an existing case by SR (then by Case No) are updated instead of duplicated.
- **See it with more data:** go to **Settings > Sample data > Add sample cases**. This adds 24 made-up cases so the dashboard and calendar fill up. Remove them from the same place with one click; your own cases are not touched.
- **Move a case to its next hearing:** open the case and click **Update hearing**. Enter the new date. The old date is added to "Prev hg dates" automatically, and reminders move to the new date.
- **Change reminders:**
  - For all cases: **Settings** (or the **Reminders** page) > Standard reminder.
  - For one case: open the case > Reminders > **Custom for this case**.

---

## Change the login

1. Copy `.env.example` to a new file called `.env` (in the same folder).
2. Edit `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `AUTH_SECRET`.
3. Stop the app (`Ctrl + C`) and run `npm run dev` again.

---

## Useful commands

| Command                       | What it does                                                    |
| ----------------------------- | --------------------------------------------------------------- |
| `npm run dev`                 | Start the app for everyday use or development                   |
| `npm run build` + `npm start` | Faster production build (run `npm run build` after any change)  |
| `npm run reset-data`          | Delete the database (stop the app first). Starts fresh next run |
| `npm run lint`                | Check the code                                                  |

**Back up your data:** stop the app and copy `data/docket.db`. You can also use **Settings > Export all cases** to get an Excel copy.

---

## If something goes wrong

- **"npm is not recognised"**: Node.js isn't installed, or VS Code was open while you installed it. Close and reopen VS Code.
- **PowerShell says "running scripts is disabled on this system"**: in the VS Code terminal dropdown, choose **Command Prompt** instead of PowerShell. Or run this once in PowerShell, then try again:
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`
- **Port 3000 is already in use**: run `npm run dev -- -p 3001` and open http://localhost:3001
- **Something looks stuck after an update**: stop the app, delete the `.next` folder, and run `npm run dev` again.

---

## How it's built

- **Next.js 16** (App Router) with React 19 and TypeScript
- **Tailwind CSS 4** with Radix UI primitives, the Hanken Grotesk font, and Recharts for charts
- **SQLite** through libSQL and Drizzle ORM. The database file is created and migrated automatically on start.
- **ExcelJS** for import and export

```
src/
  app/
    login/                 Sign-in page
    (app)/                 Pages behind the login
      page.tsx             Dashboard
      cases/               Table, add, edit, case page
      calendar/            Month / week / agenda
      reminders/           Reminder list
      settings/            Standard reminder, dropdown lists, Excel, sample data
    api/                   JSON endpoints used by the pages
  components/              UI building blocks and app components
  db/                      Schema, migrations, seed rows, sample data
  lib/
    fields.ts              The 38 columns: Excel header, label, section, type
    server/                Database queries, reminders, dashboard, Excel
  proxy.ts                 Sends signed-out visitors to /login
```

`src/lib/fields.ts` is the single map of your spreadsheet. The form, table, case page, import and export all read from it. To rename a label or move a field to another section, change it there.

### Adding email sign-in later

The login is isolated in `src/lib/auth.ts`, `src/proxy.ts` and `src/app/api/auth/`. To add accounts:

1. Add a migration in `src/db/migrations.ts` that creates a `users` table.
2. Replace the dummy check in `src/app/api/auth/login/route.ts`.

The rest of the app only checks that a valid session cookie exists.

### Moving to a shared database later

To use one database for a whole team, point `DATABASE_URL` at a hosted libSQL/Turso database, or move the Drizzle schema in `src/db/schema.ts` to Postgres.
