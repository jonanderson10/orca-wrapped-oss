# Every Tap

Drop in your ORCA card activity CSV and see your year of Puget Sound transit: every tap as a dot, the places you got on, then your year as a story.

Unofficial. Not connected to ORCA or any transit agency.

## Privacy

It's a static site. Your file is read in your browser, never uploaded and never stored. There is no analytics or error reporting. The map ships with the site, so no stop is looked up and no tiles are fetched. The page's security policy blocks it from contacting any server, and `npm run test:site` loads a file in a real browser and fails if a single request follows.

## Develop

    npm install
    npm run dev
    npm test
    npm run test:site

`src/model.js` reads the export and works out the year. `src/sample.js` writes the made-up rider shown first. `src/map.js` places taps on the map. `Taps.jsx`, `MapView.jsx` and `Story.jsx` are the three views, built on [UI SDK](https://github.com/vercel-labs/ui), which is in beta, so its version is pinned.

Never commit a real export. Tests use made-up riders only.

## Map data

`src/places.json` holds stops, shoreline, rail and ferry lines from the Washington State Department of Transportation's [public map service](https://data.wsdot.wa.gov/arcgis/rest/services/Shared/TransitData/MapServer), trimmed to Puget Sound. WSDOT doesn't guarantee its accuracy and isn't liable for its use. It isn't covered by this repo's MIT license. `npm run places` rebuilds it.

The Seattle Center monorail stop isn't in that data and is placed by hand in `src/map.js`. Ferry taps go to the dock their crossing names first. A tap with no stop, or a stop the list doesn't have, is counted under the map instead of guessed.

Trolleybus numbers (4300 to 4409, 4500 to 4563) come from Wikipedia's King County Metro fleet list.

## License

MIT. See [LICENSE](LICENSE).
