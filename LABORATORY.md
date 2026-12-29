# GNC demonstrator

Interactive GNC pages under `/academic/gnc/`.

| Path | Role |
|---|---|
| `src/gnc/routes.js` | Routes and titles |
| `src/gnc/sim.js`, `fsw.js` | Plant, sensors and the bridge to the C++ WebAssembly build |
| `src/gnc/experiments.js`, `campaign.js` | Fault replay, flexible body, stored descent replay, campaigns |
| `src/gnc/descent.js`, `descent.worker.js` | Live powered descent: C++ solver calls, in-flight replanning, comparison with `descent.json` |
| `src/gnc/orbit.js`, `od.js`, `screen.js`, `rescreen.js` | Orbit models |
| `src/gnc/architecture.js` | Architecture diagrams |
| `src/gnc/sourceConfig.js` | URL of the C++ and Python source repository |

While `SOURCE_REPO` is empty, `npm run dev` serves the source from `../gnc-demonstrator` (or `$GNC_SOURCE_DIR`) and a production build hides the links.

```sh
npm run lint
node scripts/test-laboratory.mjs --full
npm run build

sh scripts/build-fsw.sh ../gnc-demonstrator/cpp
python3 scripts/check-supervisor.py ../gnc-demonstrator/cpp/build/release/libfsw_capi.so
```
