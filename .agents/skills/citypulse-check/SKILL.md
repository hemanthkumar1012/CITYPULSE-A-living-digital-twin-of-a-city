---
name: citypulse-check
description: Verify a CityPulse release or investigate regressions in travel time, coverage, links and accessible map controls.
---

# CityPulse release check

1. Read AGENTS.md and DATA.md. Preserve the network revision, units and the distinction between hypothetical demand and mapped streets.
2. With Node 24 run npm ci, npm test, npm run build and npm run bench. Record the platform, warmups, sample count and p95. Compare equivalent machines and workloads.
3. Use a Playwright Chromium installation and run npm run test:browser. The tests exercise a local production preview. Check browser console errors and inspect the mobile map for overlapping controls.
4. For a live release, open the supplied public URL in a fresh session. Check /?lab for the 18 km/h pair search (276 plans, 89 of 144 covered). Change the objective to mean, run again and verify 82 covered. Reopen the copied link and compare the measures. Check /#480.closed-111.metro-62.health-72 for $43M left and 47.8% hospital access.
5. Report actual failures, skipped checks, release SHA and links. Separate passing test results from scheduled future runs. Keep private logs and credentials out of the repository.

