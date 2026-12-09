<div align="right">

[Русский](README.ru.md) | **English**

</div>

<div align="center">

# Plotweave Studio

**Browser-based narrative design studio**

[![License: MIT](https://img.shields.io/badge/License-MIT-8b5cf6.svg)](LICENSE)
[![PWA: installable](https://img.shields.io/badge/PWA-installable-8b5cf6.svg)](manifest.webmanifest)
[![Website: live](https://img.shields.io/badge/website-live-22c55e.svg)](https://nohci-software.github.io/plotweave-studio/)
[![Build: none](https://img.shields.io/badge/build-none-22c55e.svg)](#development-and-validation)
[![Made by Nohci Software](https://img.shields.io/badge/made%20by-Nohci%20Software-0ea5e9.svg)](https://github.com/Nohci-Software)

</div>

**Plotweave Studio** is a browser-based narrative design tool that combines a visual branching-story editor, RPG variables, a world database, design documentation, and an integrated playtest in one workspace.

The application requires no installation or build process. It is a static HTML/CSS/JS website that runs directly in a browser. No backend is required, and projects are stored in the browser's local storage.

The project is created and published under [Nohci Software](https://github.com/Nohci-Software). Development is carried out by a single author with the assistance of AI tools.

<p align="center">
  <a href="https://nohci-software.github.io/plotweave-studio/"><strong>Open Plotweave Studio →</strong></a>
</p>

---

![Plotweave Studio main screen](docs/preview.png)

## Table of Contents

- [Quick Start](#quick-start)
- [Features](#features)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Languages](#languages)
- [Install as an App (PWA)](#install-as-an-app-pwa)
- [GitHub: Save to Gist](#github-save-to-gist)
- [Data and Backups](#data-and-backups)
- [Technologies](#technologies)
- [Project Structure](#project-structure)
- [Demo Project](#demo-project)
- [Development and Validation](#development-and-validation)
- [Contributing](#contributing)
- [AI Disclosure](#ai-disclosure)
- [License](#license)

## Quick Start

1. Open `index.html` in your browser.
2. Alternatively, run `Start Plotweave.bat` to open the application in your default browser.
3. Or start a local static server:

```bash
python -m http.server 8123
```

Then open `http://127.0.0.1:8123/`.

Recommended browsers: recent versions of Chrome, Edge, Firefox, or Safari. The application works through `file://` and on static hosting services such as GitHub Pages, Netlify, and Cloudflare Pages.

## Features

### Home Screen and Projects

- Project library with cards, search, modification dates, and statistics.
- Create projects from scratch or from a demo template.
- Duplicate, delete, and import projects.
- Export and import a backup of the entire project library.
- Option to open the home screen on startup.

### Story Editor

- **Graph** — eight node types: start, scene, choice, condition, action, event, ending, and note.
- **Branching** — connections between ports, separate outputs for choice options, Yes/No branches, and conditions.
- **RPG variables** — numeric, string, and boolean values with initial values and descriptions. Renaming a variable automatically updates references in conditions and actions.
- **Conditions and actions** — a built-in expression parser that does not use `eval`. Examples: `gold >= 5`, `hasAmulet && courage > 1`, `gold -= 5`, `reputation += 1`.
- **World database** — characters, items, locations, quests, factions, and other entries with tags, descriptions, search, and type filters.
- **Documentation** — design-document pages with Markdown and a live preview, including tables.
- **Playtest** — play through the story inside the editor, evaluate conditions, change variables, and inspect the event log, counters, and endings.
- **Project validation** — find issues in the graph, connections, and expressions, with navigation to the problematic node.
- **Workflow tools** — autosave, undo/redo, pan and zoom with saved viewport, automatic graph layout, context menus, and JSON/Markdown export.

![Story editor: graph, inspector, and connections](docs/editor.jpg)

## Keyboard Shortcuts

| Action | Keys |
| --- | --- |
| Delete selected node or connection | `Delete` / `Backspace` |
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Y` / `Ctrl+Shift+Z` |
| Save now | `Ctrl+S` |
| Fit graph to screen | `F` |
| Zoom | `+` / `−` or mouse wheel |
| Pan | Drag the graph background |
| Close window / clear selection | `Esc` |
| Help | `?` |

Double-click an empty area of the graph to open the quick node-creation menu. Right-click a node or connection to open its context menu.

## Languages

The interface is fully localized, including the home screen, editor, database, documentation, playtest, validation, settings, and notifications.

- Switch languages using the **RU / EN** buttons on the home screen or **Settings → General → Language**.
- The selected language is saved in the browser.
- The default language is determined by the browser language.
- User-created content, such as project names, node titles, and descriptions, is not translated.

## Install as an App (PWA)

Plotweave is a Progressive Web App and can be installed as a standalone application. Installation is optional and is never triggered automatically.

- **Chrome / Edge**: use the install icon in the address bar or the “Install app” button on the home screen or in settings.
- **Safari (iOS / iPadOS)**: choose “Share” → “Add to Home Screen”.
- Installation is available over HTTPS or on `localhost`. The application works through `file://`, but installation is unavailable in that mode.

After installation, Plotweave opens in a separate window, and the service worker caches files for faster startup. When publishing an update, increment `CACHE_VERSION` in `sw.js` so installed copies receive the updated files.

## GitHub: Save to Gist

The application works without a backend, so GitHub integration uses a **Personal Access Token** and a private **Gist**. GitHub OAuth device flow is not suitable here because GitHub's OAuth endpoints do not provide CORS headers for static applications.

1. Open **Settings → GitHub**.
2. Click “Create token” — GitHub opens with the `gist` scope selected.
3. Create the token and paste it into the connection field.
4. Click “Connect”.

After connecting:

- Each project is saved to a separate **private** Gist in a file named `<project-name>.plotweave.json`.
- Saving again updates the same Gist instead of creating a new one.
- The Gist link is saved in the project and displayed in settings.
- When automatic sync is enabled, changes are sent a few seconds after saving.
- You can keep the token only for the current session. In this case, it is not stored in `localStorage`.

The token is stored locally in the browser and sent only to `api.github.com`. Do not use this feature on shared computers. You can revoke access in [GitHub settings](https://github.com/settings/tokens).

## Data and Backups

Projects are stored in the browser's `localStorage`:

| Key | Purpose |
| --- | --- |
| `plotweave.library.v1` | Project library index |
| `plotweave.project.<id>` | Data for an individual project |
| `plotweave.current.v1` | Last opened project |
| `plotweave.settings.v1` | Interface language and settings |
| `plotweave.account.v1` | GitHub account data (without the token when session-only storage is selected) |

- **Settings → Data → Export entire library** — create a single JSON backup containing all projects.
- **File → Export JSON** — back up the current project.
- **File → Import JSON** — import a project from a file.
- **File → Export Markdown** — export a design document containing the graph, variables, world database, and documentation pages.
- **File → Clear local data** — clear the browser's local storage.

Local data is tied to the browser and browser profile. To move projects to another computer, use JSON export or GitHub Gist.

`file://` and `http://localhost` are different origins, so their storage is not shared automatically. If you started a project through `file://` and later opened the application on a local server, move the project using JSON export.

If a project from an older version remains in the browser (`ludica.project.v1`), it is automatically migrated to the new library on the first launch.

## Technologies

- **Vanilla HTML/CSS/JS** — no frameworks, build process, or external dependencies.
- **localStorage** — project library, settings, and current project.
- **Service Worker + Web App Manifest** — optional installation and application caching.
- **GitHub REST API** — synchronization with a private Gist using a Personal Access Token.
- **Custom expression parser** — conditions and actions without `eval`.

## Project Structure

```text
PlotweaveStudio/
├─ index.html            — application markup
├─ Start Plotweave.bat   — launch in the default browser
├─ README.md             — Russian documentation
├─ README.en.md          — English documentation
├─ LICENSE               — MIT license
├─ .editorconfig         — shared formatting rules
├─ .gitattributes        — line endings and binary files
├─ .gitignore
├─ manifest.webmanifest  — PWA manifest
├─ sw.js                 — service worker and application cache
├─ icons/                — application icons
├─ docs/
│  ├─ preview.png        — main screen screenshot
│  └─ editor.jpg         — editor screenshot
├─ tests/
│  └─ validate.mjs       — dependency-free JS, dictionary, and link validation
├─ .github/
│  └─ workflows/
│     └─ validate.yml    — CI validation on push and pull request
├─ css/
│  └─ styles.css         — styling, home screen, settings, and responsive layout
└─ js/
   ├─ app.js             — application shell, tabs, menus, dialogs, and export
   ├─ home.js            — home screen, library, project creation, settings, and account
   ├─ store.js           — project library, autosave, undo/redo
   ├─ account.js         — GitHub PAT and Gist synchronization
   ├─ i18n.js            — RU/EN dictionaries and interface localization
   ├─ graph.js           — graph, nodes, connections, inspector, validation, and layout
   ├─ database.js        — variables and world entries
   ├─ docs.js            — documentation pages and Markdown
   ├─ playtest.js        — story playthrough
   ├─ expr.js            — conditions and actions expression parser
   ├─ pwa.js             — PWA installation and service worker registration
   ├─ sample.js          — demo project and empty template
   └─ utils.js           — utilities, Markdown renderer, and notifications
```

## Demo Project

On first launch, the application opens “Shadows over Heathermoor” (called “Тени над Вересковьем” in the Russian interface): 16 nodes, 18 connections, 4 variables, 5 world entries, and 3 documentation pages. It demonstrates branching, conditions, actions, and multiple endings. You can restore the demo through **File → Load example** or the “Open example” button on the home screen.

## Development and Validation

The project has no build process or dependencies. Node.js 18+ is sufficient for validation:

```bash
node tests/validate.mjs
```

The script checks the syntax of all `js/*.js` files and `sw.js`, matching RU/EN dictionary keys, `data-i18n` keys in the markup, the presence of local files, unique `id` values, the manifest, and the list of files in the service worker. The same validation runs in GitHub Actions.

Before publishing changes, it is useful to open the application manually through both `file://` and a static server, then test project creation, language switching, playtest, and export.

## Contributing

The project is maintained by a single author under Nohci Software, with the assistance of AI tools. Suggestions, bug reports, and contributions are welcome.
Prior to submitting your changes, please run `node tests/validate.mjs` and confirm that the application opens via the `file://` protocol and from a standard static web server.

## AI Disclosure

This project was developed primarily with the assistance of AI tools. AI was used for source-code generation, feature implementation, and problem-solving throughout the development process.\n
The project was initiated and published by its author under Nohci Software as an experiment in AI-assisted software development.

## License

This project is distributed under the [MIT License](LICENSE).
