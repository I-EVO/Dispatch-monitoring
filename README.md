# I.EVO Dispatch & Logistics (prototype) on Render

One small Node web service. It serves the app and has one endpoint, `/api/km`. That endpoint asks Claude for road distances: the route km at booking and release, and the km covered from a location update. It has no other dependencies.

## The API key

- The Anthropic API key lives **only** in Render, as the environment variable `ANTHROPIC_API_KEY`. Set it in the Render dashboard. It is not in any file in this folder and must never be committed.
- The browser never sees the key. The page sends only place names to `/api/km`. The server builds the question to Claude and returns just a number and a short note.
- `/api/km` cannot be used as a general Claude proxy:
  - It only accepts the two distance questions.
  - Inputs are capped at 120 characters.
  - Calls from other websites are refused.
  - Each browser address is limited to 10 calls a minute, and the whole server to 500 a day. Both limits can be changed in Render.
- `.env` files are in `.gitignore`. If you run it on your Mac, put the key in your terminal session only (see below), not in a file inside the repo.
- If the key is ever exposed, delete it in the Anthropic Console, create a new one and paste it into Render. The service restarts with the new key.

## Set up, about 10 minutes

### 1. GitHub

Create an empty private repository called `ievo-dispatch` in the I-EVO organization. Then unzip the folder into Downloads and run:

```bash
cd ~/Downloads/ievo-dispatch-render
git init -b main
git add .
git commit -m "I.EVO Dispatch prototype on Render"
git remote add origin https://github.com/I-EVO/ievo-dispatch.git
git push -u origin main
```

Before pushing, check that no key is in the files:

```bash
grep -rnE "sk-ant-[A-Za-z0-9]" . --exclude-dir=.git
```

It should print nothing.

### 2. Render

1. Dashboard, New, Blueprint. Connect the `ievo-dispatch` repository.
2. Render reads `render.yaml` and shows one web service (Starter, Singapore). It asks for `ANTHROPIC_API_KEY`: paste the key there. Apply.
3. Wait until the service shows Live, then open `https://<your-service>.onrender.com/healthz`. It should show `"claude":true`.

To change the key later: the service, Environment, edit `ANTHROPIC_API_KEY`, Save. Render restarts the service.

### 3. Check

1. Open the service address and sign in as Logistics (demo password `ievo@123`).
2. Load demo data from Demo tools and open a DO waiting for trucks. Press "Estimate km with Claude". The km field should fill in.
3. Sign in as Security on a phone and press "Tap to photograph the number plate". The camera should open, because the site is on https.

## Limits of this prototype

- **Data stays in each browser.** Everything is saved in the browser's local storage, so each person and device sees only their own data. A vendor bidding from a phone does not reach Logistics on a laptop. Using it as a shared system needs a database and real logins on the server. This version is for showing and testing the flow.
- **Demo password.** Every demo account uses `ievo@123`, and sign-in is checked in the browser, not on the server. Do not put real vendor or driver data in it.
- **Model.** The model is `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`) and can be changed in Render without code changes.

## Run on your Mac

Needs Node 20 or later.

```bash
cd ~/Downloads/ievo-dispatch-render
export ANTHROPIC_API_KEY=paste-your-key-here
npm start
```

Then open http://localhost:3000. Without the key the app works, and the Claude buttons ask you to type the km.
