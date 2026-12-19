# CityPulse · Port Azure

[Open the simulator](https://citypulse-port-azure-hk.vercel.app/) · [Try a saved morning scenario](https://citypulse-port-azure-hk.vercel.app/#480.closed-111.metro-62.health-72)

What happens when the busiest crossing closes? Spend a fictional $100M on a plan for 2,400 simulated residents. Compare travel times, access to emergency care, pollution and utility demand at the same time of day.

## Try it in a minute

1. Open the [bridge closure](https://citypulse-port-azure-hk.vercel.app/#480.closed-111) and switch to Traffic. Green roads carry less traffic than red ones.
2. Add a metro stop and a hospital east of the river. Choose Inspect and click a junction to see the shortest ambulance route.
3. Choose Compare to see both plans. Copy a scenario link to reopen the same time and interventions. Shared scenarios start paused. Without a shared link, refreshing starts a new plan.
4. Drag to pan, scroll to zoom or use the camera buttons. Press play and try 4× speed. On mobile, tap Compare for all metrics.

## Local setup

Use Node 24, npm and a WebGL 2 browser.

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. For production, run `npm run build` and serve `dist/` over HTTP. No API keys, account or database required. Vercel uses the Vite preset. This release was deployed directly from the application files.

## Model and limits

The fictional street network has 121 intersections and three river crossings. A seeded generator assigns home, work and trip thresholds. Demand peaks at 08:30 and 17:30. A Web Worker recomputes quarter-hour snapshots with three rounds of congestion-weighted Dijkstra routing. Metro travel includes a fixed two-minute boarding cost and direct links between stations. Traffic animations sample route loads. The buildings are illustrative.

Ambulances use roads only. Response time is one minute plus 72% of the modeled drive time. Coverage counts residents within ten minutes. Unreachable trips are reported separately from average commute. The pollution index weights traffic by congestion, with a 35% reduction on streets touching a tree intervention. Power and water use assumed rates for residents and facilities. These illustrative assumptions have no empirical calibration. Do not use the results for operational planning.

See [development evidence](EVIDENCE.md) and [contributor guidance](AGENTS.md).

