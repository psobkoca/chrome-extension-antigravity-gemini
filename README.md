# Antigravity Context Injector for Google Gemini™

A lightweight, privacy-first Manifest V3 Chrome Extension that seamlessly bridges your local workspace context into Google Gemini web chats.

Connect your local Antigravity brain directory (`~/.gemini/antigravity/brain`) directly from the native Gemini interface, select a project and choose your local artifacts (implementation plans, tasks, walkthroughs), and inject structured context demarcated with clean XML tags with a single click.


<img width="828" height="369" alt="image" src="https://github.com/user-attachments/assets/5e4c5d17-7aaa-40b8-82ea-a3223d909bfb" />

---

## Features

- **Seamless Native UI Integration**: Adds an **Antigravity Context** option directly inside Gemini's native attachment (`+`) menu with a custom diamond icon.
- **Main World File System Access**: Uses the modern File System Access API (`showDirectoryPicker`) running in the page's MAIN world to read local task, plan, and walkthrough files without server relays.
- **Zero-Cloud / Privacy-First**: All directory handles and permissions are stored locally in IndexedDB scoped strictly to your browser session on `gemini.google.com`. No telemetry, analytics, or third-party servers.
- **Structured XML Prompt Demarcation**: Wraps injected workspace documents in clean `<antigravity_context project="...">` blocks, appending automated query prompts with auto-focused cursor positioning.
- **Persistent Permission Checks**: Handles browser permission lifecycles, offering one-click re-authorization when session handles expire.

---

## Architecture Overview

Chrome Manifest V3 limits isolated content scripts from directly invoking window file pickers like `showDirectoryPicker()`. Antigravity Context Injector resolves this with a dual-world communication bridge:

```mermaid
flowchart LR
    subgraph PageContext["gemini.google.com Tab"]
        direction TB

        subgraph IsolatedWorld["Isolated World (content.js)"]
            A1["Observe Gemini '+' Menu"]
            A2["Render Injected Modal UI"]
            A3["Insert Context into Chat Box"]
        end

        subgraph MainWorld["Main World (main-world.js)"]
            B1["File System Access API"]
            B2["IndexedDB Handle Storage"]
            B3["Read Workspace Markdown Files"]
        end

        IsolatedWorld <-->|"window.postMessage"| MainWorld
    end
```

---

## Installation (Developer / Unpacked)

1. Clone this repository:
   ```bash
   git clone https://github.com/psobkoca/chrome-extension-antigravity-gemini.git
   cd chrome-extension-antigravity-gemini
   ```
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** via the toggle in the top-right corner.
4. Click **Load unpacked** and select the extension directory.
5. Open [Google Gemini](https://gemini.google.com).

---

## Usage Guide

1. Navigate to [gemini.google.com](https://gemini.google.com).
2. Click the **+** (plus attachment) icon next to the chat prompt input.
3. Select **Antigravity Context** from the menu.
4. Click **Connect Folder** and select your local Antigravity brain directory (typically `~/.gemini/antigravity/brain` or custom workspace).
5. Choose the desired active project, select the context files to include (`task.md`, `implementation_plan.md`, `walkthrough.md`), and click **Inject Context**.
6. Type your instruction below the demarcation separator and send your prompt.

---

## Repository Structure

```
├── manifest.json         # Extension Manifest V3 configuration
├── background.js         # Lightweight background service worker
├── content.js            # Isolated world script (DOM mutation, Modal UI)
├── content.css           # Modal and menu styling
├── main-world.js         # Main world script (File System Access & IndexedDB)
├── popup.html            # Extension popup guide
├── popup.js              # Popup interaction logic
├── popup.css             # Popup UI styles
└── icons/                # Extension action & store icons (16, 48, 128)
```

---

## Security & Permissions

- `https://gemini.google.com/*`: The only host permission required, used to render the modal UI and inject context into your active Gemini session.
- **Local File Security**: The extension accesses only the specific directories explicitly granted through Chrome's native security prompts. File handles remain strictly local.

---

## License

This project is licensed under the [MIT License](LICENSE).
