# Theme architecture

Status: **frontend implemented.** The default theme is the Figma design system, unchanged. The backend theme endpoints are **PROPOSED**. There is no Admin UI yet.

## Layers

1. **Semantic tokens:** CSS variables `--sv-<token>` in `:root`, in `app/globals.css`. Their values are the Figma colors.
2. **Tailwind `@theme`** colors reference those variables. Both the existing utility names (`bg-primary`, `text-ink`, `bg-teal-tint`, …) and the semantic aliases (`text-primary-foreground`, `bg-secondary`, `bg-accent`, `bg-background`, `text-info`, …) resolve to the same variable. Components never hard-code hex values. Shadows and overlays use `color-mix()` on the variables.
3. **TypeScript mirror:** `lib/theme/tokens.ts` holds `THEME_DEFAULTS`, the list of tokens and the contrast pairs. Its values must match `globals.css`.

## Default token values

| Token | Value | Tailwind name(s) |
|---|---|---|
| primary | `#cc4a17` | `primary` |
| primary-hover | `#a8380f` | `primary-strong` |
| primary-bright | `#ec5a24` | `primary-bright` |
| primary-tint | `#fdeee8` | `primary-tint` |
| primary-foreground | `#ffffff` | `primary-foreground` |
| secondary | `#f6f7f8` | `secondary` |
| secondary-foreground | `#171717` | `secondary-foreground` |
| accent | `#0e7c79` | `teal`, `accent` |
| accent-hover | `#0a5f5d` | `teal-strong` |
| accent-tint | `#e7f4f3` | `teal-tint` |
| accent-foreground | `#ffffff` | `accent-foreground` |
| background | `#ffffff` | `background` |
| surface | `#ffffff` | `surface` |
| surface-subtle | `#f6f7f8` | `surface-subtle` |
| text-primary | `#171717` | `ink` |
| text-secondary | `#33383b` | `ink-secondary` |
| text-subtle | `#6b7177` | `ink-subtle` |
| text-disabled | `#a6abb0` | `ink-disabled` |
| logo-ink | `#333333` | `logo-ink` |
| border | `#e6e8ea` | `border` |
| border-strong | `#d9dce0` | `border-strong` |
| success | `#217a52` | `success` |
| success-bright | `#2e9e6b` | `success-bright` |
| success-tint | `#e8f5ee` | `success-tint` |
| warning | `#a8620a` | `warning` |
| warning-tint | `#fdf3e1` | `warning-tint` |
| error | `#c93a3a` | `danger` |
| error-tint | `#fbebeb` | `danger-tint` |
| info | `#0e7c79` | `info` (the design system has no info color, so it uses the accent) |
| info-tint | `#e7f4f3` | `info-tint` |
| star | `#f5a623` | `star` |

Exact variable and Tailwind names are in `app/globals.css`.

**Kept as fixed white:** the white mark of the brand loader, and the text on the ink-colored button and the toast. These are part of the design, not theme colors.

**No dark mode.** The design system defines only one (light) theme, so none is built. Adding one would mean a second set of `--sv-*` values under a selector, with no component changes.

## How backend theme changes apply (PROPOSED backend)

1. Admin saves token values. `GET /public/platform/config` returns them in `theme.tokens`, as token name → hex color.
2. The root layout (`app/[lang]/layout.tsx`) gets the config (`getTheme()`, cached for minutes) and resolves it (`lib/theme/resolve.ts`):
   - only known tokens with valid hex colors are accepted (`#rgb` or `#rrggbb`), and the rest are dropped;
   - WCAG contrast is checked for the pairs in `CONTRAST_PAIRS` (4.5:1 for text). If any pair fails, the whole server theme is ignored and the defaults stay, so a bad save cannot make the app unreadable.
3. Values that differ from the defaults are rendered on the server as `<style id="stayverz-theme">:root{--sv-…}</style>` in `<head>`. They are in the first HTML byte, so there is no flash.
4. If the backend is unavailable, or in mock mode, the defaults from `globals.css` apply and nothing is injected.
5. New values appear within the config cache lifetime, or at once after a purge webhook calls `revalidateTag` (**TBD**).

`lib/theme/color.ts` provides `isHexColor`, `normalizeHex` and `contrastRatio`. The backend should run the same validation when saving and when previewing.

## Proposed endpoints

| Method | Path | Auth | Body | 200 |
|---|---|---|---|---|
| GET | `/public/platform/config` | none | – | `PlatformConfig` (includes `theme`) |
| GET | `/admin/theme` | admin | – | `PlatformTheme` |
| PATCH | `/admin/theme` | super admin | `ThemePatch` | `PlatformTheme` (422 with contrast issues if it fails) |
| POST | `/admin/theme/preview` | admin | `ThemePatch` | `ThemePreview` (a short-lived preview id, plus contrast issues) |
| POST | `/admin/theme/reset` | super admin | – | `PlatformTheme` (back to the defaults above) |
| GET | `/admin/theme/presets` | admin | – | `ThemePreset[]` |

Types: `types/platform/index.ts` and `types/platform/admin.ts`.
