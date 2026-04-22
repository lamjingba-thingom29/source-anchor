# Source-Anchor

**Source-Anchor** is a privacy-first Chrome extension for students and researchers who need more than bookmarks. It captures structured anchors from pages, articles, YouTube videos, and PDFs, then keeps them searchable in local storage.

Built for an independent Pearson Edexcel IAL workflow, it closes the gap between content consumption and reusable notes.

## What It Does

- Saves full-page anchors and text selections.
- Captures YouTube timestamps automatically.
- Detects article-style pages and stores metadata like author and description when available.
- Preserves PDF page anchors when the URL exposes a `#page=` fragment.
- Adds tags and source types so anchors can be filtered instead of dumped into one pile.
- Detects duplicates and updates existing anchors instead of blindly creating noise.
- Exports anchors as JSON for backup and Markdown for portfolio/blog workflows.
- Supports keyboard shortcuts and visible popup actions, not just context menus.

## Before / After

**Before Source-Anchor**
- Watch a Bicen Maths or CS lesson.
- Copy a useful line into random notes.
- Lose the exact timestamp, source context, and topic label a week later.

**After Source-Anchor**
- Save the exact selection or page in one action.
- Keep the YouTube timestamp or PDF page reference.
- Label it with tags that fit your own workflow.
- Find it later with search, tags, and filters.

## Current Workflow

1. Open any study source.
2. Save with:
   - the popup buttons,
   - the context menu,
   - or keyboard shortcuts.
3. Review the captured metadata in the save window.
4. Add tags.
5. Search, filter, export, or refine anchors later.

## Keyboard Shortcuts

- `Alt+Shift+S`: Save current page
- `Alt+Shift+X`: Save current selection

These can be changed from Chrome's extension shortcut settings.

## Installation

1. Clone this repository.
2. Open `chrome://extensions`.
3. Enable **Developer Mode**.
4. Click **Load unpacked**.
5. Select this directory.

## Roadmap

- Demo GIF / short walkthrough video
- Chrome Web Store packaging
- Richer PDF anchoring beyond URL page fragments
- Optional sync to a local Raspberry Pi node

## Why This Helps the Portfolio

This is not just a browser extension. It is evidence of a specific problem-solving loop:

- identify friction in a real learning system,
- build a tool that removes the friction,
- document the design decisions,
- and ship something other people can test.

That story is stronger than just saying "I made a Chrome extension."

## License

MIT. See [LICENSE](LICENSE).
