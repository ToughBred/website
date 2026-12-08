# ToughBred website — open items

Everything here must be resolved before launch. On the site, every unconfirmed placeholder is drawn with a **dashed outline** (`.todo`), so you can spot them on the page. When you confirm one, replace the text and remove its `<span class="todo">…</span>` wrapper.

## 1. Copy placeholders

These are the only ones left on the site:

| Page | Placeholder | File |
|---|---|---|
| Contact | `[1 business day]` (subhead) | `content/contact.html` |
| Contact | `[Calendar booking link]` (side panel) | `content/contact.html` |
| Contact form | `[1 business day]` (success message) | `layouts/partials/contact-form.html` |
| About | `[Founder story — to confirm with Tobi. Suggested draft:]` and `[Tobi / full name]` | `content/about.html` |
| About | `[city]`, `[across Africa and beyond — confirm]` | `content/about.html` |

Also check this line: the GymPortal card on Home and Products says "…how you manage members, staff, branches, membership subscription", which has no "and" and no full stop.

The copy doc's testimonials section ("Results our clients feel") was removed on request. Add it back once real, approved case studies exist.

## 2. Deploy and forms (Cloudflare)

The site runs as one Cloudflare Worker (`wrangler.toml`). It serves the built site and runs the form relay at `/api/form`, which forwards submissions to Slack. The Slack webhook is a Cloudflare secret, never in the website's code. Step-by-step guide: `relay/README.md` › Deploy on Cloudflare.

- [ ] `npx wrangler login`, then `make deploy`.
- [ ] `npx wrangler secret put SLACK_WEBHOOK_URL`.
- [ ] Test the contact form on the workers.dev address (add that address to `ALLOWED_ORIGINS` first).
- [ ] Add toughbred.com to Cloudflare and switch its nameservers, then uncomment `routes` in `wrangler.toml` and run `make deploy`.
- [ ] Remove the workers.dev address from `ALLOWED_ORIGINS`, redeploy, and send a test from https://toughbred.com/contact/.
- [ ] Once the domain is on Cloudflare, remove it from Vercel.
- [ ] Optional: a rate-limiting rule on `/api/form`, and a `www` → bare-domain redirect.

**Spam protection** is built in. Each form carries two invisible checks, and the relay drops anything that fails either one:
- A **honeypot field** (`fax`), hidden from people and screen readers. Spam bots fill in every field they find, so a filled-in honeypot means a bot.
- A **page-load timestamp** (`_t`). Submissions sent less than 3 seconds after the page opened are bots.

Bots get a normal "ok" reply, so they can't tell they were caught, and nothing reaches Slack.

## 3. Assets

- **Open Graph image**: `og:image` currently uses the 512px app icon. Supply a 1200×630 share image and point to it in `layouts/partials/head.html`.
- **Picket lockup**: the site uses the Picket mark (`static/images/products/picket-mark-on-dark.svg`). Confirm the mark is right, or supply the preferred lockup. The Picket kit's amber is shown only in the logo, never as a UI colour.
- **GymPortal logo**: built from `docs/gymportal-logo.png`, with the black background removed and served as WebP plus a PNG fallback. Supply a vector version if one exists.
- **Photography**: none is used, by design. If you want founder or team photos on About later, supply real ones; no stock imagery.

## 4. Legal pages

The Privacy Policy (`/privacy/`) and Terms of Use (`/terms/`) use the text from `docs/Privacy-Policy-and-Terms-of-Use.md` word for word. Both are linked from the footer of every page, and the Privacy Policy is linked from both forms ("By submitting, you agree to our Privacy Policy.").

- [ ] Have a Nigerian data protection lawyer review both pages (the drafts say so).
- [ ] Privacy section 4 now names Cloudflare as the host (it said Vercel), and its "Last updated" date is 8 December 2026. It also says "the service that receives our website forms" without naming it. That is the relay on Cloudflare plus Slack, and Slack stores messages outside Nigeria. Consider naming them.
- [ ] Both pages mention a "stability check". The site offers it through the contact form, not a separate form. The wording works, but check it reads as you intend.
- [ ] Have a plan for breaches: the NDPC must be told within 72 hours.
- [ ] When the text changes, update `updated:` in the page's front matter (it drives "Last updated").

## 5. Brand values to confirm

- **Status colours** were sampled from the brand-guideline PDF, not given as hex values in the book. Confirm them: success `#49C298`, warning `#EDBD64`, error `#EC7762`.
  - For WCAG AA contrast, the site uses darker or lighter shades for form errors: `#F08C7B` on dark and `#B8412E` on light.
- Muted text and border shades derived for AA contrast (in `static/css/tokens.css`): `#9AA7B4` and `#4A5968` muted text, `#5A6E84` and `#7A8896` borders.

## 6. Microcopy I added (not in the copy doc)

Please approve or rewrite these:

- "Skip to content" (skip link, every page)
- "Menu" (mobile menu button)
- "(opens in a new tab)": visually hidden, read by screen readers on the GymPortal and social links
- "(optional)" after optional form labels
- "Select…" as the first option of each dropdown
- Field errors: "Please fill this in.", "Enter an email address like name@company.com.", "Choose an option."
- Form status labels: "Sent" and "Not sent"
- "by ToughBred" under each product name (the copy doc's designer note asks for this)
- "Announcement", the screen-reader name of the Picket banner
- "404", a small label above the 404 page headline
- "Legal" (label above the legal page titles) and "On this page" (their contents list)
- Section labels where the copy doc gives a section name but no H2:
  - What you get
  - Ways to work with us
  - Getting started
  - What we look at, How it works (Cost Reduction)
  - Where we are
  - Prefer email?

## 7. Before launch

- Confirm `baseURL` in `hugo.toml` (`https://toughbred.com/`). It must match the domain the site goes live on, because canonical links, the sitemap and share images are built from it.
- Re-run Lighthouse and axe after the placeholders are filled in (see README → Quality checks).
