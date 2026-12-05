# Personal site: design direction ("the field notebook")

Status: proposed. Applies to the personal pages served at `/` and its sibling routes (ADR-027, ADR-028). It does not change the town at `/world`.

## Why this exists

The first personal site was functional but read as a template: a large heading, one paragraph, one picture, a row of links, then pages that each repeated the same heading-and-lead shape. Nothing on it could only have come from one person, and nothing on it grew.

## What the research says (and what we took from it)

Sources were read in December 2026. Most are essays about sites rather than the sites themselves, so the specific traits below are as reported by those essays, not first-hand visits.

| Idea | Source | What we do with it |
|---|---|---|
| The site is a personal place, not a product. "UX before plumbing", "have fun", "document", "make what you need". | [IndieWeb principles](https://indieweb.org/principle) | No calls to action, no pitch. Plain first-person voice. A colophon and a workshop log document how the place is made. |
| Topography over timelines. Notes carry a growth stage (seedling, budding, evergreen) and are allowed to be unfinished. | [Maggie Appleton, A Brief History & Ethos of the Digital Garden](https://maggieappleton.com/garden-history) | Projects and log entries are labelled with honest growth stages. The index of pages is a table of contents, not a grid of cards. |
| A /now page: a snapshot of what you are doing, with a date. | [Derek Sivers, /now](https://sive.rs/now2) | "Pinned notes" on the home page, with an optional "last tended" date. |
| Handmade, imperfect, one author; time-aware oddities such as sites only open by day or by night. | [Figma, Making space for a handmade web](https://www.figma.com/blog/making-space-for-a-handmade-web/) | The picture on the home page follows the visitor's clock. Pinned notes sit slightly off-square. |
| The site as a yearly playground, built under constraints. | [web.dev, Lynn Fisher](https://web.dev/blog/community-highlights/lynn-fisher) | All artwork is a handful of rectangles and a palette. Constraints are part of the style. |
| Author-centred, hobby-centred; the webmaster as host and guide; links pages and trails. | [The small web](https://neustadt.fr/essays/the-small-web/) | Every page ends with "turn the page" links, so the site reads in sequence like a notebook as well as by menu. |
| Gardens are "imperfect by design", idiosyncratic rather than uniform. | [MIT Technology Review](https://www.technologyreview.com/2020/09/03/1007716/digital-gardens-let-you-cultivate-your-own-little-bit-of-the-internet/amp/) | No uniform card system. Each kind of content gets its own layout. |

Patterns we deliberately did not copy: custom cursors, 3D avatars, scroll-jacking and confetti. They are impressive and impersonal. A personal corner earns attention with content that only its owner has.

## The idea

The site is the owner's field notebook, kept on dotted paper. A notebook has margins, dates, half-finished entries and a table of contents. That gives the pages one shared structure without making them identical.

1. **Spread layout.** Every page has a narrow left rail (folio number, kind of page, dates, growth stage) and a reading column. The rail is where the "lived-in" facts go. On narrow screens the rail becomes a strip above the text.
2. **Real material only.** Nothing is invented. The workshop log is built from the repositories' own history (commit dates, ADR titles). Items that only the owner can supply live in `src/client/content/profile.ts` and render nothing until filled.
3. **Growth stages, honestly.** Seedling (rough, just planted), budding (taking shape), evergreen (settled). The owner sets them in `src/client/content/projects.ts`.
4. **Navigation as trails.** Header links stay for plain access. Every page also ends with previous and next links, and the home page has a table of contents with folio numbers. The town is the last entry on that list.
5. **Type with a voice.** Pixelify Sans for titles, Press Start 2P for tiny labels (sized to stay legible), the system serif for reading, and monospace for dates. No new font files.
6. **Small rewards.** The sun or moon in the home picture is a button that tries a different hour. The globe turns. Nothing else moves except in response to the visitor.

## Rules for future changes

- Colours come from theme variables only (`CLAUDE.md`). No hex values in components or CSS.
- No cards in equal grids, no gradients, no glass effects, no dashboards.
- Motion is limited to transform and opacity, in pixel steps, and stops under `prefers-reduced-motion`.
- New personal facts go in `content/profile.ts`, `content/projects.ts` or `content/logbook.ts`, never inline in a component.
- If something would have to be invented to fill a layout, leave the layout empty instead.
