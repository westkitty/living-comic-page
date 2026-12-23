# Living Comic Page — JSON Page Schema Specification

The Living Comic Page engine loads every comic page from a structured JSON document validated against [`docs/page-schema.json`](./page-schema.json). New multi-panel interactive stories can be authored as data by declaring panels, interactive hotspots, print-comic palettes, and typed cross-panel border portals.

## Top-Level Structure

```json
{
  "schemaVersion": "1.0.0",
  "pageId": "rooftop-lantern-01",
  "title": "The Rooftop Lantern",
  "subtitle": "A Wordless 6-Panel Physics Comic",
  "issueNumber": "NO. 01",
  "layout": {
    "desktop": { "columns": 3, "rows": 2 },
    "mobile": { "columns": 2, "rows": 3 },
    "gutterPx": 18
  },
  "palette": { ... },
  "panels": [ ... ],
  "portals": [ ... ]
}
```

## Panels

Each entry in `panels` defines an independent 2D physics & ink-and-halftone viewport:

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique panel identifier (e.g. `"p1"` through `"p6"`). |
| `order` | `integer` | Reading order (1-based) used for grid placement. |
| `scene` | `enum` | Scene controller key (`rainy-eaves`, `storm-shutter`, `rooftop-belfry`, `attic-waterwheel`, `clockmakers-bell`, `moonflower-lantern`). |
| `initialLight` | `number` | Starting time-of-day illumination from `0.0` (stormy dusk) to `1.0` (warm golden sunlight). |
| `frameWobbleSeed` | `number` | Deterministic seed for hand-drawn ink border wobble. |
| `interactables` | `array` | Normalized touch/pointer hotspots (`x`, `y`, `radius` in `0..1`). |

## Typed Border Portals

Cross-panel leaks are declared in `portals[]`. Each portal links an exit point on one panel edge to an entry point on another panel edge. The engine reads live DOM panel geometry at runtime so portals stay aligned across desktop (3×2) and portrait mobile (2×3) layouts.

| Portal `type` | Color in X-Ray | Behavior |
| --- | --- | --- |
| `fluid` | Cobalt Blue | Rain/water particles exit `from`, visibly drip across the comic gutter, and enter `to` to fill vessels or drive wheels. |
| `object` | Emerald Green | Rigid 2D physics bodies exit `from` preserving velocity (`vx, vy * transferVelocityScale`), visibly traverse the gutter, and enter `to`. |
| `sound` | Vermilion Red | Concentric ink shockwaves cross the gutter, applying screen-shake and physics impulses to loose objects in the destination panel. |
| `light` | Golden Amber | Time-of-day lighting state propagates across linked panels, shifting sky gradients, Ben-Day halftone warmth, and waking light-sensitive elements. |

### Portal Entry Example

```json
{
  "id": "portal-object-p4-p5",
  "type": "object",
  "label": "BRASS MARBLE",
  "transferVelocityScale": 1.05,
  "from": { "panelId": "p4", "edge": "right", "offset": 0.72 },
  "to": { "panelId": "p5", "edge": "left", "offset": 0.62 }
}
```

## Authoring a New Page

1. Copy `src/data/page-01.json` to a new file (e.g. `src/data/page-02.json`).
2. Update `pageId`, `title`, `palette`, and `panels`.
3. Wire your causal chain in `portals[]` using `fluid`, `object`, `sound`, and `light` edges.
4. Validate against `docs/page-schema.json` and load it into `ComicEngine`.
