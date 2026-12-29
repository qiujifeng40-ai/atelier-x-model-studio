# ATELIER X · 星海途虚拟模特经纪

The Chinese-language app runs locally in a browser with React 19, TypeScript, Vite, Tailwind CSS v4 and SheetJS. A single data set powers the masked showroom and the internal workbench.

## Run and verify

Use Node.js 24 with npm. The tests use Node's built-in TypeScript stripping and test runner.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npm run preview
```

The build runs TypeScript project checks and writes a static site to `dist/`. Serve the files at the site root or under a subpath such as `/atelier-x-model-studio/`. Hash routes such as `/atelier-x-model-studio/#dossier/M01` support direct links and refreshes without server-side rewrites. SheetJS loads on the first workbook action.

## Try the demo

| Route | What to try |
| --- | --- |
| `#roster` | Filter by specialty and availability, bookmark a model or open her dossier. |
| `#dossier/M01` | Expand the SKU breakdown, change modes and drag the Version A/B divider for VP26W-C018. |
| `#booking` | Select a category for an available model, save a local inquiry and review its receipt. |
| `#studio` | Review the two excluded images. Merge pending groups, bind an existing profile or create M09. Download a template or export the current assignments. |
| `#arena` | Inspect baselines, toggle first launches, publish M07 or log a Version B for an M08 warning. |

The demo includes 36 assigned rows, three pending rows and two excluded rows. Its dates are relative to the day the demo is initialized. Resetting the demo refreshes the fast-test window and restores the original profiles, assignments, favorites and rescue records. Saved inquiries remain until individually deleted.

## Import a shop worksheet

1. On page 04, choose or drop an `.xlsx`, `.xls` or `.csv` file. The importer suggests a worksheet, detects the header and maps English and Chinese field names. Review the selectors, excluded images, skipped rows and preview before confirming.
2. Provide store, SKU, category, impressions and either clicks or CTR. Add price band or unit price, launch batch, launch date or age in days, first-launch flag, orders or CVR, return rate or return count, and GMV for complete metrics. Counts take precedence over rates. Use percentages such as `4.2%` or fractions such as `0.042`. Blank first-launch flags default to first launch.
3. Provide an image URL or a bundled image path, an optional shot type and the shop's face cluster ID. Model codes and known names can preassign profiles. Unrecognized profiles stay available for manual binding. The importer flags flat lays, hangers, details and missing imagery using the paths and metadata. Review or restore excluded rows on page 04.
4. Confirming replaces the SKU rows and rescue log, resets the first-launch toggle and keeps the current profiles, publication status, favorites and inquiries. The assignment export preserves original face IDs, merge groups, exclusions and model codes. It is a SKU worksheet. It does not include profile definitions, inquiries or rescue records.

Clustering uses the supplied AI face IDs within each store. Without IDs, it groups by model labels, known outfit metadata or identical image URLs. No biometric recognition service runs in this app. Manual merges preserve the original store and cohort for each row. M07 and M08 illustrate internal profiles with two of the supplied lookbook shots. The built-in licenses, scores and schedules are illustrative.

## How metrics work

The engine excludes filtered images, zero impressions and, when enabled, repeat launches. Unclaimed items contribute to baselines. Each strict cohort shares a store, category, price band and batch. A singleton or an incomplete price band or batch falls back to eligible rows from the same store and category, even across other bands or batches. The breakdown shows the sample sizes and any fallback.

| Measure | Per-row comparison | Weight across rows |
| --- | --- | --- |
| CTR premium | Row CTR divided by cohort CTR, minus one | Impressions |
| CVR index | Row CVR divided by cohort CVR, times 100 | Clicks with measured orders |
| Return delta | Row return rate minus cohort return rate, in percentage points | Orders, or one when only a rate is supplied |

Missing measurements, zero denominators and comparisons without peers display a dash. On Shanghai calendar days 3 through 5 after launch, a CTR premium below −12% triggers a warning and a premium above +15% qualifies for extra promotion. The Version A/B log compares the same store and SKU and adds a case to the Version B dossier. Original measured rows stay intact.

## Storage and privacy

The versioned key `atelier-x.studio.v1` in localStorage holds the data in this browser. Tabs on the same origin receive saved changes. Each tab controls its own display mode. Inquiries are local receipts and do not send messages or reserve a slot. If the browser blocks storage or exceeds its quota, the app displays a warning.

The mode switch masks visible information only. Anyone with access to this browser can open pages 04 and 05 and inspect the underlying data. Use a trusted device. A shared public deployment with confidential records would require separate authenticated storage and server-side authorization.

The 15 supplied photographs live in `public/images/models/`. Imported HTTP(S) image addresses may be requested by the browser and fall back to a labeled local placeholder on failure. The site requests Google Fonts and falls back to system fonts when offline.
