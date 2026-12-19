# CityPulse development record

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

