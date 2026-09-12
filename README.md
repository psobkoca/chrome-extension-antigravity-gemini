# Antigravity Context Injector for Gemini

✦ **Antigravity Context Injector** is a Manifest V3 Chrome Extension that natively connects your local **Google Antigravity** coding workspace memory directly into [gemini.google.com](https://gemini.google.com).

With one click from Gemini's prompt attachment menu, you can inject full project memory, task checklists, implementation plans, and walkthrough changes into Gemini prompts.

---

## ✨ Features & Workflows

### 1. Dual Workflow Modes ("Pick workflow:")

- ✦ **Project Summary Skill (Recommended)**
  - Sets up the global `update-project-summary` skill to maintain a persistent `PROJECT.md` file across sessions.
  - Automatically updates tech stack, project overview, and completed key milestones.
  - Injects full project context (`PROJECT.md`) directly into Gemini prompts.

- 🧠 **Brain Folder Context**
  - Connects your local `~/.gemini/antigravity/brain` directory.
  - Allows selecting individual session artifacts: **Implementation Plan**, **Tasks Checklist**, and **Walkthrough**.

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

## 🚀 Installation & Setup

1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the extension directory (`chrome-extension-antigravity-gemini`).
5. Open or refresh [gemini.google.com](https://gemini.google.com).
6. Click the **+** (plus) icon next to the prompt input box and choose **Antigravity Context**.

---

## 🔒 Privacy & Security

- **100% Local**: File handles are stored securely in Chrome's IndexedDB sandbox. No files, code, or paths are ever transmitted to external servers.
- **Explicit Access**: Folder access permissions are controlled entirely by Chrome's native security prompts.

