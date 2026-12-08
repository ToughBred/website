# ToughBred website

A static marketing site built with Hugo. It uses no theme and no front-end framework: plain semantic HTML, hand-written CSS and about 90 lines of vanilla JS (the mobile menu and form validation).

Open items (placeholders, prices, legal pages, the form endpoint) are in **[TODO.md](TODO.md)**.

## Run it

Requires Hugo (extended not needed).

```sh
make serve      # dev server with live reload → http://localhost:1313
make build      # production build into public/
make rebuild    # same, ignoring Hugo's caches (use after editing partials/layouts)
make help       # list every command
```

Hosted on Cloudflare as one Worker: the built site plus the form relay at `/api/form` (`wrangler.toml`).

```sh
make deploy     # build, then upload to Cloudflare (run `npx wrangler login` once first)
make cf-dev     # run the site and form relay locally as Cloudflare will, at http://localhost:8787
```

First-time setup (Slack secret, domain) is in **[relay/README.md](relay/README.md)**.

## Where things live

```
hugo.toml                 site config: menu, form endpoint, GymPortal URL, module mounts
content/                  one .html file per page (front matter + HTML body)
layouts/_default/         baseof.html (page shell), single.html
layouts/index.html        home page template
layouts/404.html          404 page
layouts/partials/         every shared piece: header, footer, hero art, cards, forms, diagrams
layouts/shortcodes/       thin wrappers so content files can use partials
static/css/tokens.css     design tokens: fonts, colours, type scale, spacing, motion
static/css/site.css       components, in numbered sections (see the comments at the top)
static/js/site.js         mobile menu + form validation/submit
static/fonts/             self-hosted Space Grotesk, Inter, JetBrains Mono (woff2)
static/images/products/   Picket and GymPortal marks
wrangler.toml             Cloudflare config: serves public/, routes /api/* to the relay
relay/                    the form relay (forwards to Slack) and the deployment guide
branding/                 logo pack (SVGs are inlined from here at build time)
```

## Editing content

Each page is `content/<page>.html`. The two legal pages are Markdown instead (`content/privacy.md`, `content/terms.md`, rendered by `layouts/_default/legal.html`): edit the text as plain Markdown, and change `updated:` in the front matter when you do. Its front matter sets:
- `title`: the short name.
- `seoTitle` and `description`: the browser title and meta description.
- `banner` (optional): the strip above the header. See `content/picket.html`.

The body is plain HTML built from the site's CSS classes, plus shortcodes for the reusable pieces:

```html
{{< marker "02" >}}                                   hex section number
{{< button text="Book a stability review" href="/contact/" arrow="→" >}}
{{< hero-art "shells" >}}                             shells | construct | rightsize | symbol | picket
{{< product-plate name="Picket" mark="picket" … >}}
{{< offer name="…" term="…" body="…" price="…" >}}    one "Ways to work with us" row
{{< cta heading="…" body="…" button="…" href="…" >}}  closing blue band
{{< contact-form >}}  {{< picket-form >}}
{{< include "core-hex" >}}                            any parameter-less partial
```

Use backticks for any parameter that holds a sentence, HTML or a line break, for example ``body=`Some text…` `` or ``term=`<span class="todo">[1–2 weeks]</span>` ``. A `"double-quoted"` value must stay on one line, or Hugo fails with "unterminated quoted string". `.prettierignore` keeps Prettier's format-on-save away from `content/` and `layouts/` for this reason.

**Placeholders.** Wrap unconfirmed copy in `<span class="todo">[…]</span>`, which draws it with a dashed outline. Before launch, remove the wrapper and record the change in TODO.md.

**Navigation** is `[menus.main]` in `hugo.toml`. Footer links are in `layouts/partials/footer.html`.

**Forms** post to `params.formEndpoint` in `hugo.toml`. Field definitions are in `layouts/partials/contact-form.html` and `picket-form.html`. Each field is one `partial "field.html"` call (label, type, required, options, error text).

## Design system in brief

- **Colours:** Forge `#0E1216`, Steel `#161C22`, Slate `#3E5368` (lines only), Signal `#6FA8DC`, Deep Signal `#2F6DA6`, Bone `#E9EDF1`, Cloud `#F5F7FA`. Derived AA-safe shades are in `tokens.css`.
- **Type:** Space Grotesk for headlines, Inter for body text, JetBrains Mono for labels. Fluid `clamp()` scale from `--step--1` to `--step-5`.
- **Motif:** the brand hexagon, used structurally: section markers, honeycomb fields (one or two lit cells at most), and hero art and diagrams drawn in SVG partials.
- **Section grounds:** sections alternate dark (`.section`), Steel (`--steel`), light (`--light` plus `on-light`) and Signal (CTA).
- **Motion:** scroll reveals (CSS scroll-driven, no JS), the breathing lit cell and the Picket flow packets. All of it stops under `prefers-reduced-motion`.

## Quality checks

These need Google Chrome and Node. The tools install into `node_modules/` only (no package.json).

```sh
make check-deps   # once: axe-core + Lighthouse
make preview      # serves the production build on :8088 (leave running)
make a11y         # axe-core, WCAG 2.2 A/AA + best practice, every page at 375 and 1440
make lighthouse   # Lighthouse mobile + desktop scores for every page
make shots        # full-page screenshots at 375/768/1440 into shots/ (needs `make serve`)
```

Last run: every page scored 98–100 for performance, accessibility, best practices and SEO, on both mobile and desktop. axe reported no violations.

`tools/shot.mjs` and `tools/axe.mjs` drive Chrome directly over the DevTools protocol, with no Puppeteer or Playwright needed. `tools/slice.swift` cuts tall screenshots into segments for review.
