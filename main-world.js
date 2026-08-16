// IndexedDB Scoped to gemini.google.com
const DB_NAME = 'AntigravityBrainDB';
const DB_VERSION = 1;
const STORE_NAME = 'handles';
const KEY_NAME = 'antigravity_brain';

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

async function saveDirectoryHandle(handle) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(handle, KEY_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function getDirectoryHandle() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(KEY_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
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

// Main listProjects scanner
async function scanProjects() {
  let brainHandle;
  try {
    brainHandle = await getDirectoryHandle();
  } catch (e) {
    postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'error', message: 'Failed to access IndexedDB database.' });
    return;
  }

  if (!brainHandle) {
    postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'not_configured' });
    return;
  }

  // Check permission
  try {
    const permission = await brainHandle.queryPermission({ mode: 'read' });
    if (permission !== 'granted') {
      postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'permission_required' });
      return;
    }
  } catch (e) {
    postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'permission_required' });
    return;
  }

  const projects = [];

  try {
    for await (const [uuid, sessionDir] of brainHandle.entries()) {
      if (sessionDir.kind !== 'directory') continue;

      try {
        const planMeta = await getFileMetadata(sessionDir, 'implementation_plan.md');
        const taskMeta = await getFileMetadata(sessionDir, 'task.md');
        const walkthroughMeta = await getFileMetadata(sessionDir, 'walkthrough.md');

        const hasPlan = planMeta.exists;
        const hasTasks = taskMeta.exists;
        const hasWalkthrough = walkthroughMeta.exists;

        // Skip folders that don't have any of the target artifacts
        if (!hasPlan && !hasTasks && !hasWalkthrough) continue;

        // Extract a human-readable title
        let sessionTitle = '';
        if (hasPlan) sessionTitle = await extractTitle(planMeta.file);
        if (!sessionTitle && hasWalkthrough) sessionTitle = await extractTitle(walkthroughMeta.file);
        if (!sessionTitle && hasTasks) sessionTitle = await extractTitle(taskMeta.file);

        // Extract the workspace directory folder name
        const workspaceName = await extractWorkspaceName(sessionDir, uuid);

        const lastModified = Math.max(planMeta.lastModified, taskMeta.lastModified, walkthroughMeta.lastModified);

        projects.push({
          uuid,
          sessionTitle,
          workspaceName,
          lastModified,
          hasPlan,
          hasTasks,
          hasWalkthrough
        });
      } catch (e) {
        // Skip malformed entries
      }
    }
  } catch (e) {
    postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'error', message: 'Failed to read brain folder entries.' });
    return;
  }

  projects.sort((a, b) => b.lastModified - a.lastModified);
  postResponse('ANTIGRAVITY_LIST_PROJECTS_RESPONSE', { status: 'success', projects });
}

// Helper to read file and enforce a 200 KB size limit (prevents freezing browser and blowing token limits)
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
async function readProjectContext(uuid, planChecked, tasksChecked, walkthroughChecked) {
  let brainHandle;
  try {
    brainHandle = await getDirectoryHandle();
  } catch (e) {
    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', { status: 'error', message: 'Failed to access database.' });
    return;
  }

  if (!brainHandle) {
    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', { status: 'not_configured' });
    return;
  }

  try {
    const sessionDir = await brainHandle.getDirectoryHandle(uuid);
    let projectName = uuid;
    const parts = [];

    const planMeta = await getFileMetadata(sessionDir, 'implementation_plan.md');
    if (planMeta.exists) {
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

    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', {
      status: 'success',
      projectName,
      contextText: parts.join('\n\n')
    });
  } catch (e) {
    postResponse('ANTIGRAVITY_GET_CONTEXT_RESPONSE', { status: 'error', message: 'Failed to read project files: ' + e.message });
  }
}

// Listen to message calls from content.js (the isolated world)
window.addEventListener('message', async (event) => {
  if (event.source !== window || !event.data || event.data.source !== 'antigravity-content') return;

  const { action } = event.data;

  // 1. Scan Projects
  if (action === 'ANTIGRAVITY_LIST_PROJECTS') {
    await scanProjects();
  }

  // 2. Fetch Project Context
  else if (action === 'ANTIGRAVITY_GET_CONTEXT') {
    const { uuid, plan, tasks, walkthrough } = event.data;
    await readProjectContext(uuid, plan, tasks, walkthrough);
  }

  // 3. Connect Folder (Picker requires user gesture which is active here)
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

  // 4. Grant Permission
  else if (action === 'ANTIGRAVITY_GRANT_PERMISSION') {
    try {
      const handle = await getDirectoryHandle();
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
