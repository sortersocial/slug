# Story Loom

Open index.html directly in a modern browser. The React bundle runs offline, separate from Slug's server, auth, CLI and public rankings. No payments or real ballots. Mara, Eli and Noor are fictional authors.

## Try the sheet

- Write on the right. The sample catches three times. Delete the marker before “There was no silver left.” and restore it. Add lines between the first two catches until the original stretches. Pull a ridge down or click it to read the gathered passage in a dialog.
- Start a line with > and type the first words of a sentence on the left. Click a lit occurrence, or Tab to complete a unique prefix. Exact case and punctuation matter. Ordinary prose never binds. Exact repeats choose the next in order unless you select another occurrence. An earlier seam cannot follow a later one. The search is limited to today's displayed path.
- The draft is a plain textarea with a matching measurement layer. Only the left page adapts to its heights. In fallback mode a CSS ridge stands in for the mesh. White space fills an interval with no source lines. Use Library for the full unwarped reading or any author's intact work.
- Enter braid adds one local fourth story. It replaces any previous fourth entry and resets ballots. Each nonblank source line is one selectable unit, so use one sentence per line to offer finer seams. The draft needs a final Isaiah citation. Only syntax and chapter range are checked. The shared example ending is recognized automatically.
- Your story and simulation persist in this browser when local storage is available. File URL storage varies by browser. Export your draft from the header before clearing storage. Library exports a reading without markers. Restore example resets the prototype. Version one data remains under a different storage key.

## The election

Votes controls hypothetical patrons and chess players. Each candidate has one of each. Score at each fork is half its share of total capital plus half its share of chess weight, where a positive Elo weighs 10^(Elo/400). Zero abstains and an empty house contributes zero. Ties and wholly unvoted forks favor earlier entries. Choosing another rule shows a counterfactual. The example has the same path under Greedy and Span until votes change.

- Greedy chooses the highest local score.
- Span starts with the deepest available successor and challenges it with progressively shorter routes. A shortcut must beat the arithmetic mean score along the current route to its exit. For incomparable exits compare the local scores. This is one experimental interpretation.
- Viterbi maximizes the product of normalized outgoing scores to an ending using log scores and reverse topological order.
- Internally, stories share identified occurrences. A catch can promote an internal sentence into a new fork. The path prints a shared sentence once and assigns its display color to the incoming author. Edges retain authorship. The graph rejects cycles. A route can skip an interior fork without deleting its votes. A draft marker may consequently lose its match.

## Folded paper renderer

The main desk fits the viewport. The draft font shrinks on overflow, so very long drafts can become hard to read. Library, instructions, unfolded text and voting controls can scroll separately. Look for 3D beside Canonical reading. Flat means WebGL2 or WebAssembly was unavailable.

The idea comes from WebMGE's early Rust WebGL2 renderer (91430b27) and its later texture-based glyph renderer. Here Rust exports the tessellated sheet directly through a WASM memory view. The JS side makes one supersampled ink texture using browser line breaks and fonts, then WebGL2 maps it over the mesh. Each interval is pinned at both ends. Compression raises alternating panels with small bevels. Expansion bows the sheet and draws its waist inward. Move the cursor to change the light or drag a handle down to lift a fold. Reduced motion skips interpolation and pointer lighting. This is a geometric model, not a cloth simulation.

## Build and checks

Install Rust stable via rustup and add the wasm32-unknown-unknown target for stable. Run npm install then npm test. This runs the algorithm tests, rebuilds index.html and exercises the bundle in jsdom using simulated layout rectangles. The tests include a native Rust geometry check, an execution of the bundled WASM mesh and both fallback and mocked WebGL wiring. They do not test actual browser rendering. For manual review check resizing, undo, typing at the caret, pulling folds, vote changes, narrow screens and reduced motion. The prior prototype is in commit 0ada6b6.
