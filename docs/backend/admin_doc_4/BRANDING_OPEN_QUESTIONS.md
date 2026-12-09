# Branding — open questions (Package 4)

| # | Question | Frontend assumption until answered |
|---|---|---|
| Q1 | How does the backend tell the frontend to revalidate (`branding` tag)? Same hook as Package 2 `CMS_OPEN_QUESTIONS.md` Q1? | Console actions revalidate themselves; outside changes wait for the cache lifetime (hours). |
| Q2 | Should `PUT /admin/settings/theme` (Package 1) be retired now that colours come from branding, or kept for advanced tokens? | Settings page links to Branding; the theme endpoint is left as it is and brand colours are layered on top. |
| Q3 | Which roles besides Super Admin should get branding permissions by default? | Super Admin only. |
| Q4 | Should role layouts (host, guest, co-host) and JSON-LD read the display name from branding instead of `siteConfig.name`? | Left unchanged (Host Dashboard out of scope); equal while the name is "Stayverz". |
| Q5 | Should pages with their own Open Graph block fall back to the brand OG image when they have no image? | Only the root default uses it. |
| Q6 | Is a per-locale display name (Bangla) needed? | One name for all locales. |
| Q7 | Who generates derived icon sizes (192, 180, 32) from one upload: backend image service or editors? | Editors upload each slot; the frontend uses what it gets. |
| Q8 | Is 30 days the right grace period before purging uploads nothing references? | 30 days (BRANDING_DATABASE_DESIGN.md). |
| Q9 | Should the email logo and colour be editable separately from the site? | Email uses `email_logo` (fallback default) and the primary colour. |
