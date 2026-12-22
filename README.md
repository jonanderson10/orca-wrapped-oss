# Every Tap

Drop in your ORCA card activity CSV and see your year of Puget Sound transit: every tap as a dot, then your year as a story.

Unofficial. Not connected to ORCA or any transit agency.

## Privacy

It's a static site. Your file is read in your browser, never uploaded and never stored. There is no analytics, error reporting or map lookup. The page's security policy blocks it from contacting any server, and `npm run test:privacy` loads a file in a real browser and fails if a single request follows.

## Develop

    npm install
    npm run dev
    npm test
    npm run test:privacy

`src/model.js` reads the export and works out the year. `src/sample.js` writes the made-up rider shown first. `Taps.jsx` and `Story.jsx` are the two views, built on [UI SDK](https://github.com/vercel-labs/ui), which is in beta, so its version is pinned.

Never commit a real export. Tests use made-up riders only.

Trolleybus numbers (4300 to 4409, 4500 to 4563) come from Wikipedia's King County Metro fleet list.

## License

MIT. See [LICENSE](LICENSE).
