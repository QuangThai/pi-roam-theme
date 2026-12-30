# Inkwell reading surfaces

Inkwell is a quiet Pi Roam theme for long coding conversations on desktop and phone. Keep the existing Inter and monospace stacks, palette accents and the user's type scale. Use weight and whitespace to group content before adding borders or badges.

- `styles/theme.css` and `settings/code-type.ts` own the defaults. Desktop prose is 14px with 1.625 line height; phone prose remains 16px / 24px. In `styles/markdown.css`, inline code follows the sentence at 0.9em; code blocks follow the separate code preference. Balance headings, not streaming paragraphs.
- On phones, keep the table's outside edges flush with prose, leave the scroll controls reachable, and keep the composer fade shallow. Preserve Pi's native horizontal scrolling. Sidebar group spacing is independent; check it with `node scripts/check-rail-spacing.mjs`.
- On phones, reserve 40px for each location and context target without enlarging the glyphs. At a 294–304px composer content width a single picker fits beside them; keep two rows for a separate thinking trigger. Test hit areas with `scripts/next-lab/mobile.mjs` in the disposable lab.
- `web.tsx` loads global styles after the feature modules. Keep their cascade order, including phone, tablet, appearance and print overrides. Preserve keyboard focus and check dialog titles with combining marks and emoji.
- Use `--th-text` and `--th-muted` with the current palette. `palettes/derive.ts` budgets text fading separately from borders. Regenerate with `npm run palettes`; do not hand-edit `styles/palettes.css`.
- Run `npm run verify:full` with Node 26 and Edge, or `npm run verify:ui` for the account-free browser checks alone. Inspect Vietnamese diacritics, inline identifiers, long tables, heading links and the bottom of the transcript in both schemes. Keep screenshots of signed-in labs under ignored `shots/`.
