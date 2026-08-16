# Chrome Web Store Listing — Antigravity Context Injector

> Last Updated: 2026-08-15

## Store Listing

**Extension Name**
Antigravity Context Injector

**Short Description**
Inject Antigravity coding session context (plans, tasks, and walkthroughs) directly into your Gemini prompts.

**Detailed Description**
Connect your local Google Antigravity session artifacts directly to your chat interface on gemini.google.com. 

The Antigravity Context Injector pairs the File System Access API with a lightweight UI injected on the Gemini chat page. In one click, you can feed your latest coding project context directly into the Gemini prompt box, ensuring Gemini has full visibility into your active task list, implementation plan, and walkthrough changes.

Key Features:
- Connect to your local brain folder (~/.gemini/antigravity/brain) with persistent, user-controlled permissions.
- Automatically scan and display active projects sorted by most recent modification.
- Multi-artifact selection: choose to feed implementation plans, tasks checklists, or changes walkthroughs, or any combination.
- Seamlessly inject formatted markdown prompts into the chat box with native DOM state integration.

How to Use:
1. Click the extension icon and select "Connect Folder" to link your local Antigravity brain directory.
2. Navigate to gemini.google.com (or refresh it).
3. Select your active project and context toggles from the Antigravity toolbar above the prompt box.
4. Click "Inject Context" and prompt Gemini!

Privacy & Security:
All processing runs locally in your browser. The extension never transmits your files, paths, or code to any server. File access handles are stored securely in the extension's local IndexedDB sandbox.

**Category**
Developer Tools

**Single Purpose**
Injects local Antigravity coding context (plan, tasks, walkthrough) directly into the Gemini chat editor.

**Primary Language**
English

---

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ⬜ Not created | |
| Screenshot 1 | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile | 440×280 | ⬜ Not created | |

### Screenshot Notes
- **Screenshot 1**: Injected toolbar displaying dropdown and checkboxes rendered above the Gemini message box on gemini.google.com.
- **Screenshot 2**: Extension popup displaying "Connected to Antigravity brain" state.

---

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Used to persist extension settings and state variables. |

---

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

---

## Privacy Policy

**Privacy Policy URL**
Not applicable (No data collected, stored, or transmitted off-device).

---

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free

---

## Developer Info

**Publisher Name**
Google Deepmind Advanced Agentic Coding Team

**Contact Email**
antigravity-devs@google.com

**Homepage URL**
https://github.com/google/antigravity

---

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0 | 2026-08-15 | Initial release with IndexedDB storage, folder scanner, and Gemini inject toolbar. | Draft |

---

## Review Notes

### Known Issues / Limitations
- File System Access API directory handle permissions are controlled by Chrome security limits and may occasionally require re-granting via the popup if the browser profile or permissions are reset.
