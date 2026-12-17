# Web Sprint 19 — API integration (Figma A1–A10)

On API Sprint 63 (`/v1/admin/integrations…`). Sidebar: Platform → **API integration** (super admins only:
console permission `integrations.manage` ← API `integrations.manage`).

## List (`/admin/integrations`, A1)

- Header: Activity log, Add custom API, **Add integration** (catalogue panel, A2: search, category chips, Connected
  chip or Set up, "Company not in the list?" → custom API).
- Red banner when an integration is failing.
- Tiles: Connected (live ones), Needs attention (failing · keys due), Calls today (success rate), Not connected.
- Tabs: All · Connected · Needs attention · Not connected · Paused; category tabs; table with service, used for,
  environment, health (keys due in N days), last call, Connect / Finish set-up.

## Connect dialog (A3–A5)

1. **Keys**: Test / Live switch, the company's fields (secrets as password boxes with an eye; saved secrets show
   `Saved ••••1234 · leave empty to keep`), base URL, callback URL with Copy.
2. **Test**: each check Passed / Failed / Not checked with how to fix; Continue only when nothing failed.
3. **Use and go live**: uses, show at checkout and daily limit (payments), environment. Live needs the Live keys
   and a passed Live test (the API refuses otherwise and the dialog says why).

## Custom API (A6)

Name, category and label, base URL, sign-in method (API key + header name, OAuth 2.0 + token URL, Basic), keys,
test request (method + path). Saved only if the test request answers 2xx; otherwise the failed checks show.

## Details (`/admin/integrations/:code`, A7–A10)

- Header: health badge, live since; Test now (results in a dialog), Pause / Resume, Edit settings.
- Red failing banner with the failed checks (A10); amber banner when keys are due.
- Tiles: calls today, average reply (24 h), last error, environment.
- Tabs: **Overview** (used for, checkout, daily limit, last test, recent calls, connection + callback) · **Keys**
  (masked keys for both environments, last changed, 90-day rule, previous keys until, Rotate keys (A9), Disconnect
  with typed name) · **Logs** (A8: failed/succeeded and sent/received filters, row → side panel with request and
  reply, no secrets) · **Usage** (calls per day, 14 days).

## Honest limits

- Payment companies, NID check, maps and the AI assistant: keys are saved and tested here, but those features keep
  the server settings until their adapters switch over. SMS gateway, Twilio, WhatsApp, speech to text, Facebook and
  captcha use these keys now. The screens say so.
- The test does not move money (no ৳10 test payment yet); "Signed in" is checked for custom APIs only.
- The A10 buttons "Retry failed calls" and "Send to manual review" come with the NID adapter.

## Files

- `app/[lang]/admin/integrations/page.tsx`, `app/[lang]/admin/integrations/[code]/page.tsx`
- `features/admin/components/integrations.tsx`, `features/admin/integration-actions.ts`, `features/admin/integration-ui.ts`
- `services/stayverz/integrations.ts`
- `config/admin-navigation.ts`, `config/admin-permissions.ts`, `config/permission-map.ts`
- `messages/en.json`, `messages/bn.json`: `admin.integrations.*`, `admin.nav.apiIntegration`,
  `admin.permission.integrations.manage` (4249 texts)
