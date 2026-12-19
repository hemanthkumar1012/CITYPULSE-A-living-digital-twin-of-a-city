# Repository Guidelines

The entry module loads the Bengaluru lab when the URL includes `?lab`. Keep graph preprocessing and site search in lab-model.js. Preserve OSM attribution and version the data before changing site identifiers. Review DATA.md before touching the importer. Use the citypulse-check skill in .agents/skills for release checks.

## Structure
Keep deterministic calculations in model.js and simulation requests in worker.js. Use city.js for Three.js geometry, rendering and hit testing. Wire UI events in main.js. Keep static markup and responsive styles in index.html and style.css. Tests live in test/.

## Development
Use Node 22.12+ or 24. Run npm ci, npm test and npm run build. Start a local server with npm run dev. Check both desktop and phone widths in a browser with WebGL 2.

## Conventions
Use ES modules, two spaces, single quotes and camelCase. Keep model functions pure. Keep the population seed fixed for fair comparisons. Preserve the meaning of published scenario links when changing road indices. Never include real location histories or personal data.

## Tests and review
Name tests test/*.test.js and use node:test with strict assertions. Cover disconnected trips, budget limits, edited routes and serialization. For visible changes, test the central bridge scenario in the README, pause and resume the timeline, rotate the camera and inspect an ambulance path. Include observed before/after metrics in the PR. Use short imperative commit messages and document any changed model assumptions.

