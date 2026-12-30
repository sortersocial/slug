# Story loom

Open index.html in a modern browser. The bundle is self-contained. This local React prototype lives alongside Slug without changing the server, CLI or package releases.

Click an original sentence to insert it at the draft cursor, or type it yourself. Change lets you paste another source. The editor matches complete case-sensitive sentences in order using English sentence segmentation, Unicode normalization and normalized whitespace. Repeated sentences pair by occurrence. Unfold exposes gathered lines. Use Read to switch passages, then Export to save that reading as plain text. A composite reading formats passages as separate paragraphs. Editing resets the reading choices.

One workspace is saved in local browser storage where available. File URL storage can be temporary. Export before replacing a draft. Nothing is published.

For development, run npm install, then npm test. This rebuilds the offline page via esbuild and runs matching, fold geometry and jsdom interaction tests. The DOM test uses synthetic sizes. For visual QA, open the example, change punctuation in the plough sentence, undo it, expand the fold and resize the window. Check that cursor position, highlighting and threads stay aligned.
