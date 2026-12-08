# Form relay and Cloudflare deployment

The website's contact and Picket forms post to `/api/form`. The relay (`worker.js`) checks each submission and forwards it to Slack as a formatted message.

The whole site runs as one Cloudflare Worker, configured in `../wrangler.toml`. Cloudflare serves the Hugo build (`public/`) as static files, and runs `worker.js` only for `/api/*`. The relay's code and the Slack webhook stay on Cloudflare and are never sent to visitors' browsers.

```
visitor ──▶ toughbred.com ──▶ Cloudflare Worker ─┬─ /api/form ──▶ worker.js (holds the Slack webhook as a secret) ──▶ Slack
                                                 └─ everything else ──▶ files from public/
```

**Why not post straight to Slack?** A Slack incoming-webhook URL works like a password: whoever has it can post anything into your channel. The website's HTML is public, so the URL can't go there.

## What it does

- Accepts posts only from the site's own origins (`ALLOWED_ORIGINS`).
- **Spam guards:**
  - Honeypot: a hidden `fax` field. People never see it; bots fill it in.
  - Speed check (`_t`): a submission less than 3 seconds after page load is treated as a bot.
  - Bots get a normal "ok" response, so they can't tell what caught them, and nothing is posted.
- **Checks every field:**
  - Required fields must be filled in, and email addresses must look like emails.
  - Dropdown values must be one of the real options.
  - Each field is capped at 4,000 characters.
  - Fields the form doesn't define are ignored.
- **Escapes all user text,** so a submission can't add `@channel` pings, disguised links or formatting to your Slack message.

## Deploy on Cloudflare

You need a Cloudflare account (the free plan is enough), Hugo and Node.js. Run every command from the project root. `npx` downloads Wrangler, Cloudflare's command-line tool, the first time. Nothing is added to the project.

### First deploy

**1. Log in to Cloudflare** (opens your browser, once per computer):

```sh
npx wrangler login
```

**2. Build and upload the site:**

```sh
make deploy        # runs `hugo --gc --minify --cleanDestinationDir`, then `npx wrangler deploy`
```

It prints the site's temporary address, like `https://toughbred-website.<your-subdomain>.workers.dev`. The pages work there now. The forms don't yet.

**3. Give the relay the Slack webhook.** It is stored encrypted on Cloudflare, never in a file:

```sh
npx wrangler secret put SLACK_WEBHOOK_URL     # paste the webhook when asked
```

**4. Test the forms on the temporary address.** The relay only accepts posts from the addresses in `ALLOWED_ORIGINS`. In `wrangler.toml`, add the workers.dev address from step 2 to that list (comma-separated, no trailing slash), then run `make deploy` again. Open `/contact/` on that address, wait a few seconds, and send the form. You should see "Sent" on the page and the message in Slack.

### Your domain

**5. Add toughbred.com to Cloudflare.** In the dashboard, choose **Add a domain**, enter `toughbred.com` and pick the Free plan. Cloudflare then shows two nameservers. At the company where you bought the domain, replace its nameservers with those two. This can take from a few minutes to a day to take effect. Cloudflare emails you when the domain is active.

If the domain still points at Vercel, the old site stays up until the nameservers switch. After that, remove the domain from your Vercel project.

**6. Connect the domain to the site.** In `wrangler.toml`, uncomment the `routes` block, then run `make deploy`. Cloudflare creates the DNS records and the HTTPS certificate for `toughbred.com` and `www.toughbred.com` itself.

**7. Tidy up.** In `wrangler.toml`, remove the workers.dev address from `ALLOWED_ORIGINS` and run `make deploy`. Then send one more test from `https://toughbred.com/contact/`.

### After that

- **To publish changes:** edit, then run `make deploy`.
- **To try the site and forms locally first:** run `make cf-dev`, then open `http://localhost:8787`. For the form to work there, create a `.dev.vars` file in the project root (it is in `.gitignore`) containing:

  ```
  SLACK_WEBHOOK_URL=<the webhook>
  ALLOWED_ORIGINS=http://localhost:8787
  ```

  Local tests post real messages to Slack.
- **To watch the relay's live log:** `npx wrangler tail`. Then send a form. The response codes mean:
  - **403:** the page's address isn't in `ALLOWED_ORIGINS`. Check `https://` and `www.`.
  - **500 "not configured":** the `SLACK_WEBHOOK_URL` secret is missing. Repeat step 3.
  - **502:** Slack refused the message, so the webhook may have been removed in Slack.

### Optional

- **Rate limit:** in the dashboard, open your domain, then **Security › WAF › Rate limiting rules**. Add a rule for requests whose URI path is `/api/form`, for example 5 a minute per IP. The free plan includes one rule.
- **One address:** both `toughbred.com` and `www.toughbred.com` serve the site. To send `www` to the bare domain, add a **Redirect Rule** under your domain's **Rules**.
- **Deploy on every Git push:** you can connect a repository to the Worker in the dashboard (**Settings › Builds**). The build then runs on Cloudflare, so it needs Hugo in Cloudflare's build environment and `branding/` committed to the repository (it is in `.gitignore` today). `make deploy` from your computer avoids both.

## If the webhook leaks

In Slack, open the app's **Incoming Webhooks** page, remove the webhook and add a new one. Then run `npx wrangler secret put SLACK_WEBHOOK_URL` with the new URL. The change applies immediately, and nothing on the website needs to change.
