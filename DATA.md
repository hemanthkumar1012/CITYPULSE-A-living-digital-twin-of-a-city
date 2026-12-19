# Bengaluru road data

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted database [bengaluru.json](bengaluru.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Attribution also appears in the interface.

The response from https://overpass.private.coffee/api/interpreter reported a base timestamp of 2026-07-24T11:04:51Z. The query was

```
[out:json][timeout:22];way["highway"~"^(primary|secondary|tertiary|residential|unclassified|trunk|primary_link|secondary_link|tertiary_link|living_street)$"](12.963,77.581,12.99,77.61);out geom;
```

Save a new Overpass JSON response locally as osm-input.json and run `node scripts/import.mjs` to regenerate. The public network changes over time. Use the committed extract for the published results. A refresh changes junction numbering, so version the share format and review the pinned tests before publishing a new extract.

The importer clips by vertex, skips ways tagged access=no or private, converts coordinates to rounded local metres and keeps the largest connected component. It treats edges as bidirectional and omits turn rules, signals and elevation. This snapshot contains 4,861 nodes and 5,528 edges.

The lab snaps a 5 by 5 grid to unique junctions and fixes the center junction as a hypothetical base. A separate 12 by 12 grid selects equally weighted demand locations. Each trip adds one minute to shortest road distance at a constant selectable speed. P90 uses nearest rank. Each search exhausts the requested site count, breaks ties by mean time, then uses candidate order. Neither the grid nor the base represents a population survey or an actual facility. The model cannot predict real response times or support dispatch decisions.

