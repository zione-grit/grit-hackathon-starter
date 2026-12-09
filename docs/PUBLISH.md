# Putting Safe Space online

About 20 minutes. You need: the GitHub repo pushed, a Render account and a Neon account (both free, sign in with GitHub).

## 1. The database (Neon), so nothing is lost

1. Go to **neon.tech** → sign up with GitHub.
2. **Create project**. Name: `safe-space`. Region: the one closest to South Africa (Frankfurt is fine).
3. On the project page, click **Connect**. Copy the **connection string**. It starts with `postgresql://` and ends with `sslmode=require`.
4. Keep it private, like a password. It goes into Render in step 2, nowhere else.

The app makes its own table the first time it starts.

## 2. The app (Render)

1. Go to **render.com** → sign in with GitHub.
2. **New → Blueprint**, pick `grit-hackathon-starter`. Render reads `render.yaml` and creates a **Web Service** called `grit-safe-space`.
3. It asks for these settings:
   - `OPENAI_API_KEY`: the AI key
   - `DATABASE_URL`: the Neon connection string
   - `ADULTS`: `Zione:password1,Leo:password2,Ronel:password3`, with strong passwords (at least 12 characters, different for each person)
4. **Apply**. Wait for the build (2 to 3 minutes), then open the `onrender.com` link.

`SESSION_SECRET` is made by Render automatically.

## 3. Check it works

1. Open the link on a phone. Home should show all the features.
2. **Talk to someone**: send "test". Then open the link + `#adult` (for example `https://grit-safe-space.onrender.com/#adult`), log in, and you should see the request. Take it, reply, mark it done.
3. Restart the service in Render (**Manual Deploy → Restart**). The request should still be there: that means the database works.

## 4. Give Leo and Ronel access

Send each one their name, password and the `#adult` link, privately (not in a group). They can change nothing else.

To add or remove a trained adult: Render → the service → **Environment** → edit `ADULTS` → **Save**. The app restarts by itself.

## Good to know

- **The free plan sleeps** after about 15 minutes with no visitors. The next visit takes up to a minute. Before a presentation, open the link a few minutes early. Paying about $7 a month (Starter plan) keeps it awake.
- **Updates**: every push to `main` on GitHub updates the app automatically.
- **AI costs**: set a monthly spending limit in the OpenAI dashboard. The app also limits checks to 20 per person per hour and 300 a day.
- **Keys and passwords** only ever go in Render's Environment settings, never in the code or a chat.
