# ART-003 — Category glyphs

Four transparent, native SVG vectors (64 × 64 viewBox), with a consistent 3.2-unit stroke and antique gold default. Origin: portal and path; heritage: eclipse and thorns; ability: book and star; gift: chalice and flame. No embedded raster, text, external resources or scripts. Use 24–64 CSS px. At 24 px the stroke is 1.2 px. Preview renders on dark and light surfaces; the light version uses wine tint through CSS masking, not a separate SVG.

## Integration suggestion

Use `systems/vileborn/assets/icons/categories/category-origin.svg` (replace origin with heritage, ability or gift). For decorative inline UI icons, use CSS mask with `background-color: currentColor`, and accessible text on the parent control. Standalone img uses fixed antique gold; on light backgrounds prefer the mask. Example:

```scss
.category-glyph {
  display: inline-block;
  width: 24px;
  height: 24px;
  background-color: currentColor;
  mask: var(--category-icon) center / contain no-repeat;
}
```

Set `--category-icon: url("/systems/vileborn/assets/icons/categories/category-origin.svg")` on the relevant component. Suggested foregrounds: #B69A65 on #24212B, #651E2C on #E9E0CE. Do not use a glyph alone to convey a critical state. No TypeScript or SCSS changes are delivered; integration and actual Foundry testing remain pending. Merge catalog changes if independently edited.
