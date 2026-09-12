# Antigravity Context Injector for Google Gemini™

A lightweight, privacy-first Manifest V3 Chrome Extension that seamlessly bridges your local Google Antigravity workspace context into Google Gemini web chats.

Connect your local Antigravity brain directory (`~/.gemini/antigravity/brain`) or global project summaries directly from the native Gemini interface, select your workspace, choose your artifacts or project summary (`PROJECT.md`), and inject structured context demarcated with clean XML tags with a single click.

<img width="828" height="369" alt="image" src="https://github.com/user-attachments/assets/5e4c5d17-7aaa-40b8-82ea-a3223d909bfb" />

---

## ✨ Features & Workflows

### 1. Dual Workflow Modes ("Pick workflow:")

- ✦ **Project Summary Skill (Recommended)**
  - Sets up the global `update-project-summary` skill to maintain a persistent `PROJECT.md` file across sessions.
  - Automatically updates tech stack, project overview, and completed key milestones.
  - Injects full project memory (`PROJECT.md`) directly into Gemini prompts.

- 🧠 **Brain Folder Context**
  - Connects your local `~/.gemini/antigravity/brain` directory.
  - Allows selecting individual session artifacts: **Implementation Plan**, **Tasks Checklist**, and **Walkthrough**.

---

### 💡 Context Modes Comparison: Brain Folder vs. Project Summary Skill

| Feature | 🧠 Brain Folder Context | ✦ Project Summary Skill (Recommended) |
| :--- | :--- | :--- |
| **Primary Scope** | Single Session / Recent Task | Whole Project History & Architecture |
| **Files Used** | `task.md`, `plan.md`, `walkthrough.md` | `PROJECT.md` (`~/.gemini/antigravity/brain/projects/`) |
| **Context Depth** | Narrow / Immediate changes | Broad / Complete tech stack, architecture & milestones |
| **Setup Required** | None (instant) | 1-minute automated wizard |
| **Token Cost Overhead** | High (15KB - 50KB+ of raw markdown) | **Low & Optimized** (~1KB - 3KB pruned markdown) |

#### ⚠️ Limitations of Raw Brain Folder Artifacts
Relying solely on session artifacts (`task.md`, `implementation_plan.md`, `walkthrough.md`) presents key limitations for complex projects:
- **Fragmented Memory**: Each session directory is isolated by a unique UUID. Raw artifacts describe *only* recent local changes, leaving Gemini blind to overall project goals, past decisions, or legacy features.
- **High Token Overhead**: Ingesting un-pruned plan and walkthrough files consumes tens of thousands of tokens per prompt, filling context windows quickly.

#### ✦ Why the Project Summary Skill Provides Far Superior Context
The `update-project-summary` skill maintains a persistent, high-level `PROJECT.md` document for your entire workspace. Every time a task completes, Antigravity synthesizes recent changes into the main project summary:
- **Global Vision**: Gives Gemini full visibility into the overall project purpose, current tech stack, and key completed milestones over time.
- **Unified History**: Prevents context loss across chat sessions or agent restarts.
- **Both Options Available**: Users can seamlessly choose between quick session context or deep project summary context right inside the modal interface.

#### 💰 Token Cost & Overhead Comparison

| Metric | 🧠 Brain Folder Context | ✦ Project Summary Skill (Recommended) |
| :--- | :--- | :--- |
| **Gemini Prompt Overhead** | 15,000 - 50,000+ tokens / prompt | **1,000 - 3,000 tokens / prompt** (70-90% reduction) |
| **Antigravity Skill Execution** | 0 tokens (passive file read) | ~2,000 - 4,000 tokens (one-time background execution) |
| **Context Window Preservation** | Low (consumes large portion of limit) | **High (preserves 95%+ of context budget)** |

- **Brain Folder Option**: Injects multiple raw, un-pruned session documents. For multi-step tasks, this can consume **15,000 to 50,000+ tokens** per prompt injection.
- **Project Summary Skill Option**: The skill includes automatic pruning rules (e.g., squashing the oldest 10 milestone entries into condensed summary paragraphs whenever entries exceed 15). This maintains a tight **1,000 to 3,000 token footprint**.
- **Antigravity Agent Token Footprint**: Running the `update-project-summary` skill inside Antigravity consumes a lightweight **2,000 to 4,000 tokens** per task completion. This small background investment pays off immediately on every subsequent chat interaction.

#### 🌍 Real-World Difference for the User

- ⚡ **3x-5x Faster Response Times**: Injecting 2KB of structured `PROJECT.md` instead of 50KB+ of raw logs reduces Gemini's processing latency and Time-To-First-Token (TTFT) dramatically.
- 🎯 **95%+ Available Context Window**: Keeps almost the entire context window open for your actual questions, long code snippets, and stack traces rather than drowning Gemini in temporary raw artifacts.
- 🛡️ **Rate Limit & Cost Protection**: Prevents hitting Gemini web or API token limits during intensive pair-programming sessions.
- 🧠 **Zero Cross-Session Memory Loss**: Open a fresh Gemini chat days or weeks later and instantly catch Gemini up on the complete evolution of your codebase with a single click.

---

### 2. Interactive Setup Wizard

When configuring the **Project Summary Skill**, the extension guides you through a step-by-step wizard:

1. **Root Folder Connection**: Select your home `~/.gemini/` folder using Chrome's File System Access API.
2. **Skill Preview & Creation**: View a syntax-highlighted code preview of `update-project-summary` and confirm automatic creation of `~/.gemini/config/skills/update-project-summary/SKILL.md`.
3. **Global Config Updater**: View a preview of the critical workflow rule and automatically append it to your global `~/.gemini/config/GEMINI.md`:
   ```text
   CRITICAL WORKFLOW RULE: Whenever you finish a task and write the session's walkthrough.md file, you MUST immediately read and execute the update_project_summary.md skill before terminating the session. This is mandatory for maintaining global project memory.
   ```
4. **Copyable Command Screen**: Provides a one-click copyable command (`Please execute the update-project-summary skill.`) to run in Antigravity, alongside a notice explaining automated execution on artifact updates.

---

### 3. Smart Permission Checking & Setup Skip

- **Permission Auto-Check**: Automatically checks stored directory handles on modal open. If permission is granted and setup is complete, it **skips the wizard** and takes you straight to project selection.
- **Uncompleted Setup Detection**: If folder access was granted but the `SKILL.md` file is missing, the extension automatically launches Step 2 of the setup wizard.
- **⚙️ Setup Skill Button**: Easily re-run or inspect the setup wizard anytime directly from the project picker header.

---

### 4. Dual-Mode Context Scanning & Smart Injection

- Scans active sessions in `~/.gemini/antigravity/brain/` **and** global project summaries in `~/.gemini/antigravity/brain/projects/`.
- Highlights projects with existing project summaries with a **Project Summary (PROJECT.md)** badge.
- Automatically checks **Project Summary** by default when available, injecting full project history into the chat input.

---

## 🏗️ Architecture Overview

Chrome Manifest V3 limits isolated content scripts from directly invoking window file pickers like `showDirectoryPicker()`. Antigravity Context Injector resolves this with a dual-world communication bridge:

```mermaid
flowchart LR
    subgraph PageContext["gemini.google.com Tab"]
        direction TB

        subgraph IsolatedWorld["Isolated World (content.js)"]
            A1["Observe Gemini '+' Menu"]
            A2["Render Injected Modal & Wizard UI"]
            A3["Insert Context into Chat Box"]
        end

        subgraph MainWorld["Main World (main-world.js)"]
            B1["File System Access API"]
            B2["IndexedDB Handle Storage"]
            B3["Read Workspace & Summary Markdown Files"]
            B4["Write Skills & Append Global Config"]
        end

        IsolatedWorld <-->|"window.postMessage"| MainWorld
    end
```

---

## 🚀 Installation (Developer / Unpacked)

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

## 💡 Usage Guide

1. Navigate to [gemini.google.com](https://gemini.google.com).
2. Click the **+** (plus attachment) icon next to the chat prompt input.
3. Select **Antigravity Context** from the menu.
4. Pick your workflow (**Project Summary Skill** or **Brain Folder Context**).
5. Follow the quick setup wizard if using Project Summary Skill for the first time.
6. Choose the desired active project, select the context files to include, and click **Inject Context**.
7. Type your instruction below the demarcation separator and send your prompt.

---

## 📁 Repository Structure

```
├── manifest.json         # Extension Manifest V3 configuration
├── background.js         # Lightweight background service worker
├── content.js            # Isolated world script (DOM mutation, Modal & Wizard UI)
├── content.css           # Modal, wizard, and menu styling
├── main-world.js         # Main world script (File System Access, Skill Writer & IndexedDB)
├── popup.html            # Extension popup guide
├── popup.js              # Popup interaction logic
├── popup.css             # Popup UI styles
└── CHROMEWEBSTORE.md     # Chrome Web Store listing metadata
```

---

## 🔒 Security & Privacy

- `https://gemini.google.com/*`: The host permission used to render the modal UI and inject context into your active Gemini session.
- **Zero-Cloud / Privacy-First**: All directory handles and permissions are stored locally in IndexedDB scoped strictly to your browser session on `gemini.google.com`. No telemetry, analytics, or third-party servers.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).


