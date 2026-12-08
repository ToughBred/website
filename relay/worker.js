/*
  ToughBred form relay — receives the website's form posts and forwards them to Slack.

  Why this exists: a Slack incoming-webhook URL is a secret. If it sat in the website's HTML,
  anyone could read it and post anything into the channel. This relay keeps it server-side
  (as the SLACK_WEBHOOK_URL secret), checks each submission, and sends a formatted message.

  Runtime: Cloudflare Workers (standard Fetch API, no dependencies). The site's Worker
  (../wrangler.toml) serves public/ as static assets and sends only /api/* here; this file
  answers /api/form and returns 404 for any other /api/ path.

  Environment:
    SLACK_WEBHOOK_URL  (secret)  https://hooks.slack.com/services/…
    ALLOWED_ORIGINS    (var)     comma-separated, e.g. "https://toughbred.com,https://www.toughbred.com"
    ASSETS             (binding) the site's static files, from wrangler.toml [assets]

  Responses: 200 {ok:true} on success (also, silently, for detected bots), 4xx {ok:false,error} for
  bad input, 502 if Slack refused. The site shows its success message on any 2xx.
*/

const MIN_FILL_MS = 3000;          // faster than this from page load = a bot
const MAX_AGE_MS = 1000 * 60 * 60 * 24; // stale page / replayed token
const MAX_FIELD = 4000;            // characters per field
const EMAIL_RE = /^[^\s@<>|]+@[^\s@<>|]+\.[^\s@<>|]+$/;

// Fields each form may send, in message order. Anything else is ignored.
const FORMS = {
  contact: {
    title: "New enquiry from the contact form",
    fields: {
      name: { label: "Name", required: true },
      email: { label: "Work email", required: true, email: true },
      company: { label: "Company", required: true },
      website: { label: "Company website" },
      help: { label: "Needs help with", required: true,
        oneOf: ["Platform stability", "Security", "Building a new product", "Reducing infrastructure costs", "Not sure yet"] },
      message: { label: "What’s going on", required: true, long: true },
    },
  },
  "picket-design-partner": {
    title: "New Picket design partner application",
    fields: {
      name: { label: "Name", required: true },
      email: { label: "Work email", required: true, email: true },
      company: { label: "Company and website", required: true },
      platform: { label: "Platform", required: true,
        oneOf: ["Wallet", "Lending", "Remittance", "Payments", "Crypto on/off-ramp", "Other"] },
      language: { label: "Backend language", required: true,
        oneOf: ["Go", "Node.js", "PHP/Laravel", "Python", "Other"] },
      security: { label: "Security handled by", required: true,
        oneOf: ["Backend engineers", "SRE/DevOps", "Dedicated security team", "Nobody yet"] },
      notes: { label: "Anything we should know", long: true },
    },
  },
};

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/form") {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    }
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return json({ ok: false, error: "method" }, 405, cors);
    if (!cors["Access-Control-Allow-Origin"]) return json({ ok: false, error: "origin" }, 403, cors);
    if (!env.SLACK_WEBHOOK_URL) return json({ ok: false, error: "not configured" }, 500, cors);

    let data;
    try { data = await request.formData(); } catch { return json({ ok: false, error: "body" }, 400, cors); }

    // Spam guards. Bots get a normal-looking 200 so they don't learn what tripped them.
    const t = Number(data.get("_t"));
    const age = Date.now() - t;
    if (str(data.get("fax")) || !t || age < MIN_FILL_MS || age > MAX_AGE_MS) return json({ ok: true }, 200, cors);

    const form = FORMS[str(data.get("form"))];
    if (!form) return json({ ok: false, error: "form" }, 400, cors);

    const rows = [];
    for (const [key, f] of Object.entries(form.fields)) {
      const v = str(data.get(key)).trim();
      if (!v) { if (f.required) return json({ ok: false, error: `missing ${key}` }, 400, cors); continue; }
      if (v.length > MAX_FIELD) return json({ ok: false, error: `too long ${key}` }, 400, cors);
      if (f.email && !EMAIL_RE.test(v)) return json({ ok: false, error: "email" }, 400, cors);
      if (f.oneOf && !f.oneOf.includes(v)) return json({ ok: false, error: `invalid ${key}` }, 400, cors);
      rows.push({ label: f.label, value: v, long: f.long, email: f.email });
    }

    const res = await fetch(env.SLACK_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slackMessage(form.title, rows, request)),
    });
    if (!res.ok) return json({ ok: false, error: "slack" }, 502, cors);
    return json({ ok: true }, 200, cors);
  },
};

/* Slack Block Kit message. All user text is escaped so it can't inject links, mentions
   (@channel) or formatting; emails are the only thing turned into a link. */
function slackMessage(title, rows, request) {
  const short = rows.filter(r => !r.long);
  const long = rows.filter(r => r.long);
  const name = rows.find(r => r.label === "Name")?.value || "Someone";
  const blocks = [
    { type: "header", text: { type: "plain_text", text: title.slice(0, 150) } },
    { type: "section", fields: short.slice(0, 10).map(r => ({
      type: "mrkdwn",
      text: `*${r.label}*\n${r.email ? `<mailto:${esc(r.value)}|${esc(r.value)}>` : esc(r.value)}`.slice(0, 2000),
    })) },
    ...long.map(r => ({ type: "section", text: { type: "mrkdwn", text: `*${r.label}*\n${quote(esc(r.value))}`.slice(0, 3000) } })),
    { type: "context", elements: [{ type: "mrkdwn",
      text: `Sent from ${esc(request.headers.get("Referer") || "the website")} · ${new Date().toUTCString()}` }] },
  ];
  return { text: `${title}: ${esc(name)}`, blocks }; // `text` is the notification preview
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const h = { "Vary": "Origin" };
  if (allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Accept, Content-Type";
  }
  return h;
}

const str = v => (typeof v === "string" ? v.replace(/\r\n?/g, "\n") : "");
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const quote = s => s.split("\n").map(l => "> " + l).join("\n");
const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
