# Promo banners — open questions (Package 3)

| # | Question | Frontend assumption today |
|---|---|---|
| Q1 | **Signed-in targeting.** Audiences `guests`, `hosts` and `new_guests` need to know the visitor, but public pages are cached and the slot reads no cookies. Options: (a) a client-side personalised slot call after load (adds a shift unless space is reserved), (b) edge personalisation, (c) drop these audiences. | Public slots always request `audience=signed_out`, so banners targeting signed-in groups do not show yet. The editor says so. |
| Q2 | Should `maxActive` block publishing when the placement is full, or keep showing the top N by priority? | Top N by priority; publishing is never blocked. |
| Q3 | Should placement keys be immutable after creation? | Changeable only while no live banner uses it (422 `key_in_use`). |
| Q4 | Time zone for the analytics day boundary. | Asia/Dhaka calendar day. |
| Q5 | Retention of raw events. | 30 days; daily aggregates kept indefinitely. |
| Q6 | Should the session id be stored at all, or only the de-duplication hash? | Only needed for the de-duplication key; storing the hash alone is enough. |
| Q7 | Bot filtering list and rate limits. | Backend decides; suggested 120 events/min per IP. |
| Q8 | Does the privacy policy need to mention banner analytics? | No cookies or personal data, so likely not; confirm with the policy owner. |
| Q9 | Homepage and search pages do not exist in the frontend yet. Which team builds them, and should the hero slot be above or below the search box? | Placements are defined; slots render once the pages mount `<PromoSlot>`. |
| Q10 | Should click-throughs to external `https://` URLs be allowed, or only site paths? | Both allowed; external links open in a new tab with `rel="noopener sponsored"`. |
