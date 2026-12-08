# Industrial asset sandbox

This workspace uses a separate copy of the industrial runtime and the database `lignox_asset_demo`, loopback port 19882, backend 19881, frontend 19880. The website staging environment is separate on 19443. The industrial source at D:/lignox, operational configuration, licensed installations and operational databases are outside the write scope.

The schema-only baseline contains no data statements. Its local import produced 139 tables on the available PostgreSQL 16 image. The official bootstrap compared the schema against the local dump and all 63 forward migrations passed. The industrial backend returned ready. The seed succeeded against this database. It creates 12 connected synthetic orders, employees, customers, suppliers, materials, stations, capacities and routing. Additional financial and quality scenarios require validated fixture expansion before publishing those screen categories.

The asset pipeline needs a separate active license for factory `website-asset-demo` and install ID `LX-WEBSITEASSETDEMO`. Industrial routes currently return 403. The tool execution policy blocked attempting local license issuance; operational entitlements and private signing keys are excluded from this workflow. Use a valid license issued by the owner for the sandbox only. Keep the license outside the repository. No operational or synthetic mock captures are represented as private industrial product screenshots.

## Repeat the verified seed and capture

Run psql against the isolated database and apply `_tools/industrial-demo-seed.sql`. It checks the database name, user and order namespace before writing. Run the official frontend and backend from the isolated copy. Set the frontend's API base to http://127.0.0.1:19881. Keep the two runtime listeners local.

Create a private JSON plan with a verified release string and `routes`. Each route takes `id`, `route`, `visibleText` identifying an actual synthetic record, `use` listing website locations, and optional `containsModel` and `publicationApproved`. A login screen, empty state or blocked API must have no qualifying demo marker. Supply at least 30 distinct routes with eligible data. Resolve model rights and validate capabilities before marking a model view approved.

Set `LIGNOX_DEMO_LOGIN`, `LIGNOX_DEMO_PASSWORD`, `CHROMIUM_PATH` and `FFMPEG_PATH` privately. Install Playwright separately or set `PLAYWRIGHT_MODULE` to an existing installation. Run `node _tools/capture_industrial_demo.cjs <private-plan.json> <private-output-directory>`. It checks backend readiness and the demo license, blocks non-demo origins, exports PNG and WebP at 1920×1080 and 2560×1440, and writes a review manifest. Review that manifest, visible records and missing views before copying explicitly approved output into the website. Do not copy licenses, fixtures carrying private data, or model files with unresolved rights. Video screen recordings and verified imagery remain pending.
