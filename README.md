# Markode | ماركود

![Markode](public/img/share.jpg)

**https://markode.osamazaki031.workers.dev**

Company website, client app, team dashboard and cashier system, with one API and one Postgres database behind them. Arabic and English, light and dark.

## النشر

شبكات النت في مصر حاجبة مواقع Netlify، فالزوار بيدخلوا من Cloudflare، وقاعدة البيانات والـAPI على Netlify وراه.

**1. Netlify (الـAPI وقاعدة البيانات)**

1. من [app.netlify.com](https://app.netlify.com): **Import from Git** ← GitHub ← `markode`.
2. ضيف متغيرين: `OWNER_EMAIL` إيميل دخولك، و`OWNER_PASSWORD` كلمة سر من 10 حروف أو أكتر.
3. **Deploy**. قاعدة البيانات بتتعمل لوحدها.

**2. Cloudflare (الموقع اللي الناس بتفتحه)**

1. من [dash.cloudflare.com](https://dash.cloudflare.com): **Workers** ← **Import a repository** ← `markode` ← **Deploy**.
2. لو عنوان Netlify مختلف، غيّر `BACKEND` في `wrangler.jsonc`.

متكتبش كلمة السر في أي ملف جوه المشروع، لأنه عام.

## What works

| Part | Address | What it does |
| --- | --- | --- |
| Website | `/` | Quote requests with a file, contact messages, call booking without double booking |
| Client app | `/#login` | Projects and stages, approvals, files, invoices, chat, notifications |
| Team dashboard | `/#admin-login` | Requests, quotes with a private link, projects, tasks, invoices, calendar, chat, roles |
| Cashier | `/#pos-pin` | A private trial shop per browser: sales, returns, stock, count, reports, shift closing. Code `1234` |

**Payments** are confirmed by hand: the client transfers, writes the transfer number, and the team confirms. No card details are collected. Taking cards needs a contract with a payment provider first.

**Forgotten passwords** are sent by email if `RESEND_API_KEY` and `MAIL_FROM` are set. Without them, the team makes a one-time login link from the client's page.

**Before launch:** the privacy and terms pages are drafts and need a lawyer.

## Run it on your computer

Needs Node 20 or newer.

```bash
npm install
OWNER_EMAIL=you@example.com OWNER_PASSWORD=choose-a-long-one npm run dev
```

Open http://localhost:3000. Data is kept in `.data`, so no database setup is needed.

```bash
npm test
```

Set `DATABASE_URL` to an empty database to run the same tests against real Postgres.

## Other hosts

`npm start` serves the site and the API from one Node process. Set `DATABASE_URL`, `OWNER_EMAIL` and `OWNER_PASSWORD`, plus `TRUST_PROXY=1` if the host puts a proxy in front.

## Where things are

```
public/              the site: plain JavaScript modules, no build step
  main.js            router, events, forms
  site.js app.js admin.js pos.js    the screens of each part
  scene.js           the 3D line
server/
  routes/            public, client, team, pos
  lib.js             passwords, sessions, roles, limits, files
  schema.js          the database
worker.js            Cloudflare front: pages from Cloudflare, /api passed to Netlify
netlify/functions/   the same API as a Netlify function
test/                API tests
```

Rights and third-party licences: [NOTICE.md](NOTICE.md).
