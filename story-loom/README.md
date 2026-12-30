# Story Loom

Open index.html directly in a modern browser. The React bundle runs offline, separate from Slug's server, auth, CLI and public rankings. No payments or real ballots. Mara, Eli and Noor are fictional authors.

## Try the sheet

- Write on the right. The sample catches three times. Delete the marker before “There was no silver left.” and restore it. Add lines between the first two catches until the original stretches. Pull a ridge down or click it to read the gathered passage in a dialog.
- Start a line with > and type the first words of a sentence on the left. Click a lit occurrence, or Tab to complete a unique prefix. Exact case and punctuation matter. Ordinary prose never binds. Exact repeats choose the next in order unless you select another occurrence. An earlier seam cannot follow a later one. The search is limited to today's displayed path.
- The draft is a plain textarea with a matching measurement layer. Only the left page adapts to its heights. A visible ridge is an illustration of surplus length, drawn with CSS. White space fills an interval with no source lines. Use Library for the full unwarped reading or any author's intact work.
- Enter braid adds one local fourth story. It replaces any previous fourth entry and resets ballots. Each nonblank source line is one selectable unit, so use one sentence per line to offer finer seams. The draft needs a final Isaiah citation. Only syntax and chapter range are checked. The shared example ending is recognized automatically.
- Your story and simulation persist in this browser when local storage is available. File URL storage varies by browser. Export your draft from the header before clearing storage. Library exports a reading without markers. Restore example resets the prototype. Version one data remains under a different storage key.

## The election

Votes controls hypothetical patrons and chess players. Each candidate has one of each. Score at each fork is half its share of total capital plus half its share of chess weight, where a positive Elo weighs 10^(Elo/400). Zero abstains and an empty house contributes zero. Ties and wholly unvoted forks favor earlier entries. Choosing another rule shows a counterfactual. The example has the same path under Greedy and Span until votes change.

- Greedy chooses the highest local score.
- Span starts with the deepest available successor and challenges it with progressively shorter routes. A shortcut must beat the arithmetic mean score along the current route to its exit. For incomparable exits compare the local scores. This is one experimental interpretation.
- Viterbi maximizes the product of normalized outgoing scores to an ending using log scores and reverse topological order.
- Internally, stories share identified occurrences. A catch can promote an internal sentence into a new fork. The path prints a shared sentence once and assigns its display color to the incoming author. Edges retain authorship. The graph rejects cycles. A route can skip an interior fork without deleting its votes. A draft marker may consequently lose its match.

## Build and checks

Run npm install then npm test. This runs the algorithm tests, rebuilds index.html and exercises the bundle in jsdom using simulated layout rectangles. It does not test browser rendering. For manual review check resizing, undo, typing at the caret, pulling folds, vote changes, narrow screens and reduced motion. The prior prototype is in commit 0ada6b6.
