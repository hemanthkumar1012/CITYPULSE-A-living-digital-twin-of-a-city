# CityPulse development record

## Cooling center closure drill

The question was whether a site optimized for normal attendance stays effective when a permanent center closes. [Replay the experiment](https://citypulse-port-azure-hk.vercel.app/?cooling&hour=14&speed=4&minutes=10&seats=70&flex=25&risk=2&pop=2&off=18). Sites Y and C both seat 420 with all centers open. Minimum attendance across five closures improves from 340 at Y to 346 at C. With S closed and C open, 12 points lose seats relative to the same layout with all centers open.

The worker evaluates 21 layouts across six scenarios. Tests compare every row with the hourly map solver and check local losses against assigned flows. Browser checks cover animation controls, case selection, point inspection, CSV, saved links and invalidation on input changes. All 43 tests passed locally, with zero rule failures across 13 axe scans. The model benchmark on Windows x64 with Node 24.21.0 measured 298.47 ms median and 390.69 ms p95 after two warmups and 20 samples.

[Comparison screenshot](closures.jpg). Counts use synthetic demand and independent closures. Pink rings show allocation changes by point. They cannot identify individual displaced visitors.

## Cooling center transfers and all-day siting

The planning question was whether five centers could serve more of the same synthetic demand without adding seats. The 200-seat example at 14:00 rose from 179 to 189 seated. The optimizer preserves total capacity, limits both lending and receiving, then prioritizes attendance, total walking distance and fewer transfers in that order.

The day worker ranks 20 sites at 11 independent hours. Reusing symmetric demand profiles cuts the run to six distinct profiles. Site B adds 319 filled seats summed across the snapshots. This does not measure unique people. The model assumes costless hourly transfers.

The tests compare small networks with exhaustive assignments, check capacity and reconcile the day study with the map. Browser checks exercise CSV download, hour selection and URL replay. On Windows x64 with Node 24.21.0, two warmups and 20 samples, the day study took 146.90 ms median and 173.23 ms p95. These timings exclude rendering.

[Open the example](https://citypulse-port-azure-hk.vercel.app/?cooling&speed=3&minutes=10&seats=40&flex=25) · [Screenshot](seats.jpg)

## Road resilience

The earlier lab could inspect a chosen street. The [road study](https://citypulse-port-azure-hk.vercel.app/?lab&scan) now ranks all closures and compares the active hubs with the best worst-case configuration. At 18 km/h, replacing X with Q alongside I raises worst-case reach from 75 to 82 of 144 points, while normal reach falls from 89 to 88.

Regression tests covered tied routes, parallel streets, overlapping service, disconnected points and independent full rerouting. The browser suite verified road 3371, selection of I + Q, replay of road 1741, narrow-screen layout and the 5,528-row CSV. The benchmark and algorithm are documented in README.md.

## Hospital planner

The atlas previously suggested the first available center in a low-coverage district. The planner now evaluates every eligible set of one to five new hospitals. With three hospitals at 08:00, switching from maximum storm coverage to leximin trades 216 covered residents for a minimum of 24 residents reached in every district. [Replay the experiment](https://citypulse-port-azure-hk.vercel.app/?planner&goal=fair#r.clear.480).

The initial regression test failed because the solver exports did not exist. The completed suite passed all 33 tests locally, including headless Edge and eight automated accessibility scans. See the README for benchmarks and the distinction between synthetic planning assumptions and the Bengaluru street dataset.

## Regional release

The brief asked for ten times the scale while keeping earlier experiments. Separate scenario IDs preserve the original 121 intersections. The regional model has 1,600 intersections and 16 times the population. It groups trips by destination to reuse shortest paths. The renderer batches geometry by neighborhood.

At 08:00 in clear conditions, Airport starts with zero ten-minute hospital coverage. Adding a hospital at junction index 1405 raises regional coverage from 55.625% to 63.5%, reaching 3,024 additional synthetic residents. Storm conditions without edits reduce coverage to 20.625%. See [regression tests](test/region.test.js) and the [regional view](region.jpg).

Release checks include a simulated forecast outage, a local worker fallback, a district intervention and undo, accessibility scans, shared scenarios, and the Bengaluru optimizer. The existing GitHub Actions workflow repeats the checks. Named plans stay in browser storage. The stateless forecast uses the encoded scenario without a user account.

## Resilience release

The lab now traces shortest routes on the pinned street graph, recalculates after a segment closure, compares normal service against the worst single-hub outage and exports every hub/speed combination. A second implementation independently reroutes every pair with each of its hubs removed.

At 18 km/h with two additional hubs and all streets open, normal / worst-outage counts are 89 / 59 for I + X, 87 / 60 for G + J and 72 / 61 for H + I. For [point 100](<https://citypulse-port-azure-hk.vercel.app/?lab&count=2&speed=18&goal=robust&sites=HI&point=100&road=2194>) with H + I, closing segment 2194 changes 4.86 minutes to 5.88. The threshold count drops from 72 to 71.

A browser audit found an accessible-name mismatch on the plan buttons. Preserving the visible name and moving the explanation to the accessible description corrected the issue. Browser tests cover the comparison, outage, closure, saved link, route and CSV download.

## Bengaluru extension

[Access Lab](https://citypulse-port-azure-hk.vercel.app/?lab) · [PR #1](https://github.com/hemanthkumar1012/CITYPULSE-A-living-digital-twin-of-a-city/pull/1) · [Data provenance](DATA.md)

The decision problem is how to place up to three hubs when five-minute coverage and average travel time disagree. We chose an exact search over a finite shortlist to avoid presenting a heuristic as optimal. At 18 km/h and two hubs the coverage winner I + X serves 89 locations (4.70 min mean). F + N serves 82 but improves the mean to 4.57 min. These are modeled trips on real streets, with synthetic demand. The test suite independently counts every pair at the 1,200 m threshold.

### Review and automation

- Requested @codex review on PR #1. The original [PR check](https://github.com/hemanthkumar1012/CITYPULSE-A-living-digital-twin-of-a-city/actions/runs/50516074605) passed.
- Verified 16 Node tests and a production build. Edge exercised keyboard selection, undo, comparison and URL replay. Axe reported zero rule violations for the tested WCAG 2.0/2.1 A/AA checks in three states. Manual inspection prompted a spacing correction and pin separation assertions at widths 320, 390, 768 and 1024.
- The workflow now runs checks every Monday as well as on pushes, PRs and manual dispatch. See the [release skill](.agents/skills/citypulse-check/SKILL.md).

### Benchmarks

Local Node v24.21.0 on Windows x64, two warmups and twenty measurements per task. Run `npm run bench` to repeat. Times vary by machine and load.

| Workload | Median, ms | P95, ms |
| --- | ---: | ---: |
| Graph and 25 shortest-path tables | 115.63 | 184.21 |
| Search all 2,024 triples | 100.45 | 142.57 |
| Port Azure snapshot | 76.03 | 90.23 |

### Model and effort

The session recorded gpt-6.3-astra with medium effort for implementation and this iteration. Codex handled the design, implementation and interpretation. Deterministic code handled enumeration, data reduction, route checks and timing. No cross-model comparison or manual effort change is claimed.

### Changes after Codex review

The [review](https://github.com/hemanthkumar1012/CITYPULSE-A-living-digital-twin-of-a-city/pull/1) raised two issues on the first implementation. The release now keeps both interfaces in main.js, template markup in index.html, scoped styles in style.css and routing in model.js. It still loads the Bengaluru data only when requested. The browser suite moved into test/browser.test.js under Node's test runner. CI installs Chromium before npm test so it runs alongside the 16 model tests.

## Original Port Azure release

| Stage | Evidence |
| --- | --- |
| Understand | Explore the trade-off between commuting and access to care when a bridge closes. Use synthetic residents so experiments are reproducible. |
| Plan | Separate the route model, worker, renderer and UI. Compare the same population and simulation time in both plans. |
| Build | Codex created the simulation and WebGL scene, then added interactive closures, stations, hospitals, trees, response routes and scenario links. |
| Test | Node tests exercise peak demand, routing, budgets, isolation, station effects, dispatch, utilities and link validation. The production build passed. |
| Review | Headless Edge desktop and 390 px mobile previews were inspected. The live deployment was checked for scenario replay, ambulance path, comparison, undo and hospital placement. |
| Document | README explains how to run the project, reproduce results and interpret assumptions. AGENTS.md describes contributor checks. |
| Ship | [GitHub](https://github.com/hemanthkumar1012/CITYPULSE-A-living-digital-twin-of-a-city) and [Vercel](https://citypulse-port-azure-hk.vercel.app/). |
| Automate | GitHub Actions runs the tests and build on pushes and pull requests. |

## Observed experiment

[Open this plan](https://citypulse-port-azure-hk.vercel.app/#480.closed-111.metro-62.health-72) and select Compare. The 08:00 snapshot has 1,601 planned trips. Closing bridge 111, adding metro junction 62 and opening a hospital at junction 72 leaves $43M. Indices in the link are zero-based.

| Metric | Original | Plan |
| --- | ---: | ---: |
| Average commute | 19.1 min | 18.9 min |
| Metro share | 24.5% | 29.4% |
| Hospital access | 25.5% | 47.8% |
| Pollution index | 12.9 | 12.2 |
| Water (L/h) | 16,654 | 16,944 |
| Power (kW) | 1,464 | 1,679 |

Codex capabilities used include source editing, command execution, browser testing, Git publication and Vercel deployment. This record summarizes observable work. It does not contain private session logs.

