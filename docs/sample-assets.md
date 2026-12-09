# Sample assets

## Room photos (`public/dev-samples/listings/`)

| File | Content |
| --- | --- |
| `living-room.jpg` | Sunlit living room with sheer curtains |
| `lounge-balcony.jpg` | Lounge with a sofa beside an open balcony |
| `city-balcony.jpg` | Balcony with a lounge chair and city view |
| `bedroom.jpg` | Bright bedroom with a window garden |
| `balcony-doors.jpg` | Open balcony doors with potted plants |

These were extracted from the images embedded in `design_asset/Host journey · Desktop (for developers).svg`. **Usage rights are not confirmed.**

- They are referenced only from sample data under `mocks/host/`, through `samplePhoto()`, which returns `null` when `NODE_ENV` is `production`. Production builds therefore never request them and show the no-photo state instead.
- No component or page references this folder directly. Keep it that way.
- The files still sit in `public/`, so a deployment would upload them. Remove `public/dev-samples/` from any production deployment until the client confirms the rights, or replace the photos with licensed ones.

## People photos (`public/dev-samples/people/`)

`host.png`, `cohost-1.png` and `cohost-2.png` were extracted from the handoff file. Same rules as the room photos: development only, rights unconfirmed.

## Logo (`public/brand/stayverz-logo.svg`)

The header lockup (orange mark and STAYVERZ wordmark) copied as vectors, unchanged, from the client's design file. It is a client brand asset and is used in production.
