# CMS open questions

Decisions still owed by product or the Backend Team. The frontend uses the default shown until decided.

| # | Question | Default used | Owner |
|---|---|---|---|
| Q1 | How does the backend tell the frontend to revalidate after changes it makes itself (scheduled article publish, media replacement)? Proposed: `POST /api/revalidate` on the Next.js app with an HMAC-signed body `{ tags: string[] }`, shared secret as a new server env var. | Console revalidates its own publishes; backend-initiated changes appear when caches expire (pages: hours, blog: minutes). | Backend + frontend |
| Q2 | Public URLs for static pages: `/pages/{slug}` or short aliases (`/about`, `/terms`, `/privacy`)? | `/pages/{slug}`; aliases would be redirects, not duplicate pages. | Product/SEO |
| Q3 | Final legal text for Terms, Privacy and Cancellation/Refund in English and Bangla. | Placeholder text marked as sample. | Stayverz legal |
| Q4 | Media CDN host and storage (S3/R2/other), and whether to use `next/image` remote patterns for it. | Plain `<img>` with lazy loading. | Backend/DevOps |
| Q5 | Should legal page publishing need a second approver (Package 1 approvals module)? | Single publisher with mandatory reason and audit. | Product/legal |
| Q6 | Help/FAQ: build as Website Content pages, or a dedicated FAQ module (categories, search)? | Not built. | Product |
| Q7 | Revision retention: are 90 days (autosaves) and 2 years (draft saves) acceptable? Legal-page and publish revisions are kept forever. | As stated. | Product/legal |
| Q8 | Should unpublishing a legal page be allowed at all, or only replacing it? | Allowed with a reason. | Legal |
| Q9 | Custom page slugs: one shared slug for EN and BN (current), or per-language slugs? | Shared slug. | SEO |
| Q10 | Word-level diff between revisions? | Changed field names only. | Product |
| Q11 | Article translations publishing together (EN+BN) or independently? | Independently (Package 1 behaviour). | Product |
