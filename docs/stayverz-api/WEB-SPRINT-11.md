# Web Sprint 11 — Languages and their texts on the Stayverz API

`config/live-areas.ts` now lists `languages: true` (API Sprint 55). The page is `/admin/settings/languages`, linked
from the top of Settings. It needs the new console permission `languages.manage` (from the API permission of the
same name, which content managers have), so translators do not need access to the platform settings. The layout is
kept plain on purpose: the redesign will restyle it.

- **Languages**: every language (also switched off) with how much of English it has (number, percent and a bar),
  what is missing, placeholder problems, and who changed it last and when.
  - **Add a language** (switched off until ready, or on straight away), **Change** (names, direction, order),
    **Switch on / off**, **Make default**, **Remove** (not English or the default language).
- **One language** (`?code=bn`): its texts next to English.
  - Tabs All, Missing, Translated, Problems with counts; a section filter showing what is missing in each section;
    search by key or text; paging.
  - **Translate / Change** a text (the English text is shown in the dialog), **Use English** to remove a translation.
  - A translation that drops a placeholder such as `{name}` is marked in red and counted under Problems.
- Downloading and uploading a whole language file stay on the API for now (`/v1/admin/i18n/:lang/export|import`).
