# Story Loom

Open index.html directly. The single offline page uses React and native browser text. No canvas, WebGL, Rust build, login, server calls or payments. Mara, Eli and Noor are fictional authors.

## Read and pick

The first page is the canonical story. Each + in the margin opens a comparison. The number is the count of other outgoing stretches. Switch alternatives to inspect each losing author, full text and local score. For different exits, follow both paths to their first common return. The text before and after provides context. Library contains each unspliced original.

Pick adds a single simulated 2000 Elo ballot at the fork. Another pick there replaces it. Withdraw to undo it. Next fork walks the current canonical route. Changes affect only this browser. Votes opens the simulation controls. No real chess account is connected.

## Write

Type > at the beginning of a line and start a sentence from the left. Click a matching sentence or press Tab to complete a unique candidate. Case and punctuation matter. Ordinary prose never binds. Repeats default to the next occurrence in order. A seam that would go backwards cannot catch.

The editor fills the window. The draft only shrinks when it overflows. A hidden copy measures the draft line positions. Between those boundaries the left column finds the largest standard font size that fits, then adjusts tracking and leading within bounds. The visible DOM stays selectable and copyable. No distortion or transformed glyphs. An interval with zero space has a + to open its words. Very dense text may become tiny. Library and controls can scroll independently.

Enter braid adds one local fourth story. It replaces your previous entry and resets simulated ballots. Each nonblank source line is one selectable unit. Finish with an Isaiah citation. Only syntax and chapter range are checked.

The workspace saves to local storage when available. Storage for file URLs varies by browser. Export the draft before clearing data. Restore example resets the draft and simulation.

## Election

Each candidate has a simulated patron and a chess player. Score is half the share of capital plus half the share of chess weight. A positive rating contributes 10^(rating/400). Zero abstains and an empty house contributes zero. Ties and wholly unvoted forks favor earlier entries.

- Greedy chooses the highest score at each fork.
- Span challenges the route to a shared exit using the average displaced score. Where exits differ it compares the first choices.
- Viterbi maximizes the product of local shares over a complete route.

## Build

Run npm install and npm test. This runs algorithm tests, rebuilds index.html with esbuild and checks the offline reader and editor in jsdom. Simulated rectangles do not test visual rendering, browser clipboard permissions or real line wrapping. The earlier WebGL experiment is preserved in commit 035eb5b.
