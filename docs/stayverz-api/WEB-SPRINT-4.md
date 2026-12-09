# Web Sprint 4 — Categories & amenities

A new page, **Operations → Categories & amenities** (`/admin/listing-categories`), on the Stayverz API (API Sprint 48).
It needs the console permission `listings.manage` (API: `catalog.manage`).

- **Categories:** the tree of Stays / Services / Experiences and their sub-categories, with English and Bangla names,
  icon, order, how it is booked, the default cancellation policy, "has room types" (hotels, resorts) and how many
  listings use each. Add, edit, add a sub-category, hide or show. Hidden categories stay on existing listings but are
  not offered to new ones.
- **Custom fields:** the extra questions a category asks the host (text, number, yes/no, one or several choices,
  date), required or not, shown to guests or not. Sub-categories inherit them. A field's key and type cannot change.
- **Amenities:** by group, with how many listings have each; add, edit, hide.

The older "Listing setup" page still shows sample settings; it moves to the API with the platform settings.

Fixes in this package: listing locations no longer show a lone "," when a migrated listing has no area or city (the
district or street line is used, or "Location not set").
