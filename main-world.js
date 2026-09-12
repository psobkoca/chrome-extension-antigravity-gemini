// IndexedDB Scoped to gemini.google.com
const DB_NAME = 'AntigravityBrainDB';
const DB_VERSION = 1;
const STORE_NAME = 'handles';
const KEY_BRAIN = 'antigravity_brain';
const KEY_GEMINI_ROOT = 'antigravity_gemini_root';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

async function saveNamedHandle(key, handle) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(handle, key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function getNamedHandle(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveDirectoryHandle(handle) {
  return saveNamedHandle(KEY_BRAIN, handle);
}

async function getDirectoryHandle() {
  let handle = await getNamedHandle(KEY_BRAIN);
  if (!handle) {
    // Fallback: try getting gemini root handle and navigating to antigravity/brain
    const rootHandle = await getNamedHandle(KEY_GEMINI_ROOT);
    if (rootHandle) {
      try {
        const agDir = await rootHandle.getDirectoryHandle('antigravity');
        handle = await agDir.getDirectoryHandle('brain');
      } catch (e) {
        // Ignore
      }
    }
  }
  return handle;
}

// Helpers for scanning directories
async function getFileMetadata(dirHandle, filename) {
  try {
    const fileHandle = await dirHandle.getFileHandle(filename);
    const file = await fileHandle.getFile();
    return { exists: true, lastModified: file.lastModified, file };
  } catch (e) {
    return { exists: false, lastModified: 0, file: null };
  }
}

async function extractTitle(file) {
  if (!file) return '';
  try {
    const text = await file.text();
    const match = text.match(/^\s*#\s+(.+)$/m);
    return match ? match[1].trim() : '';
  } catch (e) {
    return '';
  }
}

async function extractWorkspaceName(sessionDir, uuid) {
  try {
    const logDir = await sessionDir.getDirectoryHandle('.system_generated');
    const logsSubDir = await logDir.getDirectoryHandle('logs');
    const transcriptHandle = await logsSubDir.getFileHandle('transcript.jsonl');
    const transcriptFile = await transcriptHandle.getFile();
    const text = await transcriptFile.text();
    
    // Scan the entire raw text of the transcript file for any Users path
    const matches = text.match(/[\\/]Users?[\\/][a-zA-Z0-9_\-\.\/\\]+/gi);
    if (matches) {
      for (const path of matches) {
        const lower = path.toLowerCase();
        // Skip internal brain folder paths, agents configuration, or generic folder paths
        if (!lower.includes('.gemini') && 
            !lower.includes('/brain/') && 
            !lower.includes('\\brain\\') && 
            !lower.includes('.agents')) {
          
          // Clean trailing slashes, brackets, quotes, or escapes
          const cleanPath = path.replace(/[\\/\.\s"'}]+$/, '');
          const name = cleanPath.split(/[\\/]/).pop();
          if (name && name !== 'Code') {
            return name;
          }
        }
      }
    }
  } catch (e) {
    // Ignore
  }
  return uuid;
}

// Helper to post responses back to content.js
function postResponse(action, data) {
  window.postMessage({
    source: 'antigravity-main',
    action,
    ...data
  }, '*');
}

// Check permission status for existing handles
async function checkPermissionState() {
  try {
    const brainHandle = await getDirectoryHandle();
    const rootHandle = await getNamedHandle(KEY_GEMINI_ROOT);

    const handleToCheck = brainHandle || rootHandle;
    if (!handleToCheck) {
      postResponse('ANTIGRAVITY_CHECK_PERMISSION_RESPONSE', { status: 'not_configured' });
      return;
    }

    const permission = await handleToCheck.queryPermission({ mode: 'read' });
    if (permission === 'granted') {
      let skillExists = false;
      if (rootHandle) {
        try {
          const configDir = await rootHandle.getDirectoryHandle('config');
          const skillsDir = await configDir.getDirectoryHandle('skills');
          const skillSubDir = await skillsDir.getDirectoryHandle('update-project-summary');
          const skillFileHandle = await skillSubDir.getFileHandle('SKILL.md');
          if (skillFileHandle) skillExists = true;
        } catch (e) {
          skillExists = false;
        }
      }
      postResponse('ANTIGRAVITY_CHECK_PERMISSION_RESPONSE', { status: 'granted', skillExists });
    } else {
      postResponse('ANTIGRAVITY_CHECK_PERMISSION_RESPONSE', { status: 'permission_required' });
    }
  } catch (e) {
    postResponse('ANTIGRAVITY_CHECK_PERMISSION_RESPONSE', { status: 'not_configured' });
  }
}

// Main listProjects scanner (Scans session artifacts AND project summaries)
async function scanProjects() {
  let brainHandle = await getDirectoryHandle();
  let rootHandle = await getNamedHandle(KEY_GEMINI_ROOT);

  if (!brainHandle && !rootHandle) {
    postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'not_configured' });
    return;
  }

  const primaryHandle = brainHandle || rootHandle;

  // Check permission
  try {
    const permission = await primaryHandle.queryPermission({ mode: 'read' });
    if (permission !== 'granted') {
      postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'permission_required' });
      return;
    }
  } catch (e) {
    postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'permission_required' });
    return;
  }

  const projectsMap = new Map();
  const summaryFilesMap = new Map();

  // 1. Check for projects directory (containing project summary files)
  try {
    let projectsDirHandle = null;
    if (brainHandle) {
      try {
        projectsDirHandle = await brainHandle.getDirectoryHandle('projects');
      } catch (e) {
        // Ignore if missing
      }
    }
    if (!projectsDirHandle && rootHandle) {
      try {
        const agDir = await rootHandle.getDirectoryHandle('antigravity');
        const bDir = await agDir.getDirectoryHandle('brain');
        projectsDirHandle = await bDir.getDirectoryHandle('projects');
      } catch (e) {
        // Ignore if missing
      }
    }

    if (projectsDirHandle) {
      for await (const [filename, fileHandle] of projectsDirHandle.entries()) {
        if (fileHandle.kind === 'file' && filename.endsWith('.md')) {
          try {
            const file = await fileHandle.getFile();
            const projName = filename.replace(/\.md$/, '');
            summaryFilesMap.set(projName.toLowerCase(), {
              filename,
              fileHandle,
              lastModified: file.lastModified,
              file
            });
          } catch (e) {
            // Ignore
          }
        }
      }
    }
  } catch (e) {
    // Ignore summary scanning errors
  }

  // 2. Scan session directories
  if (brainHandle) {
    try {
      for await (const [uuid, sessionDir] of brainHandle.entries()) {
        if (sessionDir.kind !== 'directory' || uuid === 'projects') continue;

        try {
          const planMeta = await getFileMetadata(sessionDir, 'implementation_plan.md');
          const taskMeta = await getFileMetadata(sessionDir, 'task.md');
          const walkthroughMeta = await getFileMetadata(sessionDir, 'walkthrough.md');

          const hasPlan = planMeta.exists;
          const hasTasks = taskMeta.exists;
          const hasWalkthrough = walkthroughMeta.exists;

          if (!hasPlan && !hasTasks && !hasWalkthrough) continue;

          let sessionTitle = '';
          if (hasPlan) sessionTitle = await extractTitle(planMeta.file);
          if (!sessionTitle && hasWalkthrough) sessionTitle = await extractTitle(walkthroughMeta.file);
          if (!sessionTitle && hasTasks) sessionTitle = await extractTitle(taskMeta.file);

          const workspaceName = await extractWorkspaceName(sessionDir, uuid);
          const lastModified = Math.max(planMeta.lastModified, taskMeta.lastModified, walkthroughMeta.lastModified);

          // Check matching project summary
          const summaryInfo = summaryFilesMap.get(workspaceName.toLowerCase()) || summaryFilesMap.get(uuid.toLowerCase());
          const hasProjectSummary = !!summaryInfo;
          const projectSummaryFile = summaryInfo ? summaryInfo.filename : null;

          projectsMap.set(uuid, {
            uuid,
            sessionTitle,
            workspaceName,
            lastModified,
            hasPlan,
            hasTasks,
            hasWalkthrough,
            hasProjectSummary,
            projectSummaryFile
          });
        } catch (e) {
          // Skip malformed entries
        }
      }
    } catch (e) {
      // Ignore session scanner errors if brain folder wasn't directly accessible
    }
  }

  // 3. Add standalone project summary files that weren't linked to a session
  for (const [key, info] of summaryFilesMap.entries()) {
    let alreadyLinked = false;
    for (const proj of projectsMap.values()) {
      if (proj.workspaceName.toLowerCase() === key || proj.projectSummaryFile === info.filename) {
        alreadyLinked = true;
        break;
      }
    }
    if (!alreadyLinked) {
      projectsMap.set('summary_' + info.filename, {
        uuid: 'summary_' + info.filename,
        sessionTitle: 'Project Summary',
        workspaceName: info.filename.replace(/\.md$/, ''),
        lastModified: info.lastModified,
        hasPlan: false,
        hasTasks: false,
        hasWalkthrough: false,
        hasProjectSummary: true,
        projectSummaryFile: info.filename
      });
    }
  }

  const projects = Array.from(projectsMap.values());
  projects.sort((a, b) => b.lastModified - a.lastModified);
  postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'success', projects });
}

// Helper to read file and enforce a 200 KB size limit
async function readFileWithLimit(file, filename) {
  if (!file) return '';
  const LIMIT = 200 * 1024; // 200 KB
  let text = await file.text();
  if (file.size > LIMIT) {
    text = text.substring(0, LIMIT) + `\n\n[Warning: "${filename}" was truncated because it exceeds the 200 KB size limit]`;
  }
  return text;
}

// Main project context reader
async function readProjectContext(uuid, planChecked, tasksChecked, walkthroughChecked, projectSummaryChecked, projectSummaryFile) {
  let brainHandle = await getDirectoryHandle();
  let rootHandle = await getNamedHandle(KEY_GEMINI_ROOT);

  if (!brainHandle && !rootHandle) {
    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', { status: 'not_configured' });
    return;
  }

  try {
    let projectName = uuid;
    const parts = [];

    // 1. Fetch Project Summary if checked/available
    if (projectSummaryChecked && projectSummaryFile) {
      let summaryFileHandle = null;
      let projectsDir = null;

      if (brainHandle) {
        try {
          projectsDir = await brainHandle.getDirectoryHandle('projects');
        } catch (e) {}
      }
      if (!projectsDir && rootHandle) {
        try {
          const agDir = await rootHandle.getDirectoryHandle('antigravity');
          const bDir = await agDir.getDirectoryHandle('brain');
          projectsDir = await bDir.getDirectoryHandle('projects');
        } catch (e) {}
      }

      if (projectsDir) {
        try {
          summaryFileHandle = await projectsDir.getFileHandle(projectSummaryFile);
        } catch (e) {}
      }

      if (summaryFileHandle) {
        const file = await summaryFileHandle.getFile();
        const text = await readFileWithLimit(file, projectSummaryFile);
        projectName = projectSummaryFile.replace(/\.md$/, '');
        parts.push(`## Global Project Summary (PROJECT.md)\n\n${text}`);
      }
    }

    // 2. Fetch session artifacts if not standalone summary
    if (!uuid.startsWith('summary_') && brainHandle) {
      try {
        const sessionDir = await brainHandle.getDirectoryHandle(uuid);

        const planMeta = await getFileMetadata(sessionDir, 'implementation_plan.md');
        if (planMeta.exists && !projectName) {
          projectName = await extractTitle(planMeta.file) || projectName;
        }

        if (planChecked && planMeta.exists) {
          const text = await readFileWithLimit(planMeta.file, 'implementation_plan.md');
          parts.push(`## Implementation Plan\n\n${text}`);
        }

        if (tasksChecked) {
          const taskMeta = await getFileMetadata(sessionDir, 'task.md');
          if (taskMeta.exists) {
            const text = await readFileWithLimit(taskMeta.file, 'task.md');
            parts.push(`## Tasks (Checklist)\n\n${text}`);
          }
        }

        if (walkthroughChecked) {
          const wtMeta = await getFileMetadata(sessionDir, 'walkthrough.md');
          if (wtMeta.exists) {
            const text = await readFileWithLimit(wtMeta.file, 'walkthrough.md');
            parts.push(`## Walkthrough (Changes & Verification)\n\n${text}`);
          }
        }
      } catch (e) {
        // Session dir read failed, but summary might already be added
      }
    }

    if (parts.length === 0) {
      postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', { status: 'error', message: 'No context sections were selected or found.' });
      return;
    }

    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', {
      status: 'success',
      projectName,
      contextText: parts.join('\n\n')
    });
  } catch (e) {
    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', { status: 'error', message: 'Failed to read project files: ' + e.message });
  }
}

// Create update-project-summary skill file in ~/.gemini/config/skills/update-project-summary/SKILL.md
async function createSkillFile() {
  try {
    const rootHandle = await getNamedHandle(KEY_GEMINI_ROOT);
    if (!rootHandle) {
      postResponse('ANTIGRAVITY_CREATE_SKILL_RESPONSE', { status: 'error', message: 'No ~/.gemini/ root folder handle found in DB.' });
      return;
    }

    const permission = await rootHandle.requestPermission({ mode: 'readwrite' });
    if (permission !== 'granted') {
      postResponse('ANTIGRAVITY_CREATE_SKILL_RESPONSE', { status: 'error', message: 'Read/write permission denied for ~/.gemini/ folder.' });
      return;
    }

    const configDir = await rootHandle.getDirectoryHandle('config', { create: true });
    const skillsDir = await configDir.getDirectoryHandle('skills', { create: true });
    const skillSubDir = await skillsDir.getDirectoryHandle('update-project-summary', { create: true });
    const skillFileHandle = await skillSubDir.getFileHandle('SKILL.md', { create: true });

    const skillContent = `---
name: update-project-summary
description: Appends a summary of recent work to the global PROJECT.md file. Activate this when finishing a multi-step task or when logging session progress.
---

### Goal
To safely append recent milestones and update the tech stack in the persistent PROJECT.md file while optimizing token usage.

### Instructions
1. **Locate/Initialize:** Identify the current project name. Check if \`~/.gemini/antigravity/brain/projects/<project_name>.md\` exists. 
   - If missing: Create it with the headers \`# Project Overview\`, \`## Tech Stack & Architecture\`, and \`## Key Milestones Completed\`.
   - If found: Read its current contents.
2. **Analyze Scope & Tech:** Did the recent task fundamentally change the core purpose or introduce new frameworks? 
   - If YES: Revise \`# Project Overview\` or \`## Tech Stack\` to reflect this.
   - If NO: Leave the top half unmodified.
3. **Prune (Squash & Merge):** Count the task entries under \`## Key Milestones Completed\`. 
   - If >15 entries: Condense the oldest 10 into a single short paragraph labeled \`* **Earlier Phases:** [summary]\`. 
4. **Append Milestone:** Write a 2-sentence summary of the completed task. Append it to the bottom of the \`## Key Milestones Completed\` section.
5. **Save:** Save the file securely.

### Constraints
- Do NOT rewrite the entire file; strictly append if only milestones changed.
- Do NOT update the Tech Stack unless new tools were explicitly added.
`;

    const writable = await skillFileHandle.createWritable();
    await writable.write(skillContent);
    await writable.close();

    postResponse('ANTIGRAVITY_CREATE_SKILL_RESPONSE', { status: 'success' });
  } catch (err) {
    postResponse('ANTIGRAVITY_CREATE_SKILL_RESPONSE', { status: 'error', message: err.message || 'Failed to write skill file.' });
  }
}

// Append critical workflow rule to ~/.gemini/config/GEMINI.md
async function appendGlobalConfig() {
  try {
    const rootHandle = await getNamedHandle(KEY_GEMINI_ROOT);
    if (!rootHandle) {
      postResponse('ANTIGRAVITY_APPEND_GLOBAL_CONFIG_RESPONSE', { status: 'error', message: 'No ~/.gemini/ root folder handle found in DB.' });
      return;
    }

    const permission = await rootHandle.requestPermission({ mode: 'readwrite' });
    if (permission !== 'granted') {
      postResponse('ANTIGRAVITY_APPEND_GLOBAL_CONFIG_RESPONSE', { status: 'error', message: 'Read/write permission denied for ~/.gemini/ folder.' });
      return;
    }

    const configDir = await rootHandle.getDirectoryHandle('config', { create: true });
    const geminiMdHandle = await configDir.getFileHandle('GEMINI.md', { create: true });

    const file = await geminiMdHandle.getFile();
    let currentContent = await file.text();

    const ruleText = `CRITICAL WORKFLOW RULE: Whenever you finish a task and write the session's walkthrough.md file, you MUST immediately read and execute the update_project_summary.md skill before terminating the session. This is mandatory for maintaining global project memory.`;

    if (!currentContent.includes('update_project_summary.md') && !currentContent.includes('update-project-summary')) {
      if (currentContent && !currentContent.endsWith('\n')) {
        currentContent += '\n\n';
      } else if (currentContent && !currentContent.endsWith('\n\n')) {
        currentContent += '\n';
      }
      currentContent += ruleText + '\n';

      const writable = await geminiMdHandle.createWritable();
      await writable.write(currentContent);
      await writable.close();
    }

    postResponse('ANTIGRAVITY_APPEND_GLOBAL_CONFIG_RESPONSE', { status: 'success' });
  } catch (err) {
    postResponse('ANTIGRAVITY_APPEND_GLOBAL_CONFIG_RESPONSE', { status: 'error', message: err.message || 'Failed to update global config.' });
  }
}

// Listen to message calls from content.js (the isolated world)
window.addEventListener('message', async (event) => {
  if (event.source !== window || !event.data || event.data.source !== 'antigravity-content') return;

  const { action } = event.data;

  // 0. Check permission state
  if (action === 'ANTIGRAVITY_CHECK_PERMISSION') {
    await checkPermissionState();
  }

  // 1. Scan Projects
  else if (action === 'ANTIGRAVITY_LIST_PROJECTS') {
    await scanProjects();
  }

  // 2. Fetch Project Context
  else if (action === 'ANTIGRAVITY_GET_CONTEXT') {
    const { uuid, plan, tasks, walkthrough, projectSummary, projectSummaryFile } = event.data;
    await readProjectContext(uuid, plan, tasks, walkthrough, projectSummary, projectSummaryFile);
  }

  // 3. Connect Brain Folder
  else if (action === 'ANTIGRAVITY_CONNECT_FOLDER') {
    try {
      const pickedHandle = await window.showDirectoryPicker({
        startIn: 'desktop',
        mode: 'read'
      });
      await saveDirectoryHandle(pickedHandle);
      
      const permission = await pickedHandle.requestPermission({ mode: 'read' });
      if (permission === 'granted') {
        postResponse('ANTIGRAVITY_CONNECT_FOLDER_RESPONSE', { status: 'success' });
      } else {
        postResponse('ANTIGRAVITY_CONNECT_FOLDER_RESPONSE', { status: 'error', message: 'Permission denied.' });
      }
    } catch (err) {
      postResponse('ANTIGRAVITY_CONNECT_FOLDER_RESPONSE', { status: 'error', message: err.message || 'Pick cancelled.' });
    }
  }

  // 4. Connect Root ~/.gemini/ Folder
  else if (action === 'ANTIGRAVITY_CONNECT_GEMINI_ROOT') {
    try {
      const pickedHandle = await window.showDirectoryPicker({
        startIn: 'desktop',
        mode: 'readwrite'
      });
      await saveNamedHandle(KEY_GEMINI_ROOT, pickedHandle);

      // Attempt to automatically derive brain handle
      try {
        const agDir = await pickedHandle.getDirectoryHandle('antigravity');
        const brainDir = await agDir.getDirectoryHandle('brain');
        await saveDirectoryHandle(brainDir);
      } catch (e) {
        // Ignore if subfolder structure isn't present yet
      }
      
      const permission = await pickedHandle.requestPermission({ mode: 'readwrite' });
      if (permission === 'granted') {
        postResponse('ANTIGRAVITY_CONNECT_GEMINI_ROOT_RESPONSE', { status: 'success' });
      } else {
        postResponse('ANTIGRAVITY_CONNECT_GEMINI_ROOT_RESPONSE', { status: 'error', message: 'Permission denied.' });
      }
    } catch (err) {
      postResponse('ANTIGRAVITY_CONNECT_GEMINI_ROOT_RESPONSE', { status: 'error', message: err.message || 'Pick cancelled.' });
    }
  }

  // 5. Create Skill File
  else if (action === 'ANTIGRAVITY_CREATE_SKILL') {
    await createSkillFile();
  }

  // 6. Append Global Configuration
  else if (action === 'ANTIGRAVITY_APPEND_GLOBAL_CONFIG') {
    await appendGlobalConfig();
  }

  // 7. Grant Permission
  else if (action === 'ANTIGRAVITY_GRANT_PERMISSION') {
    try {
      const handle = await getDirectoryHandle() || await getNamedHandle(KEY_GEMINI_ROOT);
      if (!handle) {
        postResponse('ANTIGRAVITY_GRANT_PERMISSION_RESPONSE', { status: 'error', message: 'No folder handle found in DB.' });
        return;
      }
      
      const permission = await handle.requestPermission({ mode: 'read' });
      if (permission === 'granted') {
        postResponse('ANTIGRAVITY_GRANT_PERMISSION_RESPONSE', { status: 'success' });
      } else {
        postResponse('ANTIGRAVITY_GRANT_PERMISSION_RESPONSE', { status: 'error', message: 'Permission denied.' });
      }
    } catch (err) {
      postResponse('ANTIGRAVITY_GRANT_PERMISSION_RESPONSE', { status: 'error', message: err.message });
    }
  }
});

