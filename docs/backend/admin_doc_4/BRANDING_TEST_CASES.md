# Branding — test cases (Package 4)

✓ = verified against the development mock in the browser or with curl. Others are for the backend and QA in API mode.

## Access

| # | Case | Expected |
|---|---|---|
| A1 | Staff without `branding.view` opens /admin/branding | No-access page; nav item hidden ✓ |
| A2 | `branding.view` only | Read-only: no save, upload, publish or restore buttons |
| A3 | `branding.edit` without `branding.upload` | Identity editable, file cards read-only |
| A4 | `branding.publish` missing | Publish button hidden; API 403 |
| A5 | `branding.rollback` missing | Restore buttons hidden; API 403 |
| A6 | Upload relay with another origin | 403 |
| A7 | `GET /public/branding` without session | 200 published config |

## Identity

| # | Case | Expected |
|---|---|---|
| I1 | Primary #f5d0fe (low contrast) | Contrast list shows failure; Publish disabled; API 422 `contrast` ✓ |
| I2 | Empty display name | 422 `display_name` |
| I3 | Invalid colour `red` | Field error |
| I4 | Save draft | Version +1; public site unchanged ✓ |
| I5 | Two editors save from the same version | Second gets 409 `stale_version` and is told to reload |

## Files

| # | Case | Expected |
|---|---|---|
| F1 | SVG with `<script>` or `onload` | 422 `svg_unsafe` ✓ |
| F2 | JPEG in any slot | 415/422 `file_type` ✓ |
| F3 | Non-square compact logo | 422 `file_dimensions` ✓ |
| F4 | 600×600 PNG as app icon (needs 1024) | 422 `file_dimensions` |
| F5 | File larger than the slot limit | 413 `file_too_large` |
| F6 | PNG renamed to .svg | Detected by content, rule for PNG applies |
| F7 | Valid SVG logo | Previews on light, dark and checkerboard ✓ |
| F8 | "Use default" then save | Slot null; public uses /brand default |
| F9 | Opening an uploaded SVG directly | Served with sandbox CSP and nosniff ✓ (mock route) |

## Publishing and history

| # | Case | Expected |
|---|---|---|
| P1 | Publish with reason | Theme colours, header logo, favicon and manifest change on next request ✓ |
| P2 | Publish without reason | Console blocks it; API 422 `reason_required` |
| P3 | Publish with no changes | 422 `no_changes` |
| P4 | Discard draft | Draft equals published again |
| P5 | Rollback to version 1 | New version "(restored version 1)" goes live ✓ |
| P6 | Rollback to current version | 422 `already_current` |
| P7 | Revision preview | Dialog shows that revision's logos and colours ✓ |
| P8 | Audit log | Publish and rollback appear as sensitive events with reason |

## Resilience

| # | Case | Expected |
|---|---|---|
| R1 | Branding API down | Site renders with Stayverz defaults |
| R2 | Published brand colours | Theme resolver still enforces its contrast pairs |
| R3 | Host Dashboard | Shows the published logo; layout unchanged |
