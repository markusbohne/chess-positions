# Judge the Position

A web app for practising chess evaluation: you see a position, decide who is better, and then analyse it with
Stockfish right in the browser. There is no backend, your progress is kept in local storage.

The bundled positions come from real games published by [The Week in Chess](https://theweekinchess.com/twic).
Their evaluations and best moves were computed with Stockfish 19 Lite.

The app has a light and a dark mode. It follows the system setting until you switch with the button in the header.

## Setup

Requires Node.js 24 or later.

```sh
npm install
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Tests with Vitest |
| `npm run validate:positions` | Check `public/positions.json` |
| `npm run build` | Type check and production build to `dist/` |
| `npm run preview` | View the build locally under `/chess-positions/` |

Before `dev` and `build`, `scripts/copy-stockfish.mjs` copies the engine from `node_modules` to
`public/stockfish/`. That folder is listed in `.gitignore`.

## Data format

`public/positions.json` contains a list of positions:

```json
{
  "id": 0,
  "fen": "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
  "game": {
    "white": { "name": "Example, Anna", "title": "GM", "elo": 2600 },
    "black": { "name": "Example, Ben", "title": "IM", "elo": 2450 },
    "event": "Example Open",
    "date": "2021-11-08",
    "result": "1/2-1/2"
  },
  "eval": { "type": "cp", "value": 30 },
  "bestMoves": ["a7a6", "g8f6"]
}
```

| Field | Meaning |
| --- | --- |
| `id` | Integer, consecutive from 0 |
| `fen` | Complete, legal FEN |
| `game` | Object with optional details. `white` and `black` (`name`, `title`, `elo`) are shown next to the board. `event`, `date` (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`) and `result` (`1-0`, `0-1` or `1/2-1/2`) appear only after the answer. Leave out what is unknown, `{}` is valid |
| `eval` | Always from White's perspective. `cp`: centipawns, `mate`: mate in n moves (positive: White mates, negative: Black mates) |
| `bestMoves` | Optional, 0 to 3 legal moves in UCI notation (`e2e4`, promotion `a7a8q`) |

A position counts as equal from −50 to +50 centipawns. The value is defined as `BALANCED_THRESHOLD_CP` in
`src/config.ts`.

## Adding positions

1. Append new entries **at the end** and use the next free ID.
2. Do not change or remove existing IDs, because saved progress refers to them.
3. Run `npm run validate:positions`. It checks the format, IDs, FENs and best moves and reports positions that are
   already included, even if only the move counters differ.
4. Push to `main`. The workflow checks the file again and deploys only if it is valid.

At runtime the app skips invalid entries and reports them in the browser console.

## Enabling GitHub Pages

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Push to `main` or start the workflow manually under **Actions**.

The app is then available at `https://<user>.github.io/<repo>/`. In GitHub Actions, `vite.config.ts` derives the
base path and the source code link from the repo name. Locally it uses `markusbohne/chess-positions`.

## Technical notes

- `src/lib/`: logic without Vue (evaluation, UCI parser, engine control, progress, selection)
- `src/composables/`: `useStockfish`, `useAnalysis`, `useProgress`, `useTheme`
- `src/components/`: user interface, `ChessBoard.vue` integrates Chessground directly

The app uses the lite single-threaded variant of Stockfish 19. The multi-threaded variants need COOP/COEP
headers, which GitHub Pages cannot set. The engine (about 1.8 MB) loads only when you open an analysis.

## License

[GPL-3.0](LICENSE). Dependencies and their licenses: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
