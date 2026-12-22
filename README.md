# CityPulse · Port Azure

**An interactive 3D city simulator and facility location optimizer.** Explore how infrastructure decisions affect travel and emergency access across a fictional region. A separate lab uses OpenStreetMap streets in Bengaluru with synthetic demand.

[Try the hospital planner](https://citypulse-port-azure-hk.vercel.app/?planner&goal=fair#r.clear.480) · [Explore in 3D](https://citypulse-port-azure-hk.vercel.app/) · [Bengaluru lab](https://citypulse-port-azure-hk.vercel.app/?lab) · [Automated checks](https://github.com/hemanthkumar1012/CITYPULSE-A-living-digital-twin-of-a-city/actions)

## Which site holds up when a cooling center closes?

[Run the closure drill](https://citypulse-port-azure-hk.vercel.app/?cooling&hour=14&speed=4&minutes=10&seats=70&flex=25&risk=2&pop=2&off=18). At 14:00 with 70 seats per site, a ten-minute walk at 4 km/h and 25% transferable capacity, both Y and C seat 420 visitors when all centers open. With S closed, Y seats 340 and C seats 346. Without a pop-up the minimum is 280.

Press **Play closures** to cycle through five independent failures or pick a case to jump to the map. Pink rings mark points where fewer visitors receive seats than with the same plan fully open. Select a local drop to trace it. Priority points instead count unmet visits across all five closures, including chronic gaps. Click a priority point to see its largest shortfall.

The planner ranks 20 pop-ups by minimum attendance, then summed attendance across closures, normal attendance, normal walking distance and site ID. Each test assumes the pop-up stays open and starts from a fresh allocation. Download all 126 results as CSV. This educational model uses hypothetical locations and visitors. It cannot identify real shelters or forecast availability.

![CityPulse closure drill](closures.jpg)

## Can we reach more people with the same 200 seats?

[Try the seat planner](https://citypulse-port-azure-hk.vercel.app/?cooling&speed=3&minutes=10&seats=40&flex=25). At 14:00, shifting three seats from I and seven from M to G raises modeled attendance from 179 to 189. Mean walking time rises from 5.26 to 5.43 minutes. Download the seat plan to inspect each transfer.

Select **Compare all locations** to rank 20 possible pop-ups across 09:00–19:00. Click a bar to inspect that hour on the map. Site B adds 40 seats and raises peak attendance to 238. The simulation resets capacity every hour and allows repeat visitors. It omits setup time, transport costs and staffing constraints. All demand is synthetic.

![Cooling access, seat transfers and hourly comparison](seats.jpg)

## Can everyone reach a cooling center with an open seat?

[Play the heat response simulation](https://citypulse-port-azure-hk.vercel.app/?cooling). At 14:00 the scenario has 867 synthetic visitors. At 4 km/h with a 15-minute walk limit, 219 visitors are outside the catchment. Another 148 are close enough but lack a seat. Open pop-up T to increase seated visitors from 500 to 600. Play the day, change the walk limit or close a center. Inspect an individual point, share a snapshot or download assignments.

![Cooling center walking routes](cooling.jpg)

A minimum-cost maximum-flow model assigns visitors across five hypothetical centers and tests 20 temporary sites. It maximizes seats filled, then minimizes total walking meters. Residual edges permit reassignment. The hourly demand curve is synthetic. No actual occupancy, temperature readings, pedestrian safety, medical suitability or real facility locations are implied.

The [Bengaluru disaster plan](https://cdn.s3waas.gov.in/s33621f1454cacf995530ea53652ddf8fb/uploads/2024/09/2024090646.pdf#page=59) discusses cooling centers. [WHO AccessMod](https://www.who.int/tools/accessmod-geographic-access-to-health-care) explains why capacity and geographic access are different. This educational model uses the [same street extract](DATA.md) as the road study.

## Which roads matter most?

[Open the road analysis](https://citypulse-port-azure-hk.vercel.app/?lab&scan). At 18 km/h the 276 two-hub plans and 5,528 single-road closures represent **1,525,728 plan and closure combinations**. The model compares each plan's lowest five-minute coverage. All hubs remain online, including M.

| New sites | Normal | Worst closure | Closures reducing coverage |
| --- | ---: | ---: | ---: |
| I + X | 89 | 75 | 378 |
| I + Q | 88 | 82 | 366 |

Select the second card and replay road 1741. The map traces point 10. Reopen the road to compare travel times. Export the selected plan to see all segments, including those that leave coverage unchanged. These are synthetic demand points on [OpenStreetMap streets](DATA.md), not real emergency predictions.

![Road closure analysis on the Bengaluru street graph](roads.jpg)

**How it works.** A worker constructs one shortest-path tree per hub. A closure outside a point's chosen path cannot remove that path. For each relevant tree edge, distances outside the detached subtree remain valid. Seed the subtree from those boundary distances and reroute inside it. Only nodes originally within five minutes can be on a qualifying replacement route. For each demand point, intersect the roads that break coverage from every serving hub. This sparse index avoids running a new shortest-path search for each plan and closure.

The index plus two-hub search took **669.39 ms median and 820.87 ms p95** on Windows x64 with Node 24.21.0, two warmups and 20 samples on the loaded network. Browser rendering and startup are excluded. [Tests](test/roads.test.js) compare results with full rerouting across every edge of a test grid, three speeds and four hub configurations, plus selected real street IDs.

## A 60-second experiment

Open the planner at 08:00. Spend $90M on three hospitals. Change the goal from **Least served first** to **Most people · Storm**. Notice which district loses coverage. Require Airport by selecting its tile, compare the alternatives, then open a plan in 3D. Share a study with its exact settings or export every ranked alternative as CSV.

| Storm scenario | Residents reached in 10 minutes | Lowest district coverage |
| --- | ---: | ---: |
| Existing hospitals | 7,920 | 0% |
| Maximize total coverage | 11,952 | 0% |
| Prioritize least-served districts | 11,736 | 1% |

![Hospital planner with the least-served districts prioritized](planner.jpg)

### How the optimizer works

- **Model.** The 16 districts each have one candidate center. An existing metro stop occupies one center. With 15 free centers, choosing one through five hospitals yields 4,943 feasible combinations, including 455 three-site options.
- **Algorithm.** A Web Worker builds a congestion-weighted road graph per weather condition. Hospital placement does not alter trip demand. This lets the solver reuse Dijkstra distances, encode reachable centers as bit masks and count each resident once, even when hospitals overlap.
- **Objectives.** Maximize total coverage under one weather condition, or maximize the sorted vector of storm district counts from lowest to highest (leximin). Ties favor storm totals, clear totals, then stable site order. The selector lists the top 20. CSV includes all feasible alternatives.
- **Validation.** [Model tests](test/planner.test.js) compare every single-site choice against a full simulation in each weather condition. Multi-site tests replay a closure and a new metro stop. [Browser tests](test/browser.test.js) exercise the planner, accessibility, link replay, exports, mobile layout and 3D handoff.
- **Performance.** On Windows x64 with Node 24.21.0, the baseline study took 159.56 ms median and 195.33 ms p95 across 20 samples after two warmups. Run `npm run bench` to reproduce. These times cover model computation only. Browser startup, rendering and data transfer are separate.

The results are simulated. The optimizer evaluates district centers only and assumes unlimited hospital capacity. It is intended for education.

## Regional planning studio

[Open the region](https://citypulse-port-azure-hk.vercel.app/) or [replay a storm scenario](https://citypulse-port-azure-hk.vercel.app/#r.storm.480.closed-1367.health-1425). The new default covers 16 districts, 38,400 fictional residents, 1,600 intersections, 3,088 roads and eight bridges. Spend up to $400M.

![Regional simulation](region.jpg)

1. At 08:00 open **16 districts**. Rank by access and add the proposed hospital at Airport. Compare ten-minute hospital coverage before and after. Select any district to fly there or download district results as CSV.
2. Switch to Rain or Storm. Road travel time multipliers are 1.3 and 1.7 respectively. Compare uses the same weather and time for both plans.
3. Open **Day study** to inspect 24 hourly snapshots across eight measures. Pick an hour to pause there or download the paired data. Vercel serves the study at `/api/day`. Static previews and service failures use a browser worker.
4. Use **Plans** to save up to 25 named scenarios in this browser. Clearing site storage removes them. Use Compare to share the plan across browsers. Classic and Bengaluru links still work.

The regional model groups simulated residents at each junction and routes them to eight employment centers. A second shortest-path pass accounts for first-pass road loads. Ambulance routes start from all hospitals and exclude rail. Regional metro links include three minutes for boarding. Trees halve the adjacent pollution contribution. These synthetic assumptions support experiments only.

## Resilience experiment

[Trace a street closure](<https://citypulse-port-azure-hk.vercel.app/?lab&count=2&speed=18&goal=robust&sites=HI&point=100&road=2194>) or [optimize for a hub outage](<https://citypulse-port-azure-hk.vercel.app/?lab&goal=robust>). In the closure replay, reopen road 2194 and compare point 100 before and after. Click the map or use the point selector to draw a route. Close a different link with the map or road list. Only one street can be closed at a time.

**Compare resilience** lists plans where improving normal coverage requires a trade-off in worst-case coverage. Both metrics count synthetic demand points within five modeled minutes. Select a row to apply the sites. Switch a hub off to inspect its effect. **Export CSV** downloads all single-outage counts for the current sites and road at 12, 18 and 24 km/h. Copy plan link preserves the selected demand point, outage and closure.

The robust objective maximizes the smallest coverage count after any single hub failure, including loss of the base. Backup counts points with at least two hubs within five minutes. A new search restores all hubs and retains the selected street closure. The Base column assumes M is online with the same street conditions. The engine does not predict outage probability, actual travel times or emergency service capacity.

## Bengaluru Access Lab

[Open the lab](https://citypulse-port-azure-hk.vercel.app/?lab) to test where new service hubs could reach more people. Click letters to build a manual plan or choose a target and press **Find best sites**. Compare the five-minute count with the slowest tenth of trips (P90). Copy a link to replay your plan.

The model uses an offline OpenStreetMap extract, a hypothetical base and 144 equally weighted synthetic locations. Two new hubs at 18 km/h illustrate the trade-off. Optimizing for coverage reaches 89 points in five minutes. Optimizing mean time reaches 82, but cuts average time from 4.70 to 4.57 minutes. The exercise is educational. See [provenance and limitations](DATA.md).

## Reproduce checks

With Node 24 run `npm ci`, `npm test`, `npm run build` and `npm run bench`. For browser checks run `npx playwright install chromium` then `npm run test:browser`. On Linux CI the install includes `--with-deps`. Browser checks use a temporary local Vite preview. The workflow runs on pushes, pull requests, manual dispatch and Mondays at 02:27 UTC. The benchmark reports medians and p95 from 20 measurements after two warmups. A five-second p95 ceiling catches major slowdowns, with no guarantee for other devices.

## Port Azure simulation

The default Node test run discovers the browser suite. Run the build first to refresh the production preview. Without Chromium it reports an explicit skip locally. CI installs Chromium, then runs the full suite and treats a missing browser as a failure. To use a locally installed Edge browser in PowerShell, set `$env:BROWSER_CHANNEL='msedge'`.

[Open the simulator](https://citypulse-port-azure-hk.vercel.app/) · [Try a saved morning scenario](https://citypulse-port-azure-hk.vercel.app/#480.closed-111.metro-62.health-72)

In [Classic](https://citypulse-port-azure-hk.vercel.app/#480), spend a fictional $100M on a plan for 2,400 simulated residents. Compare travel times, access to emergency care, pollution and utility demand at the same time of day.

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

## Classic model and limits

The fictional street network has 121 intersections and three river crossings. A seeded generator assigns home, work and trip thresholds. Demand peaks at 08:30 and 17:30. A Web Worker recomputes quarter-hour snapshots with three rounds of congestion-weighted Dijkstra routing. Metro travel includes a fixed two-minute boarding cost and direct links between stations. Traffic animations sample route loads. The buildings are illustrative.

Ambulances use roads only. Response time is one minute plus 72% of the modeled drive time. Coverage counts residents within ten minutes. Unreachable trips are reported separately from average commute. The pollution index weights traffic by congestion, with a 35% reduction on streets touching a tree intervention. Power and water use assumed rates for residents and facilities. These illustrative assumptions have no empirical calibration. Do not use the results for operational planning.

See [development evidence](EVIDENCE.md) and [contributor guidance](AGENTS.md).

