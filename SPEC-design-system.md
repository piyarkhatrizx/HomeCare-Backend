# Spec: design-system

## Objective
A Notion-style look for the whole app, in light and dark: calm neutral surfaces, thin borders, no heavy shadows, generous whitespace, text-first tables, and soft colored tags. Every other module builds its pages from these pieces so the app looks like one product.

User: the owner, on a laptop. Phone layout is planned for later (see Boundaries), except the public `/apply` form, which must already work on a phone.

Depends on: nothing. Built right after `storage`.

## Look (the Notion cues)
- **Surfaces:** off-white page (light) / near-black warm gray (dark), no floating shadowed cards; sections separated by thin 1px borders and spacing.
- **Type:** one sans font (Inter, via `next/font`), 14-15px body, tight headings, muted gray for secondary text.
- **Lists as tables:** applicant list is a clean table with subtle row hover, no zebra stripes, a quiet header row, and inline actions that appear on hover.
- **Tags:** statuses and decisions render as soft colored pills (tinted background, darker text of the same hue), like Notion select tags.
- **Chrome:** a slim left sidebar (Applicants, Calling, Settings) plus a content column with a max width; small icons, no big gradients.
- **Motion:** 100-150ms hover and fade only.
- **Theme:** light and dark, following the system setting by default with a manual toggle; choice remembered.

## Tech Stack
Tailwind 4 + CSS variables (tokens), Radix primitives, `next/font`, `next-themes` is NOT added: theme is a class on `<html>` set by a tiny inline script and a toggle component (no dependency). Icons: `lucide-react` (new dependency, needs your OK, see Boundaries).

## Deliverables
1. `styles/tokens.css`: all colors, spacing, radius, type scale as CSS variables, in `:root` and `.dark`. Nothing else in the codebase may hardcode a color.
2. **Status palette:** 10 named colors (gray, brown, orange, yellow, green, blue, purple, pink, red, teal), each defined as background and text for light and dark. Used by status chips and the status color picker.
3. **Components** in `components/ui/`: Button (primary, secondary, ghost, danger), Input, Textarea, Select/Dropdown, Dialog, Toast, Table, Tag/Chip, Tooltip, EmptyState, PageHeader, Sidebar + AppShell, ThemeToggle.
4. `/design-system` showcase page rendering every component in both themes (kept as the visual check; excluded from the sidebar).

## Commands
```
Dev:   npm run dev      # open /design-system, toggle the theme
Build: npm run build
Test:  npm test -- test/ui
Lint:  npm run lint
```

## Project Structure
```
styles/tokens.css
app/globals.css                 -> base styles only, imports tokens
app/layout.tsx                  -> font, theme script, AppShell
app/design-system/page.tsx      -> showcase
components/ui/*.tsx             -> the components above
lib/palette.ts                  -> STATUS_COLORS: name -> css variable names, isStatusColor()
test/ui/palette.test.ts
```

## Code Style
Components are small, take `className`, and use only token variables.
```tsx
export function Tag({ color, children }: { color: StatusColor; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center rounded-[var(--radius-sm)] px-1.5 py-0.5 text-xs font-medium"
      style={{ background: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-fg)` }}
    >
      {children}
    </span>
  );
}
```

## Testing Strategy
Logic only gets unit tests: `isStatusColor` accepts the 10 names and rejects others; every palette color has all four variables (light/dark, bg/fg) defined in `tokens.css` (a test reads the CSS and checks). Visual quality is verified by eye on `/design-system` in light and dark; I will check text contrast of each tag pair (target WCAG AA, 4.5:1) with a small script before calling it done. No screenshot tests.

## Boundaries
- Always: use tokens, never hardcoded colors; support both themes for every component; keep keyboard focus visible and labels on controls.
- Ask first: adding dependencies (`lucide-react`; anything else); changing the 10-color palette names (they are stored in the database).
- Never: put business logic in `components/ui`; copy Talon's blue/glass styling; restyle a page outside this module's components (page-level layout belongs to the module that owns the page).
- Phone layout: not designed here beyond `/apply`; the sidebar will not collapse yet. Planned later as its own task.

## Success Criteria
1. `/design-system` shows every component correctly in light and dark.
2. Switching theme works, persists across reloads, and does not flash the wrong theme on load.
3. All 10 tag colors meet 4.5:1 contrast in both themes.
4. No hex colors outside `tokens.css` (checked with grep in a test).
5. `npm test` and `npm run build` pass.

## Open Questions
1. **Add `lucide-react` for icons?** (small, widely used; alternative is hand-drawn inline SVGs.) I recommend yes.
2. **Accent color:** Notion is mostly neutral with a blue accent for links and focus. Keep blue, or pick another (green, purple)?
3. **Sidebar items:** Applicants, Calling, Settings. Anything else you want visible from the start?
