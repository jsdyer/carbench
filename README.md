# Car Bench

Compare Canadian vehicle energy and ownership scenarios using real NRCan fuel-consumption, battery-electric and plug-in-hybrid ratings. Keyless monthly collection; all personal calculations run locally.

<!-- coolcode:guide -->
Under Canadian ratings, choose a model year and search any make, model or class. Compare up to three variants. Enter annual kilometres, city driving share, local fuel prices and home/public charging costs. Plug-in hybrids include both electricity and any reported fuel use in charged mode. Add each vehicle's purchase price, expected resale and annual insurance/maintenance to compare an ownership period. Prices begin as editable examples; purchase and other costs begin at zero. Explicitly saved comparisons preserve original source records and capture dates. CSV exports include assumptions. The U.S. ratings tab compares two EPA vehicles in metric units with local prices. Adjust city share, share a vehicle pair or request U.S. recall campaigns by make, model and year.

To price one trip, select two Canadian vehicles that use the same grade of regular gasoline, premium gasoline or diesel. Choose **Compare this trip in Fuel Window** to use their latest published combined ratings. Your driving mix, multiplier and personal costs stay in Car Bench. Electric, plug-in and E85 vehicles remain in the ownership comparison.
<!-- /coolcode:guide -->

## Sources and coverage

[NRCan fuel consumption ratings, Open Canada](https://open.canada.ca/data/en/dataset/98f1a129-f628-4ce4-b24d-6f16bf24dd64), under the Open Government Licence. Five current English CSV resource IDs are configured in `config/sources.json`: fuel/conventional hybrids 2015–2024, 2025 and 2026; BEV and PHEV 2012–2026. The collector obtains their current download URLs from CKAN metadata, validates headers, numbers, minimum coverage and expected HTTPS host, and records hashes and actual resource edition dates. It never substitutes collection time for source update time. Failed fetches/parsing fail the workflow and do not deploy partial data.

Records are deduplicated by model-variant identity and sharded by year in `web/data/`. The app derives all years, counts and search choices from those real records. 2012–2014 contain only electric/PHEV catalogues. Source tables can omit or change models. Standard lab ratings are not actual driving measurements. No prices or guarantees are implied.

## U.S. ratings and recalls

[Try a gas Corolla and its hybrid counterpart](https://coolcode.ca/carbench/us/#a=45931&b=46131). Search model years and variants, then use A or B to replace either vehicle. Both vehicles share a price when they share a fuel grade. The pair link contains EPA IDs only. The CSV also records assumptions and dates.

The U.S. tab uses [EPA and DOE FuelEconomy.gov](https://www.fueleconomy.gov/feg/download.shtml) model-year ratings. The initial public-domain [OpenDataSoft mirror](https://public.opendatasoft.com/explore/dataset/all-vehicles-model/information/) dated June 3, 2024 provides 47,431 eligible rows across 1984–2025. The tab reports the actual file in use, its date if provided, retrieval date and year range. Latest model years can be incomplete. EPA IDs identify test configurations. Canadian variants, trim names and test methods can differ. Avoid matching records by model name alone.

Liquid fuels use 100 × 3.785411784 ÷ 1.609344 ÷ U.S. MPG. With custom city share, convert city and highway MPG separately, then weight litres by kilometres. Battery vehicles always use combined kWh/100 miles ÷ 1.609344. Plug-in hybrids use first-fuel mode only. Unrated combinations, hydrogen and CNG are excluded. Prices are editable Canadian examples. The U.S. view covers energy costs only.

The optional [NHTSA lookup](https://www.nhtsa.gov/nhtsa-datasets-and-apis) requests a single U.S. model on explicit submission at `https://api.nhtsa.gov/recalls/recallsByVehicle` using make, model and modelYear. Edit the fields if EPA names include trim details. Campaign IDs identify distinct notices, never individual vehicles or outstanding repairs. Verify exact coverage [by VIN with NHTSA](https://www.nhtsa.gov/recalls). Car Bench does not request VINs, run batch lookups or save the responses.

## Calculation

Fuel litres = annual kilometres / 100 × city/highway-weighted L/100km. Electric use = applicable kilometres / 100 × combined kWh/100km. PHEV charged-mode distance is an explicit assumption and includes its reported simultaneous fuel component; the other distance uses gasoline-mode ratings. Public charging prices are weighted by the share of charging energy. A sensitivity multiplier applies to consumption without claiming to model weather. Annual costs combine energy and visitor-entered other costs; period totals add purchase, subtract resale and multiply annual running costs. Financing, changing energy prices and emissions calculations are excluded.

## Expand or customize

The optional Fuel Window link uses each public Canadian variant’s year and ID in a URL fragment. Fuel Window requests the matching public year files and verifies both vehicles again. These links can stop working if a variant disappears. They never transfer saved comparison records. For additional grades, update `tripPairs` in `web/model.mjs` and the grade mapping in Fuel Window’s `web/vehicle-model.mjs` together after confirming equivalent price coverage. Run the checks below for both projects and publish Fuel Window before Car Bench.

Add resource IDs and their `fuel`, `electric` or `plugin` schema kind to `config/sources.json`, then run `python3 scripts/refresh.py`. Schema changes must be handled and tested explicitly. Do not substitute original two-cycle pre-2015 ratings into the same comparison. Update the README coverage when adding years. Run the Pages workflow manually to collect and publish; scheduled checks run monthly. No API keys are required.

For U.S. ratings, `python3 scripts/us.py` checks the official zipped CSV on main pushes and existing monthly and manual runs. It writes `web/us/ratings.json` atomically after schema, uniqueness, numeric and coverage checks. If the direct download fails and the saved edition is still from OpenDataSoft, the workflow also checks that dated mirror. A failed refresh emits a warning and preserves the last good U.S. file. To reproduce the initial seed run `python3 scripts/us.py --mirror` in a clean copy without a direct U.S. edition. A mirror cannot replace an official edition. Adjust examples and defaults in `web/us/settings.mjs`. The offline build derives `/carbench/us/status.json` from that validated capture. Use `checked` (last successful retrieval, UTC) with a 45-day threshold for freshness monitoring. `modified` is the publisher date when available. `count` includes eligible configurations only.

For Canadian ratings, the default build uses the committed snapshot and is offline. The first main push captures data if no snapshot is committed. Later source-change pushes publish the saved edition; schedules and manual runs capture fresh data, commit the validated snapshot and publish it. A dedicated schedule guard keeps only this collector active. Register `.github/workflows/pages.yml` with the hub watchdog and a freshness check on `/carbench/data/index.json` → `capturedAt` (45 days).

## Development and privacy

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, `python3 scripts/build.py`; browser checks run in CI. Main builds deploy with GitHub Pages Actions. Price and distance assumptions stay on the device. The U.S. recall search sends the three labelled vehicle fields to NHTSA only when submitted. Explicit saves use `coolcode:carbench:comparison:v1` and can be deleted. The standard visit counter receives the tool ID, not vehicle choices or costs.

## Ready-to-use example

[Electric Car Energy Costs in Canada](https://coolcode.ca/carbench/electric-car-ratings.html) opens this scenario in the same tool. See the annual electricity cost for a battery electric vehicle from the published Canadian ratings. The example uses 20,000 km a year. Change the vehicle, distance or charging prices to compare your own costs.

### Search and vehicle links

Each Canadian match shows an annual energy estimate as you type. The estimate uses the same calculation as the shortlist, including distance, prices and the charging mix. Use **Prices & km** to change the example assumptions. Select a **Vehicle link** to share one Canadian rating by model year and variant ID. A fresh visit uses the example prices. Vehicle links never contain driving inputs or saved comparisons. A missing variant is identified before showing alternatives.

The U.S. pair link opens with both annual amounts and their difference. **Change vehicles** shows a preview for the highlighted model before replacing either choice. The linked records use the latest saved ratings, so a particular configuration can disappear after a source update.

### Shortlist

Choose up to three vehicles across model years. The shortlist shows each vehicle’s annual energy estimate in CAD using the same distance and prices as the full comparison. Invalid inputs clear estimates. Use **Prices & km** to replace example rates and **Ownership** to add purchase, resale and other expenses. The shortlist uses the existing on-device comparison and adds no new saved data.
