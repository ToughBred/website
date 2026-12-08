# ToughBred website — common tasks. Run `make help`.
HUGO  ?= hugo
PORT  ?= 1313
URL   ?= http://localhost:$(PORT)
CHECK_PORT ?= 8088
CHECK_URL  := http://127.0.0.1:$(CHECK_PORT)
CHROME_PATH ?= /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
PAGES := / /platform-stability/ /security-partnership/ /build-from-day-one/ /infrastructure-cost-reduction/ /products/ /products/picket/ /about/ /contact/ /privacy/ /terms/ /404.html

.PHONY: help serve build rebuild shots check-deps preview a11y lighthouse cf-dev deploy

help: ## List commands
	@grep -E '^[a-z0-9-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-11s %s\n", $$1, $$2}'

serve: ## Dev server with live reload at http://localhost:1313
	$(HUGO) server --port $(PORT) --disableFastRender

build: ## Production build into public/ (removes stale files first)
	$(HUGO) --gc --minify --cleanDestinationDir

rebuild: ## Full rebuild ignoring caches (use after changing partials/layouts)
	$(HUGO) --gc --minify --cleanDestinationDir --ignoreCache

shots: ## Screenshot every page at 375/768/1440 into shots/ (needs `make serve` running)
	@mkdir -p shots
	@for p in $(PAGES); do \
	  n=$$(echo $$p | tr '/' '-' | sed 's/^-//;s/-$$//;s/\.html//'); [ -z "$$n" ] && n=home; \
	  for w in 375 768 1440; do node tools/shot.mjs "$(URL)$$p" $$w shots/$$n-$$w.png; done; \
	done

check-deps: ## Install the quality-check tools (axe-core, Lighthouse) into node_modules/, not saved anywhere else
	npm install --no-save --no-package-lock axe-core lighthouse@12

preview: build ## Serve the production build at http://127.0.0.1:8088 (for a11y/lighthouse)
	cd public && python3 -m http.server $(CHECK_PORT) --bind 127.0.0.1

a11y: ## axe-core WCAG 2.2 AA check on every page at 375 and 1440 (needs `make preview` running)
	node tools/axe.mjs $(addprefix $(CHECK_URL),$(PAGES))

lighthouse: ## Lighthouse scores, mobile + desktop, for every page (needs `make preview` running)
	@for p in $(PAGES); do for f in mobile desktop; do \
	  extra=""; [ $$f = desktop ] && extra="--preset=desktop"; \
	  CHROME_PATH="$(CHROME_PATH)" ./node_modules/.bin/lighthouse "$(CHECK_URL)$$p" $$extra --quiet --chrome-flags="--headless=new" --output=json --output-path=stdout 2>/dev/null \
	  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const c=JSON.parse(s).categories;console.log(process.argv[1].padEnd(24),process.argv[2].padEnd(8),Object.values(c).map(x=>x.id.slice(0,4)+":"+Math.round(x.score*100)).join("  "))})' "$$p" "$$f"; \
	done; done

cf-dev: build ## Run the site + form relay locally as Cloudflare will, at http://localhost:8787
	npx wrangler dev

deploy: build ## Build, then upload the site and form relay to Cloudflare (run `npx wrangler login` once first)
	npx wrangler deploy
