  # Source-Anchor

  Source-Anchor is a privacy-first Chrome extension for capturing useful information without losing the original source context.

  It helps you save and retrieve snippets, pages, YouTube timestamps, articles, and PDFs in a structured way, so useful information does not disappear into
  bookmarks, random notes, or forgotten tabs.

  ## Why I Built It

  The problem was simple: I would often find something useful in a tab, article, PDF, or YouTube video, then forget exactly where it came from later.
  Bookmarks were too shallow, and normal notes usually broke the link back to the source.

  Source-Anchor was built to close that gap.

  ## Features

  - Save full pages and text selections
  - Capture YouTube timestamps automatically
  - Preserve PDF page anchors when available
  - Detect article-style pages and store available metadata
  - Organize anchors with tags and source types
  - Search and filter saved anchors quickly
  - Detect duplicates and update existing anchors cleanly
  - Export anchors as JSON or Markdown
  - Import JSON exports with backward-compatible normalization
  - Choose between confirmation-before-save and instant save
  - Store data locally for a privacy-first workflow

  ## How It Works

  Source-Anchor is designed around a simple loop:

  1. Find useful information
  2. Save it instantly
  3. Add tags if needed
  4. Retrieve it later with the original source intact

  ## Use Cases

  - Save an important explanation from a YouTube lesson with the exact timestamp
  - Save a useful line from an article without losing the article link
  - Keep track of PDF references with page anchors where available
  - Build a local research bank for study, writing, or independent learning

  ## Installation

  ### Option 1: GitHub Release

  1. Go to the latest release
  2. Download the release zip or source zip
  3. Extract it
  4. Open `chrome://extensions`
  5. Enable **Developer Mode**
  6. Click **Load unpacked**
  7. Select the `source-anchor` folder

  ### Option 2: Clone the Repository

  1. Clone this repository
  2. Open `chrome://extensions`
  3. Enable **Developer Mode**
  4. Click **Load unpacked**
  5. Select this project folder

  ## Current Capabilities

  - Page save
  - Selection save
  - YouTube timestamp anchoring
  - Article/PDF-aware capture
  - Tags and filtering
  - Import/export
  - Duplicate handling
  - Dark mode
  - Optional confirmation before save

  ## Product Direction

  Source-Anchor is intended to become a lightweight, local-first research capture tool for serious learners, researchers, and knowledge workers.

  Planned improvements include:
  - Chrome Web Store release
  - Demo media and onboarding polish
  - Possible local sync workflows in the future

  ## Privacy

  Source-Anchor is designed to store anchors locally on the user’s device. It does not require an account, and it does not depend on a remote backend for
  normal use.

  ## Tech

  - Chrome Extension
  - Manifest V3
  - JavaScript
  - Local storage
  - Native browser APIs

  ## Why This Matters

  This is not just a bookmarking utility. It is a tool built around a real workflow problem: preserving context while working online. The goal is to make
  useful information easier to capture, organize, and return to without adding unnecessary friction.

  ## Status

  `v2.0.0` is the first polished public release.

  ## License

  MIT. See [LICENSE](LICENSE).
