<div align="center">

<img src="./snapshot.png" alt="Calculator UI built with CSS Grid" height="480" />

# Grid Calculator

A GNOME-style calculator interface built with **HTML and CSS only**, no frameworks, no JavaScript, no build step. Every layout on the page is made with CSS Grid: the window, the titlebar, the display areas, and the keypad.

This project is a learning exercise for two CSS topics: **CSS Grid** for layout and **relative units** (`rem`, `em`, `vw`, `dvh`, `vmin`) for sizing.

[Features](#features) • [Getting started](#getting-started) • [Project structure](#project-structure) • [Grid layout](#grid-layout) • [Shorthand syntax](#shorthand-syntax) • [Units](#relative-units) • [Resources](#resources)

</div>

## Features

- **100% Grid layout**: no flexbox, no floats, no absolute positioning. Even text inside a button is centered with grid.
- **Relative units everywhere**: sizes use `rem` and `em`, so the whole calculator scales by changing one line of CSS.
- **Single accent span**: the `=` key stretches over two rows using grid line numbers.
- **Responsive page**: the window is centered with `place-items: center` on a `100dvh` grid page.
- **Zero dependencies**: open `index.html` in a browser and it works.

> [!TIP]
> Press `F12` to open DevTools. In the **Elements** panel, click the `grid` badge next to any element to draw its grid lines, track sizes and area names on the page. It's the fastest way to understand the layouts below.

## Project structure

```
.
├── index.html          # Markup only: one .calculator with 4 sections
├── style.css           # All layout and styling, grid + relative units
├── SLICING-GUIDE.md    # Step-by-step tutorial that builds this page
├── snapshot.png        # Result screenshot
└── reference.png       # Original design used as the target
```

## Grid layout

The page is made of **four nested grids**. Each grid only places its *direct children*, so the HTML is planned around that.

```text
body  (grid, one cell: centers the window)
└── .calculator        (grid: 1 column, 4 rows)
    ├── .titlebar      (grid: 3 columns)
    │   └── .window-controls (grid: 4 columns)
    ├── .history
    ├── .entry
    └── .keypad        (grid: 5 columns × 5 rows)
```

### 1. The page — centering one item

```css
body {
    min-height: 100vh;
    min-height: 100dvh;
    display: grid;
    place-items: center;
}
```

`display: grid` with `place-items: center` is the shortest way to center an element both ways. `min-height` is needed because `body` is only as tall as its content.

### 2. The window — rows with named areas

```css
.calculator {
    display: grid;
    grid-template-rows: 3.25rem 1fr 4.125rem auto;
    grid-template-areas:
        "titlebar"
        "history"
        "entry"
        "keypad";
}
```

Each section then opts in by name, for example `.titlebar { grid-area: titlebar; }`.

The four row sizes mix three kinds of tracks:

| Track      | Row      | Behavior                                            |
| ---------- | -------- | --------------------------------------------------- |
| `3.25rem`  | titlebar | Fixed height.                                       |
| `1fr`      | history  | Takes **all leftover** space.                       |
| `4.125rem` | entry    | Fixed height.                                       |
| `auto`     | keypad   | As tall as its buttons need.                        |

### 3. The titlebar — `auto 1fr auto`

```css
.titlebar {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
}

.mode {
    justify-self: center;
}
```

- The left and right columns are exactly as wide as their content (`auto`).
- The middle column takes everything in between (`1fr`), so `Basic` is centered **between Undo and the controls**, not in the whole window.
- `.window-controls` is a grid inside the titlebar grid. It uses `grid-auto-flow: column` so its 4 buttons become 4 columns automatically.

### 4. The keypad — `repeat()` and auto-placement

```css
.keypad {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    grid-auto-rows: 3rem;
    gap: 0.25rem;
}
```

- `repeat(5, 1fr)` creates 5 equal columns.
- `grid-auto-rows` sets the height of every row the grid creates. No `grid-template-rows` needed.
- Buttons are placed **automatically** in HTML order: row by row, left to right.

### 5. The `=` key — spanning with line numbers

```css
.key.equals {
    grid-row: 4 / 6;
    grid-column: 5 / 6;
}
```

A grid with 5 columns has 6 grid lines. This rule says: start at **row line 4**, end at **row line 6** (covering rows 4 and 5), inside the last column. The last row of the keypad therefore has only 4 buttons in the HTML, because `=` already fills the 5th cell.

```text
     col line: 1     2     3     4     5     6
row line 1 →   ┌─────┬─────┬─────┬─────┬─────┐
               │  C  │  (  │  )  │ mod │  π  │
row line 2 →   ├─────┼─────┼─────┼─────┼─────┤
               │  7  │  8  │  9  │  ÷  │  √  │
row line 3 →   ├─────┼─────┼─────┼─────┼─────┤
               │  4  │  5  │  6  │  ×  │ x²  │
row line 4 →   ├─────┼─────┼─────┼─────┼─────┤
               │  1  │  2  │  3  │  −  │  =  │
row line 5 →   ├─────┼─────┼─────┼─────┤     │
               │  0  │  .  │  %  │  +  │     │
row line 6 →   └─────┴─────┴─────┴─────┴─────┘
```

## Shorthand syntax

Grid has a lot of shorthands. These are all the ones used in this project, plus the common ones worth knowing.

### Track lists

```css
grid-template-columns: 5fr 1fr;          /* two tracks */
grid-template-columns: repeat(5, 1fr);   /* repeat a track */
grid-template-columns: auto 1fr auto;    /* mix track sizes */
grid-template-rows: 3.25rem 1fr auto;    /* same, for rows */
```

### Placement

```css
/* Place one item. Order: row-start / column-start / row-end / column-end */
grid-area: 4 / 5 / 6 / 6;

/* Longhands, each line of the grid is numbered from 1 */
grid-row: 4 / 6;                         /* start / end */
grid-column: 5 / 6;

/* Spans are relative: start wherever auto-placement puts the item */
grid-row: span 2;
grid-column: span 3;
```

### Gaps

```css
gap: 0.25rem;                 /* row-gap and column-gap */
gap: 1rem 2rem;               /* row-gap  column-gap  */
```

### Implicit tracks and flow

```css
grid-auto-rows: 3rem;         /* size of rows the grid creates itself */
grid-auto-columns: 1.5rem;    /* same, for columns */
grid-auto-flow: column;       /* new items become columns, not rows */
```

### Alignment

```css
place-items: center;          /* align-items + justify-items */
place-items: end;             /* bottom-right corner */

align-items: center;          /* vertical, all items in their cells */
justify-items: end;           /* horizontal, all items in their cells */
justify-self: center;         /* horizontal, one item in its cell */
```

> [!NOTE]
> The alignment shorthands follow a pattern: `place-*` = `align-*` + `justify-*`, and `*-items` targets **all** children while `*-self` targets **one** item. The full family is `align-content` / `justify-content` / `place-content` for the grid tracks themselves.

## Relative units

Every size is relative, so changing the root font size scales the whole calculator.

| Unit      | Relative to                                | Used for                                  |
| --------- | ------------------------------------------ | ----------------------------------------- |
| `rem`     | Root (`<html>`) font size, 16px by default | Almost everything                         |
| `em`      | The element's own font size                | Padding that grows with the button text   |
| `%`       | Parent size, depends on the property       | `border-radius: 50%` circles              |
| `px`      | Nothing, fixed                             | Only 1px borders and the shadow outline   |
| `dvh`     | Dynamic viewport height                    | `min-height` of the page, follows mobile address bars |
| `fr`      | Leftover space in the grid                 | Grid tracks (history row, keypad columns) |

The key difference between `em` and `rem`: `em` **compounds** when elements are nested (each level multiplies by its parent), while `rem` always resolves against one value. That makes `rem` predictable, and `em` useful for things that should scale with their own text, like a button's padding or the small `2` in `x²`.

> [!TIP]
> To see the scaling in action: in DevTools, select `<html>` and set `font-size: 200%`. The entire window doubles in size, because every dimension is in `rem`.

## Resources

- [CSS Grid Layout](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout) on MDN
- [CSS values and units](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Values_and_Units) on MDN
- [Basic concepts of grid](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Basic_concepts_of_grid_layout)
- [Grid template areas](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Grid_template_areas)
- [A Complete Guide to CSS Grid](https://css-tricks.com/snippets/css/complete-guide-grid/) on CSS-Tricks

To build this page yourself step by step, see [`SLICING-GUIDE.md`](./SLICING-GUIDE.md): 12 steps, each with a grid concept, the code, and a checkpoint.

## License

No license file is included with this learning project.
