# TRMNL Framework Components Guide

> **Comprehensive reference for the Moltbot Dashboard hackathon project**  
> Display: TRMNL OG 800×480px, 1-bit/2-bit e-ink

## Quick Start

```html
<!DOCTYPE html>
<html>
<head>
  <!-- Required: Inter font for typography -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;350;375;400;450;600;700&display=swap" rel="stylesheet">
  
  <!-- Required: TRMNL Framework CSS -->
  <link rel="stylesheet" href="https://usetrmnl.com/css/latest/plugins.css">
</head>
<body class="environment trmnl">
  <div class="screen">
    <div class="view view--full">
      <div class="layout layout--col">
        <!-- Your content here -->
      </div>
    </div>
  </div>
  
  <!-- Required: TRMNL Framework JS (for data-* attributes like data-value-format) -->
  <script src="https://usetrmnl.com/js/latest/plugins.js"></script>
</body>
</html>
```

## Base Structure

For browser rendering, you need these wrapper elements:

```html
<body class="environment trmnl">
  <div class="screen">
    <div class="view view--full">
      <div class="layout layout--col">
        <!-- Content goes here -->
        <div class="title_bar">...</div>
      </div>
    </div>
  </div>
</body>
```

**Key requirements for browser preview:**
- `body` must have classes `environment trmnl`
- Content wrapped in `div.screen`
- View wrapper `div.view.view--full` (or other size variant)
- Inter font from Google Fonts for proper typography

> **Note:** In TRMNL's markup editor, the platform provides the wrapper elements—you only need to provide the content inside `view`.

---

## Responsive Prefixes

Most utilities support these prefixes:

| Prefix | Description |
|--------|-------------|
| `sm:` `md:` `lg:` | Size breakpoints (mobile-first) |
| `portrait:` | Portrait orientation |
| `1bit:` `2bit:` `4bit:` | Bit-depth variants |
| Combined: `md:portrait:1bit:` | Full pattern |

---

# Layout & Structure

## View
[📖 Docs](https://usetrmnl.com/framework/docs/view)

Controls the overall viewport area.

| Class | Description |
|-------|-------------|
| `view` | Base view container |
| `view--full` | Full screen (800×480) |
| `view--half_horizontal` | Top or bottom half |
| `view--half_vertical` | Left or right half |
| `view--quadrant` | Quarter screen |
| `screen--no-bleed` | Remove outer padding |

**Moltbot Use:** `view--full` for main dashboard. Consider quadrants for mashup layouts.

---

## Layout
[📖 Docs](https://usetrmnl.com/framework/docs/layout)

Container-level layout primitive for page structure.

### Direction
| Class | Description |
|-------|-------------|
| `layout layout--row` | Horizontal layout |
| `layout layout--col` | Vertical layout |

### Alignment
| Class | Description |
|-------|-------------|
| `layout--left` | Align left |
| `layout--center-x` | Center horizontally |
| `layout--right` | Align right |
| `layout--top` | Align top |
| `layout--center-y` | Center vertically |
| `layout--bottom` | Align bottom |
| `layout--center` | Center both axes |

### Stretch
| Class | Description |
|-------|-------------|
| `layout--stretch` | Stretch children both axes |
| `layout--stretch-x` | Stretch horizontally |
| `layout--stretch-y` | Stretch vertically |
| `stretch-x` | Single child stretch horizontal |
| `stretch-y` | Single child stretch vertical |

```html
<div class="layout layout--col layout--stretch">
  <div class="layout layout--row layout--between">Header</div>
  <div class="stretch-y">Main content</div>
  <div>Footer</div>
</div>
```

**Moltbot Use:** Page scaffolding—header row, main content, footer with QR.

---

## Flex
[📖 Docs](https://usetrmnl.com/framework/docs/flex)

Utility-level flexbox for detailed arrangements.

### Direction
| Class | Description |
|-------|-------------|
| `flex flex--row` | Horizontal flex |
| `flex flex--col` | Vertical flex |
| `flex--row-reverse` | Reverse horizontal |
| `flex--col-reverse` | Reverse vertical |
| `inline-flex` | Inline flex container |

### Alignment
| Class | Description |
|-------|-------------|
| `flex--left` `flex--center-x` `flex--right` | Main axis |
| `flex--top` `flex--center-y` `flex--bottom` | Cross axis |
| `flex--between` | Space between items |
| `flex--around` | Space around items |
| `flex--evenly` | Equal space |

### Stretch & Shrink
| Class | Description |
|-------|-------------|
| `flex--stretch` | Stretch all children |
| `stretch` `stretch-x` `stretch-y` | Child stretch |
| `no-shrink` | Prevent child from shrinking |
| `grow` | Allow child to grow |
| `flex-none` | No flex grow/shrink |

### Wrapping
| Class | Description |
|-------|-------------|
| `flex--wrap` | Allow wrapping |
| `flex--nowrap` | No wrapping |
| `flex--wrap-reverse` | Reverse wrap |

### Item Controls
| Class | Description |
|-------|-------------|
| `self--start` `self--center` `self--end` | Self alignment |
| `order--first` `order--last` | Reorder items |
| `basis--20` `basis--24` `basis--36` | Flex basis |

```html
<div class="flex flex--row flex--between flex--center-y gap gap--small">
  <div class="no-shrink">Fixed left</div>
  <div class="grow">Flexible middle</div>
  <div class="no-shrink">Fixed right (QR)</div>
</div>
```

**Moltbot Use:** Metric cards row, session list items, header layout.

---

## Grid
[📖 Docs](https://usetrmnl.com/framework/docs/grid)

CSS Grid layout system.

### Column Count
| Class | Description |
|-------|-------------|
| `grid--cols-2` | 2 columns |
| `grid--cols-3` | 3 columns |
| `grid--cols-4` | 4 columns |
| `grid--cols-{n}` | Any number |

### Column Spans
| Class | Description |
|-------|-------------|
| `col--span-1` | Span 1 column |
| `col--span-2` | Span 2 columns |
| `col--span-{n}` | Span n columns |

### Column/Row Layout
| Class | Description |
|-------|-------------|
| `col` | Vertical layout in grid |
| `col--start` `col--center` `col--end` | Vertical alignment |
| `row` | Horizontal layout in grid |
| `row--start` `row--center` `row--end` | Horizontal alignment |

### Wrapping
| Class | Description |
|-------|-------------|
| `grid--wrap` | Enable responsive wrapping |
| `grid--min-{size}` | Minimum track size |

```html
<div class="grid--cols-3 gap">
  <div class="col--span-1">Stats</div>
  <div class="col--span-1">Sessions</div>
  <div class="col--span-1">Alerts</div>
</div>
```

**Moltbot Use:** Stats grid (Running/Attention/Total), session cards grid.

---

## Columns
[📖 Docs](https://usetrmnl.com/framework/docs/columns)

Simple multi-column container.

```html
<div class="columns">
  <div class="column">Left panel</div>
  <div class="column">Middle panel</div>
  <div class="column">Right panel</div>
</div>
```

**Moltbot Use:** Left: session states, Middle: token usage, Right: alerts + QR.

---

# Spacing

## Gap
[📖 Docs](https://usetrmnl.com/framework/docs/gap)

Spacing between flex/grid children.

| Class | Description |
|-------|-------------|
| `gap` | Default gap |
| `gap--base` | Explicit default |
| `gap--none` | No gap |
| `gap--xsmall` | Extra small |
| `gap--small` | Small |
| `gap--medium` | Medium |
| `gap--large` | Large |
| `gap--xlarge` | Extra large |
| `gap--xxlarge` | Double extra large |
| `gap--[Npx]` | Arbitrary (0-50px) |
| `gap--auto` | Auto distribute |

**Responsive:** `md:gap--large`, `portrait:gap--small`

```html
<div class="flex flex--row gap gap--small">
  <div>Item 1</div>
  <div>Item 2</div>
</div>
```

---

## Spacing (Margin & Padding)
[📖 Docs](https://usetrmnl.com/framework/docs/spacing)

### Margin
| Pattern | Description |
|---------|-------------|
| `m--{size}` | All margins |
| `mt--{size}` `mr--{size}` `mb--{size}` `ml--{size}` | Individual |
| `mx--{size}` `my--{size}` | Horizontal/vertical |

### Padding
| Pattern | Description |
|---------|-------------|
| `p--{size}` | All padding |
| `pt--{size}` `pr--{size}` `pb--{size}` `pl--{size}` | Individual |
| `px--{size}` `py--{size}` | Horizontal/vertical |

**Responsive:** `md:my--large`, `portrait:px--small`

---

## Size
[📖 Docs](https://usetrmnl.com/framework/docs/size)

Width and height utilities.

### Fixed Sizes
| Pattern | Pixels |
|---------|--------|
| `w--0` to `w--96` | 0px to 384px |
| `h--0` to `h--96` | 0px to 384px |
| `w--[Npx]` `h--[Npx]` | Arbitrary (0-800px) |

Common values: `4`=16px, `8`=32px, `16`=64px, `24`=96px, `32`=128px, `48`=192px, `64`=256px

### Dynamic
| Class | Description |
|-------|-------------|
| `w--full` `h--full` | 100% |
| `w--auto` `h--auto` | Auto |

### Min/Max
| Pattern | Description |
|---------|-------------|
| `w--min-{size}` `w--max-{size}` | Width constraints |
| `h--min-{size}` `h--max-{size}` | Height constraints |

```html
<div class="w--64 h--64">64×64px QR code</div>
```

---

# Typography

## Title
[📖 Docs](https://usetrmnl.com/framework/docs/title)

Heading typography.

| Class | Description |
|-------|-------------|
| `title` | Default heading |
| `title--base` | Explicit default |
| `title--small` | Smaller heading |

```html
<div class="title">Agent Status</div>
<div class="title title--small">Recent Alerts</div>
```

**Moltbot Use:** Section headers like "Sessions", "Alerts".

---

## Value
[📖 Docs](https://usetrmnl.com/framework/docs/value)

Large metric typography for KPIs.

| Class | Description |
|-------|-------------|
| `value--xxsmall` | Tiny |
| `value--xsmall` | Extra small |
| `value--small` | Small |
| `value` or `value--base` | Default |
| `value--large` | Large |
| `value--xlarge` | Extra large |
| `value--xxlarge` | Double extra large |
| `value--xxxlarge` | Triple extra large |
| `value--tnums` | Tabular numbers (aligned) |

```html
<div class="value value--xxlarge value--tnums">12</div>
<div class="value value--small">running</div>
```

**Moltbot Use:** Running count (xxxlarge), attention count (xlarge), token totals.

---

## Format Value
[📖 Docs](https://usetrmnl.com/framework/docs/format_value)

Automatic number formatting (2345678 → 2.35M).

| Attribute | Description |
|-----------|-------------|
| `data-value-format="true"` | Enable formatting |
| `data-value-locale="en-US"` | Locale (default en-US) |

Supported currency symbols: `$ € £ ¥ ₴ ₹ ₪ ₩ ₫ ₱ ₽ ₿`

```html
<div class="value value--xlarge" data-value-format="true">2345678</div>
<!-- Renders as: 2.35M -->

<div class="value value--large" data-value-format="true">$123456</div>
<!-- Renders as: $123K -->
```

**Moltbot Use:** Token usage display (2.3M tokens), large counters.

---

## Text
[📖 Docs](https://usetrmnl.com/framework/docs/text)

Text color and alignment.

### Colors (Dithered Grayscale)
| Class | Description |
|-------|-------------|
| `text--black` | Pure black |
| `text--gray-10` to `text--gray-75` | Grayscale shades |
| `text--white` | Pure white |

### Alignment
| Class | Description |
|-------|-------------|
| `text--left` | Left aligned |
| `text--center` | Center aligned |
| `text--right` | Right aligned |
| `text--justify` | Justified |

```html
<div class="text--gray-50">Secondary text</div>
<div class="text--center">Centered heading</div>
```

---

## Clamp
[📖 Docs](https://usetrmnl.com/framework/docs/clamp)

Text truncation with ellipsis.

| Attribute | Description |
|-----------|-------------|
| `data-clamp="1"` | Single line |
| `data-clamp="2"` | Two lines |
| `data-clamp="N"` | N lines |

Legacy classes: `clamp--1` through `clamp--50`

```html
<div data-clamp="2">Very long text that will be truncated to 2 lines...</div>
```

**Moltbot Use:** Alert messages, session last message previews.

---

# Components

## Title Bar
[📖 Docs](https://usetrmnl.com/framework/docs/title_bar)

Standard footer/header bar with branding.

| Class | Description |
|-------|-------------|
| `title_bar` | Container |
| `instance` | Secondary label |

```html
<div class="title_bar">
  <span class="title">🦞 Moltbot</span>
  <span class="instance">Production</span>
</div>
```

**Moltbot Use:** Footer with app name + environment + last refresh time.

---

## Label
[📖 Docs](https://usetrmnl.com/framework/docs/label)

Status chips/tags/badges.

| Class | Description |
|-------|-------------|
| `label` | Default label |
| `label--outline` | Outlined style |
| `label--underline` | Underlined style |
| `label--gray` | Grayed out |
| `label--inverted` | Inverted (high contrast) |

**Responsive & Bit-depth:** `md:label--outline`, `1bit:label--inverted`

```html
<span class="label">RUNNING</span>
<span class="label label--outline">IDLE</span>
<span class="label label--inverted">ERROR</span>
<span class="label label--gray" data-clamp="1">Long status text...</span>
```

**Moltbot Use:** Session states (RUNNING/STUCK/ERROR/IDLE), alert severity badges.

---

## Item
[📖 Docs](https://usetrmnl.com/framework/docs/item)

Structured list rows with meta/index.

### Emphasis Levels
| Class | Description |
|-------|-------------|
| `item` | Default item |
| `item--emphasis-1` | Default emphasis |
| `item--emphasis-2` | Medium emphasis |
| `item--emphasis-3` | Strong emphasis |

### Structure
```html
<div class="item item--emphasis-2">
  <div class="meta">
    <span class="index">1</span>
  </div>
  <div class="content">
    <div class="title">Agent: clawdbot-7</div>
    <div class="description">Stuck in tool call</div>
  </div>
  <div class="meta">5m ago</div>
</div>
```

**Moltbot Use:** Session list with rank, status, and timing. Use emphasis-3 for critical alerts.

---

## Progress
[📖 Docs](https://usetrmnl.com/framework/docs/progress)

### Progress Bar
| Class | Description |
|-------|-------------|
| `progress-bar` | Base bar |
| `progress-bar--small` | Small size |
| `progress-bar--base` | Default size |
| `progress-bar--large` | Large size |
| `progress-bar--emphasis-2` | Medium emphasis |
| `progress-bar--emphasis-3` | Strong emphasis |
| `fill` | Inner fill element |

```html
<div class="progress-bar progress-bar--small">
  <div class="fill" style="width: 72%"></div>
</div>
```

### Progress Dots
| Class | Description |
|-------|-------------|
| `progress-dots` | Base dots |
| `progress-dots--small` | Small dots |
| `progress-dots--large` | Large dots |

```html
<div class="progress-dots">
  <span class="dot dot--filled"></span>
  <span class="dot dot--current"></span>
  <span class="dot dot--empty"></span>
</div>
```

**Moltbot Use:** Context percentage bar, token budget usage (emphasis-2/3 when critical).

---

## Table
[📖 Docs](https://usetrmnl.com/framework/docs/table)

Structured data presentation.

### Size Variants
| Class | Description |
|-------|-------------|
| `table` | Default table |
| `table--base` | Explicit default |
| `table--large` | Larger rows |
| `table--small` | Compact rows |
| `table--xsmall` | Most compact |
| `table--indexed` | With index column |

### Features
- Overflow engine: Auto "and X more" when exceeding height
- Clamp integration: Use `data-clamp` on cells

```html
<table class="table table--small">
  <thead>
    <tr><th>Session</th><th>State</th><th>Tokens</th></tr>
  </thead>
  <tbody>
    <tr>
      <td data-clamp="1">clawdbot-main</td>
      <td><span class="label">RUNNING</span></td>
      <td class="value--tnums">2.3M</td>
    </tr>
  </tbody>
</table>
```

**Moltbot Use:** Dense session list when showing many agents.

---

## Divider
[📖 Docs](https://usetrmnl.com/framework/docs/divider)

Visual separation lines.

| Class | Description |
|-------|-------------|
| `divider` or `divider--h` | Horizontal divider |
| `divider--v` | Vertical divider |
| `divider--on-white` | Force white bg style |
| `divider--on-light` | Force light bg style |
| `divider--on-dark` | Force dark bg style |
| `divider--on-black` | Force black bg style |

```html
<div class="divider"></div>
<div class="divider divider--v"></div>
```

**Moltbot Use:** Separate KPI strip from alerts, vertical divider before QR panel.

---

# Visual Styling

## Background
[📖 Docs](https://usetrmnl.com/framework/docs/background)

Dithered grayscale backgrounds.

| Class | Description |
|-------|-------------|
| `bg--black` | Pure black |
| `bg--gray-10` to `bg--gray-75` | Grayscale shades |
| `bg--white` | Pure white |

```html
<div class="bg--gray-20 p--small">Dark panel</div>
<div class="bg--gray-70 p--small">Light panel</div>
```

**Moltbot Use:** Alert panels, session cards with different states.

---

## Border
[📖 Docs](https://usetrmnl.com/framework/docs/border)

Dithered grayscale borders.

| Class | Description |
|-------|-------------|
| `border--h-1` to `border--h-7` | Horizontal border (1=black, 7=white) |
| `border--v-1` to `border--v-7` | Vertical border |

```html
<div class="border--h-3">Panel with gray bottom border</div>
```

---

## Rounded
[📖 Docs](https://usetrmnl.com/framework/docs/rounded)

Border radius utilities.

```html
<div class="rounded--sm">Slightly rounded</div>
<div class="rounded--md">Medium rounded</div>
<div class="rounded--lg">Large rounded</div>
<div class="rounded--full">Fully rounded (pill/circle)</div>
```

---

## Image
[📖 Docs](https://usetrmnl.com/framework/docs/image)

Image handling with dithering for e-ink.

| Class | Description |
|-------|-------------|
| `image-dither` | Apply dithering |

### Object Fit
| Value | Description |
|-------|-------------|
| `fill` | Stretch to fit |
| `contain` | Fit within, preserve ratio |
| `cover` | Fill, preserve ratio, clip |

```html
<img src="qr.png" class="image-dither w--64 h--64" style="object-fit: contain">
```

**Moltbot Use:** QR code (generate high-contrast, no dithering needed).

---

# Charts
[📖 Docs](https://usetrmnl.com/framework/docs/chart)

Use any CDN-enabled JS chart library (Highcharts, Chartkick).

**Critical:** Disable animations or screenshots may capture partial renders.

```html
<div id="token-chart"></div>
<script>
  // Highcharts/Chartkick with animation: false
</script>
```

**Moltbot Use:** Token usage trend (hourly), alert counts over time. Keep minimal: thick lines, high contrast, no gradients.

---

# Moltbot Dashboard Component Mapping

| Dashboard Element | TRMNL Components |
|-------------------|------------------|
| **Running count** | `value value--xxxlarge value--tnums` |
| **Attention count** | `value value--xlarge` + `label label--inverted` |
| **Stats grid** | `grid--cols-3 gap` or `flex flex--row gap--small` |
| **Session row** | `item item--emphasis-2` with `label` for state |
| **Context %** | `progress-bar progress-bar--small` + `value value--small` |
| **Token usage** | `value` with `data-value-format="true"` |
| **Alerts list** | `item` list + `label--inverted` for critical |
| **QR code** | `<img>` in `no-shrink` container, `w--64 h--64` |
| **Title bar** | `title_bar` with `title` + `instance` |
| **Section dividers** | `divider` between major sections |

---

# Example: Complete Moltbot Layout

```html
<div class="view view--full">
  <div class="layout layout--col gap gap--small p--small">
    
    <!-- Header -->
    <div class="flex flex--row flex--between flex--center-y">
      <div class="flex flex--row gap gap--small flex--center-y">
        <span class="value value--large">🦞</span>
        <span class="title">Moltbot</span>
      </div>
      <span class="text--gray-50">2m ago</span>
    </div>
    
    <!-- Status Banner -->
    <div class="bg--gray-70 p--small rounded--sm flex flex--row gap gap--small flex--center-y">
      <span class="value value--large">✓</span>
      <span>All 3 agents healthy</span>
    </div>
    
    <!-- Stats Row -->
    <div class="flex flex--row gap gap--small">
      <div class="bg--gray-70 p--small rounded--sm text--center stretch">
        <div class="value value--xxlarge value--tnums">3</div>
        <div class="text--gray-40">RUNNING</div>
      </div>
      <div class="bg--gray-70 p--small rounded--sm text--center stretch">
        <div class="value value--xxlarge value--tnums">0</div>
        <div class="text--gray-40">ATTENTION</div>
      </div>
      <div class="bg--gray-70 p--small rounded--sm text--center stretch">
        <div class="value value--xxlarge value--tnums">5</div>
        <div class="text--gray-40">TOTAL</div>
      </div>
    </div>
    
    <!-- Sessions List -->
    <div class="stretch-y">
      <div class="item">
        <div class="content">
          <div class="flex flex--row flex--center-y gap gap--small">
            <span>● Console</span>
            <span class="label">RUNNING</span>
          </div>
          <div class="text--gray-50" data-clamp="1">"Help me build the dashboard..."</div>
        </div>
        <div class="meta text--right">
          <div class="value value--small value--tnums" data-value-format="true">234567</div>
          <div class="text--gray-50">tokens</div>
        </div>
      </div>
    </div>
    
    <!-- Footer with QR -->
    <div class="flex flex--row flex--between flex--center-y border--h-3 pt--small">
      <div class="text--gray-50">
        <div>WA✓ TG✗</div>
        <div>Scan for details →</div>
      </div>
      <img src="qr.png" class="w--48 h--48">
    </div>
    
  </div>
</div>
```

---

# E-ink Best Practices

1. **High contrast:** Use `label--inverted` for critical items
2. **Tabular numbers:** Always use `value--tnums` for aligned counts
3. **No animations:** Disable all chart/transition animations
4. **Stable layouts:** Use `no-shrink` for fixed elements (QR, counts)
5. **Clamp text:** Use `data-clamp` for variable-length content
6. **Test in preview:** Use grayscale filter to simulate 1-bit

---

# Documentation Links

| Component | URL |
|-----------|-----|
| View | https://usetrmnl.com/framework/docs/view |
| Layout | https://usetrmnl.com/framework/docs/layout |
| Flex | https://usetrmnl.com/framework/docs/flex |
| Grid | https://usetrmnl.com/framework/docs/grid |
| Gap | https://usetrmnl.com/framework/docs/gap |
| Spacing | https://usetrmnl.com/framework/docs/spacing |
| Size | https://usetrmnl.com/framework/docs/size |
| Columns | https://usetrmnl.com/framework/docs/columns |
| Title | https://usetrmnl.com/framework/docs/title |
| Title Bar | https://usetrmnl.com/framework/docs/title_bar |
| Value | https://usetrmnl.com/framework/docs/value |
| Format Value | https://usetrmnl.com/framework/docs/format_value |
| Text | https://usetrmnl.com/framework/docs/text |
| Clamp | https://usetrmnl.com/framework/docs/clamp |
| Label | https://usetrmnl.com/framework/docs/label |
| Item | https://usetrmnl.com/framework/docs/item |
| Progress | https://usetrmnl.com/framework/docs/progress |
| Table | https://usetrmnl.com/framework/docs/table |
| Divider | https://usetrmnl.com/framework/docs/divider |
| Background | https://usetrmnl.com/framework/docs/background |
| Border | https://usetrmnl.com/framework/docs/border |
| Image | https://usetrmnl.com/framework/docs/image |
| Chart | https://usetrmnl.com/framework/docs/chart |
