let projectsList = [];
let activeProject = null;

// Send action to main world
function sendToMainWorld(action, data = {}) {
  window.postMessage({
    source: 'antigravity-content',
    action,
    ...data
  }, '*');
}

// Search for the attachment menu container and inject "Antigravity Context"
function scanAndInjectMenu() {
  const elements = Array.from(document.querySelectorAll('span, div, button, li, a'));
  const uploadTextEl = elements.find(el => {
    const text = el.textContent ? el.textContent.trim() : '';
    return text === 'Upload files' || text === 'Add from Drive';
  });
  
  if (!uploadTextEl) return;
  
  const menuContainer = uploadTextEl.closest('ul') || 
                        uploadTextEl.closest('[role="menu"]') || 
                        uploadTextEl.closest('div[class*="menu"]') || 
                        uploadTextEl.closest('div[class*="popup"]') || 
                        uploadTextEl.closest('div[class*="dropdown"]') || 
                        uploadTextEl.parentElement?.parentElement;
                        
  if (!menuContainer) return;
  
  if (menuContainer.querySelector('#antigravity-menu-item')) return;
  
  const itemToClone = uploadTextEl.closest('[role="menuitem"]') || 
                      uploadTextEl.closest('li') || 
                      uploadTextEl.closest('button') || 
                      uploadTextEl.closest('a') || 
                      uploadTextEl.parentElement;
                      
  if (!itemToClone) return;
  
  const newItem = itemToClone.cloneNode(true);
  newItem.id = 'antigravity-menu-item';
  newItem.style.cursor = 'pointer';
  
  // Replace item text
  const textNodes = [];
  const walk = document.createTreeWalker(newItem, NodeFilter.SHOW_TEXT, null, false);
  let node;
  while (node = walk.nextNode()) {
    if (node.textContent.trim()) {
      textNodes.push(node);
    }
  }
  
  let textReplaced = false;
  for (const tn of textNodes) {
    const txt = tn.textContent.trim();
    if (txt === 'Upload files' || txt === 'Add from Drive') {
      tn.textContent = 'Antigravity Context';
      textReplaced = true;
    }
  }
  
  if (!textReplaced) {
    const textEl = newItem.querySelector('span, div') || newItem;
    textEl.innerText = 'Antigravity Context';
  }
  
  // Replace icon with custom purple diamond SVG
  const iconContainer = newItem.querySelector('g-icon') || 
                        newItem.querySelector('mat-icon') || 
                        newItem.querySelector('span[class*="icon"]') || 
                        newItem.querySelector('i') ||
                        newItem.querySelector('.icon') ||
                        (newItem.firstElementChild !== newItem.querySelector('span, div') ? newItem.firstElementChild : null);
                        
  if (iconContainer) {
    const newIcon = document.createElement('span');
    newIcon.className = iconContainer.className;
    newIcon.classList.remove('google-symbols', 'material-symbols-outlined', 'material-icons');
    
    newIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color: #c084fc; fill: #c084fc; flex-shrink: 0; display: inline-block; vertical-align: middle;">
      <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z" fill="currentColor"/>
    </svg>`;
    
    newIcon.style.display = 'inline-flex';
    newIcon.style.alignItems = 'center';
    newIcon.style.justifyContent = 'center';
    newIcon.style.fontFamily = 'inherit';
    newIcon.style.backgroundImage = 'none';
    
    iconContainer.parentNode.replaceChild(newIcon, iconContainer);
  } else {
    const svgEl = newItem.querySelector('svg');
    if (svgEl) {
      const newIcon = document.createElement('span');
      newIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color: #c084fc; fill: #c084fc; flex-shrink: 0; display: inline-block; vertical-align: middle;">
        <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z" fill="currentColor"/>
      </svg>`;
      svgEl.parentNode.replaceChild(newIcon, svgEl);
    }
  }
  
  newItem.addEventListener('click', (e) => {
    e.preventDefault();
    try {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      document.body.click();
    } catch (err) {}
    
    openModal();
  });
  
  itemToClone.parentNode.insertBefore(newItem, itemToClone.nextSibling);
}

// Create modal dialog element if it does not exist
function createModal() {
  if (document.getElementById('antigravity-modal-overlay')) return;
  
  const overlay = document.createElement('div');
  overlay.id = 'antigravity-modal-overlay';
  overlay.className = 'antigravity-modal-overlay';
  
  overlay.innerHTML = `
    <div class="antigravity-modal-container">
      <div class="antigravity-modal-header">
        <div class="antigravity-modal-title">
          <span class="antigravity-modal-logo-icon">✦</span>
          <span id="antigravity-header-title">Antigravity Context</span>
        </div>
        <button id="antigravity-modal-close" class="antigravity-modal-close-btn">&times;</button>
      </div>
      
      <div class="antigravity-modal-body">
        <div id="antigravity-modal-status" class="antigravity-modal-status-container"></div>

        <!-- Mode Selection View -->
        <div id="antigravity-view-mode-select" style="display:none;">
          <div class="antigravity-wizard-title" style="margin-bottom: 12px;">Pick workflow:</div>
          <div class="antigravity-mode-cards">
            <div id="antigravity-mode-option-brain" class="antigravity-mode-card">
              <span class="antigravity-mode-card-badge gray">No setup - less context</span>
              <div class="antigravity-mode-card-icon">🧠</div>
              <div class="antigravity-mode-card-content">
                <div class="antigravity-mode-card-title">Brain Folder Context</div>
                <div class="antigravity-mode-card-desc">Select your <code>~/.gemini/antigravity/brain</code> folder to inject session plans, tasks, and walkthroughs.</div>
              </div>
            </div>

            <div id="antigravity-mode-option-summary" class="antigravity-mode-card recommended">
              <span class="antigravity-mode-card-badge">Recommended</span>
              <div class="antigravity-mode-card-icon">✦</div>
              <div class="antigravity-mode-card-content">
                <div class="antigravity-mode-card-title">Project Summary Skill</div>
                <div class="antigravity-mode-card-desc">Set up global <code>update-project-summary</code> skill to maintain and inject full project memory (PROJECT.md).</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Wizard Step 1: Connect ~/.gemini/ Root Folder -->
        <div id="antigravity-view-wizard-1" class="antigravity-wizard-step" style="display:none;">
          <div class="antigravity-wizard-title">Step 1: Connect Root ~/.gemini/ Directory</div>
          <div class="antigravity-wizard-subtitle">Select your home <code>~/.gemini/</code> directory so the extension can configure global skills and rules.</div>
          <div style="font-size: 11px; color: #9ca3af; line-height: 1.45; background: rgba(255,255,255,0.03); padding: 10px; border-radius: 8px;">
            <em>Tip: In macOS folder picker, press <strong>Cmd + Shift + .</strong> (Command + Shift + Period) to toggle hidden folders and select <code>.gemini</code>.</em>
          </div>
          <button id="antigravity-btn-connect-root" class="antigravity-modal-btn primary" style="width: 100%; margin-top: 6px;">Select ~/.gemini/ Folder</button>
        </div>

        <!-- Wizard Step 2: Preview & Create Skill File -->
        <div id="antigravity-view-wizard-2" class="antigravity-wizard-step" style="display:none;">
          <div class="antigravity-wizard-title">Step 2: Create Project Summary Skill</div>
          <div class="antigravity-wizard-subtitle">Confirm creation of <code>~/.gemini/config/skills/update-project-summary/SKILL.md</code>:</div>
          <div class="antigravity-code-preview">---
name: update-project-summary
description: Appends a summary of recent work to the global PROJECT.md file. Activate this when finishing a multi-step task or when logging session progress.
---

### Goal
To safely append recent milestones and update the tech stack in the persistent PROJECT.md file while optimizing token usage.

### Instructions
1. Locate/Initialize: Identify current project name. Check if ~/.gemini/antigravity/brain/projects/&lt;project_name&gt;.md exists.
   - If missing: Create it with headers # Project Overview, ## Tech Stack & Architecture, ## Key Milestones Completed.
2. Analyze Scope & Tech: Revise # Project Overview or ## Tech Stack if core purpose changed.
3. Prune (Squash & Merge): If &gt;15 entries, condense oldest 10 into "* **Earlier Phases:** [summary]".
4. Append Milestone: Write 2-sentence summary of completed task.
5. Save file.</div>
          <button id="antigravity-btn-create-skill" class="antigravity-modal-btn primary" style="width: 100%;">Confirm & Create Skill File</button>
        </div>

        <!-- Wizard Step 3: Preview & Modify Global Config -->
        <div id="antigravity-view-wizard-3" class="antigravity-wizard-step" style="display:none;">
          <div class="antigravity-wizard-title">Step 3: Update Global Antigravity Config</div>
          <div class="antigravity-wizard-subtitle">The following workflow rule will be appended to <code>~/.gemini/config/GEMINI.md</code>:</div>
          <div class="antigravity-code-preview">CRITICAL WORKFLOW RULE: Whenever you finish a task and write the session's walkthrough.md file, you MUST immediately read and execute the update_project_summary.md skill before terminating the session. This is mandatory for maintaining global project memory.</div>
          <div style="display: flex; gap: 10px; margin-top: 6px;">
            <button id="antigravity-btn-skip-config" class="antigravity-modal-btn secondary" style="flex: 1;">Skip</button>
            <button id="antigravity-btn-append-config" class="antigravity-modal-btn primary" style="flex: 2;">Confirm & Append Rule</button>
          </div>
        </div>

        <!-- Wizard Step 4: Command & Notice Screen -->
        <div id="antigravity-view-wizard-4" class="antigravity-wizard-step" style="display:none;">
          <div class="antigravity-wizard-title">Skill Setup Complete!</div>
          <div class="antigravity-wizard-subtitle">To analyze your current project in Antigravity now, run the following command in your Antigravity chat:</div>
          <div class="antigravity-command-box">
            <span id="antigravity-cmd-text">Please execute the update-project-summary skill.</span>
            <button id="antigravity-btn-copy-cmd" class="antigravity-copy-btn">📋 Copy</button>
          </div>
          <div class="antigravity-notice-box">
            ⚡ <strong>Automated Workflow Notice:</strong> This skill will now run automatically every time Antigravity project artifacts are updated!
          </div>
          <button id="antigravity-btn-finish-wizard" class="antigravity-modal-btn primary" style="width: 100%; margin-top: 6px;">I've Run the Skill / Proceed to Projects</button>
        </div>
        
        <!-- Project Picker View (Normal Interface) -->
        <div id="antigravity-view-picker" style="display:none;">
          <div class="antigravity-modal-field" id="antigravity-modal-field-select">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <label for="antigravity-modal-select">Select Active Project</label>
              <button id="antigravity-btn-open-wizard" style="background: none; border: none; color: #c084fc; font-size: 11px; cursor: pointer; text-decoration: underline;">⚙️ Setup Skill</button>
            </div>
            <select id="antigravity-modal-select" class="antigravity-modal-select-el">
              <option value="" disabled selected>Choose a project...</option>
            </select>
          </div>
          
          <div class="antigravity-modal-field" id="antigravity-modal-field-checkboxes" style="margin-top: 14px;">
            <label>Select Context to Include</label>
            <div class="antigravity-modal-checkbox-cards">
              <label id="antigravity-card-summary" class="antigravity-checkbox-card" style="display:none;">
                <input type="checkbox" id="antigravity-modal-check-summary" checked>
                <span>Project Summary</span>
              </label>

              <label id="antigravity-card-plan" class="antigravity-checkbox-card">
                <input type="checkbox" id="antigravity-modal-check-plan" checked>
                <span>Plan</span>
              </label>
              
              <label id="antigravity-card-tasks" class="antigravity-checkbox-card">
                <input type="checkbox" id="antigravity-modal-check-tasks" checked>
                <span>Tasks</span>
              </label>
              
              <label id="antigravity-card-walkthrough" class="antigravity-checkbox-card">
                <input type="checkbox" id="antigravity-modal-check-walkthrough" checked>
                <span>Walkthrough</span>
              </label>
            </div>
          </div>
        </div>
      </div>
      
      <div class="antigravity-modal-footer">
        <button id="antigravity-modal-cancel" class="antigravity-modal-btn secondary">Cancel</button>
        <button id="antigravity-modal-inject" class="antigravity-modal-btn primary" style="display:none;" disabled>Inject Context</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(overlay);
  
  // Event listeners
  document.getElementById('antigravity-modal-close').addEventListener('click', closeModal);
  document.getElementById('antigravity-modal-cancel').addEventListener('click', closeModal);
  document.getElementById('antigravity-modal-inject').addEventListener('click', handleInject);
  document.getElementById('antigravity-modal-select').addEventListener('change', handleProjectChange);
  
  // Mode Selection Card Listeners
  document.getElementById('antigravity-mode-option-brain').addEventListener('click', () => {
    const statusEl = document.getElementById('antigravity-modal-status');
    statusEl.className = 'antigravity-modal-status-container info active';
    statusEl.innerText = 'Opening folder picker...';
    sendToMainWorld('ANTIGRAVITY_CONNECT_FOLDER');
  });

  document.getElementById('antigravity-mode-option-summary').addEventListener('click', () => {
    if (connectionState === 'connected') {
      showView('wizard-2');
    } else {
      showView('wizard-1');
    }
  });

  document.getElementById('antigravity-btn-open-wizard').addEventListener('click', () => {
    if (connectionState === 'connected') {
      showView('wizard-2');
    } else {
      showView('wizard-1');
    }
  });

  // Wizard Listeners
  document.getElementById('antigravity-btn-connect-root').addEventListener('click', () => {
    const statusEl = document.getElementById('antigravity-modal-status');
    statusEl.className = 'antigravity-modal-status-container info active';
    statusEl.innerText = 'Opening ~/.gemini/ folder chooser...';
    sendToMainWorld('ANTIGRAVITY_CONNECT_GEMINI_ROOT');
  });

  document.getElementById('antigravity-btn-create-skill').addEventListener('click', () => {
    const btn = document.getElementById('antigravity-btn-create-skill');
    btn.disabled = true;
    btn.innerText = 'Creating Skill File...';
    sendToMainWorld('ANTIGRAVITY_CREATE_SKILL');
  });

  document.getElementById('antigravity-btn-append-config').addEventListener('click', () => {
    const btn = document.getElementById('antigravity-btn-append-config');
    btn.disabled = true;
    btn.innerText = 'Appending Rule...';
    sendToMainWorld('ANTIGRAVITY_APPEND_GLOBAL_CONFIG');
  });

  document.getElementById('antigravity-btn-skip-config').addEventListener('click', () => {
    showView('wizard-4');
  });

  document.getElementById('antigravity-btn-copy-cmd').addEventListener('click', () => {
    const cmdText = document.getElementById('antigravity-cmd-text').innerText;
    navigator.clipboard.writeText(cmdText);
    const copyBtn = document.getElementById('antigravity-btn-copy-cmd');
    copyBtn.innerText = '✓ Copied!';
    setTimeout(() => { copyBtn.innerText = '📋 Copy'; }, 2000);
  });

  document.getElementById('antigravity-btn-finish-wizard').addEventListener('click', () => {
    showView('picker');
    loadProjects();
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      closeModal();
    }
  });
  
  document.getElementById('antigravity-modal-check-summary')?.addEventListener('change', validateInjectButton);
  document.getElementById('antigravity-modal-check-plan').addEventListener('change', validateInjectButton);
  document.getElementById('antigravity-modal-check-tasks').addEventListener('change', validateInjectButton);
  document.getElementById('antigravity-modal-check-walkthrough').addEventListener('change', validateInjectButton);
}

// Global modal state variables
let connectionState = 'not_configured';

// Switch active view inside modal
function showView(viewName) {
  const views = ['mode-select', 'wizard-1', 'wizard-2', 'wizard-3', 'wizard-4', 'picker'];
  views.forEach(v => {
    const el = document.getElementById(`antigravity-view-${v}`);
    if (el) el.style.display = 'none';
  });

  const statusEl = document.getElementById('antigravity-modal-status');
  if (statusEl) statusEl.classList.remove('active');

  const targetEl = document.getElementById(`antigravity-view-${viewName}`);
  if (targetEl) targetEl.style.display = 'block';

  const injectBtn = document.getElementById('antigravity-modal-inject');
  if (injectBtn) {
    injectBtn.style.display = (viewName === 'picker') ? 'inline-block' : 'none';
  }
}

// Open modal triggers permission auto-check
function openModal() {
  createModal();
  
  const overlay = document.getElementById('antigravity-modal-overlay');
  if (overlay) {
    overlay.classList.add('active');
  }
  
  const statusEl = document.getElementById('antigravity-modal-status');
  if (statusEl) {
    statusEl.className = 'antigravity-modal-status-container info active';
    statusEl.innerText = 'Checking Antigravity folder permission...';
  }

  showView('loading');
  sendToMainWorld('ANTIGRAVITY_CHECK_PERMISSION');
}

function closeModal() {
  const overlay = document.getElementById('antigravity-modal-overlay');
  if (overlay) {
    overlay.classList.remove('active');
  }
}

// Query main world script to list projects
function loadProjects() {
  const statusEl = document.getElementById('antigravity-modal-status');
  const injectBtn = document.getElementById('antigravity-modal-inject');
  
  if (!statusEl) return;
  
  statusEl.className = 'antigravity-modal-status-container info active';
  statusEl.innerText = 'Scanning Antigravity projects & summaries...';
  
  if (injectBtn) {
    injectBtn.disabled = true;
    injectBtn.innerText = 'Scanning...';
  }
  
  sendToMainWorld('ANTIGRAVITY_LIST_PROJECTS');
}

// Populate project options list
function populateSelect() {
  const select = document.getElementById('antigravity-modal-select');
  if (!select) return;
  
  select.innerHTML = '<option value="" disabled selected>Choose a project...</option>';
  
  projectsList.forEach(project => {
    const option = document.createElement('option');
    option.value = project.uuid;
    
    let cleanTitle = project.sessionTitle || '';
    cleanTitle = cleanTitle.replace(/^(Implementation Plan|Tasks|Walkthrough)\s*[:\-\u2013\u2014]\s*/i, '').trim();
    if (!cleanTitle) {
      cleanTitle = project.hasProjectSummary ? 'Project Summary' : 'Active Session';
    }
    
    const summaryBadge = project.hasProjectSummary ? ' [Summary]' : '';
    const fullText = `[${project.workspaceName}] ${cleanTitle}${summaryBadge}`;
    option.title = fullText;
    
    let displayText = fullText;
    if (displayText.length > 50) {
      displayText = displayText.substring(0, 47) + '...';
    }
    
    option.innerText = displayText;
    select.appendChild(option);
  });
  
  resetCheckboxes();
}

function resetCheckboxes() {
  ['summary', 'plan', 'tasks', 'walkthrough'].forEach(id => {
    const check = document.getElementById(`antigravity-modal-check-${id}`);
    const card = document.getElementById(`antigravity-card-${id}`);
    if (check && card) {
      check.disabled = true;
      card.classList.add('disabled');
      card.style.display = (id === 'summary') ? 'none' : 'inline-flex';
      check.checked = false;
    }
  });
  validateInjectButton();
}

// Configure context toggles availability depending on selected project metadata
function handleProjectChange() {
  const select = document.getElementById('antigravity-modal-select');
  if (!select) return;
  
  const uuid = select.value;
  const project = projectsList.find(p => p.uuid === uuid);
  if (!project) return;
  
  activeProject = project;

  const summaryCheck = document.getElementById('antigravity-modal-check-summary');
  const summaryCard = document.getElementById('antigravity-card-summary');
  const planCheck = document.getElementById('antigravity-modal-check-plan');
  const planCard = document.getElementById('antigravity-card-plan');
  const tasksCheck = document.getElementById('antigravity-modal-check-tasks');
  const tasksCard = document.getElementById('antigravity-card-tasks');
  const wtCheck = document.getElementById('antigravity-modal-check-walkthrough');
  const wtCard = document.getElementById('antigravity-card-walkthrough');
  
  if (project.hasProjectSummary && summaryCheck && summaryCard) {
    summaryCard.style.display = 'inline-flex';
    summaryCheck.disabled = false;
    summaryCard.classList.remove('disabled');
    summaryCheck.checked = true;
  } else if (summaryCard) {
    summaryCard.style.display = 'none';
    summaryCheck.disabled = true;
    summaryCard.classList.add('disabled');
    summaryCheck.checked = false;
  }

  if (project.hasPlan) {
    planCheck.disabled = false;
    planCard.classList.remove('disabled');
    planCheck.checked = !project.hasProjectSummary; // default unchecked if summary exists
  } else {
    planCheck.disabled = true;
    planCard.classList.add('disabled');
    planCheck.checked = false;
  }
  
  if (project.hasTasks) {
    tasksCheck.disabled = false;
    tasksCard.classList.remove('disabled');
    tasksCheck.checked = !project.hasProjectSummary;
  } else {
    tasksCheck.disabled = true;
    tasksCard.classList.add('disabled');
    tasksCheck.checked = false;
  }
  
  if (project.hasWalkthrough) {
    wtCheck.disabled = false;
    wtCard.classList.remove('disabled');
    wtCheck.checked = !project.hasProjectSummary;
  } else {
    wtCheck.disabled = true;
    wtCard.classList.add('disabled');
    wtCheck.checked = false;
  }
  
  validateInjectButton();
}

function validateInjectButton() {
  const select = document.getElementById('antigravity-modal-select');
  const injectBtn = document.getElementById('antigravity-modal-inject');
  if (!select || !injectBtn) return;
  
  if (connectionState !== 'connected') return;
  
  const selectedUuid = select.value;
  if (!selectedUuid) {
    injectBtn.disabled = true;
    return;
  }
  
  const summaryChecked = document.getElementById('antigravity-modal-check-summary')?.checked;
  const planChecked = document.getElementById('antigravity-modal-check-plan').checked;
  const tasksChecked = document.getElementById('antigravity-modal-check-tasks').checked;
  const walkthroughChecked = document.getElementById('antigravity-modal-check-walkthrough').checked;
  
  injectBtn.disabled = !(summaryChecked || planChecked || tasksChecked || walkthroughChecked);
}

// Request and insert selected project files into Gemini text box
function handleInject() {
  const select = document.getElementById('antigravity-modal-select');
  if (!select) return;
  
  const uuid = select.value;
  if (!uuid) return;
  
  const project = projectsList.find(p => p.uuid === uuid);
  const projectSummary = document.getElementById('antigravity-modal-check-summary')?.checked || false;
  const projectSummaryFile = project ? project.projectSummaryFile : null;
  const plan = document.getElementById('antigravity-modal-check-plan').checked;
  const tasks = document.getElementById('antigravity-modal-check-tasks').checked;
  const walkthrough = document.getElementById('antigravity-modal-check-walkthrough').checked;
  
  const injectBtn = document.getElementById('antigravity-modal-inject');
  if (injectBtn) {
    injectBtn.disabled = true;
    injectBtn.innerText = 'Injecting...';
  }
  
  sendToMainWorld('ANTIGRAVITY_GET_CONTEXT', { uuid, plan, tasks, walkthrough, projectSummary, projectSummaryFile });
}

// Response handlers
function handleCheckPermissionResponse(status, skillExists) {
  if (status === 'granted') {
    connectionState = 'connected';
    if (skillExists === false) {
      showView('wizard-2');
    } else {
      showView('picker');
      loadProjects();
    }
  } else {
    connectionState = 'not_configured';
    showView('mode-select');
  }
}

function handleListProjectsResponse(status, projects, errorMsg) {
  const statusEl = document.getElementById('antigravity-modal-status');
  const injectBtn = document.getElementById('antigravity-modal-inject');
  
  if (!statusEl || !injectBtn) return;
  
  if (status === 'not_configured' || status === 'permission_required') {
    connectionState = status;
    showView('mode-select');
  } 
  
  else if (status === 'success') {
    connectionState = 'connected';
    statusEl.classList.remove('active');
    showView('picker');
    
    injectBtn.innerText = 'Inject Context';
    projectsList = projects;
    populateSelect();
  } 
  
  else {
    connectionState = 'error';
    statusEl.className = 'antigravity-modal-status-container error active';
    statusEl.innerText = errorMsg || 'Error scanning brain directory.';
    
    injectBtn.disabled = true;
    injectBtn.innerText = 'Scan Error';
  }
}

function handleConnectResponse(status, errorMsg) {
  if (status === 'success') {
    connectionState = 'connected';
    showView('picker');
    loadProjects();
  } else {
    connectionState = 'not_configured';
    const statusEl = document.getElementById('antigravity-modal-status');
    if (statusEl) {
      statusEl.className = 'antigravity-modal-status-container error active';
      statusEl.innerText = errorMsg || 'Connect folder failed or was cancelled.';
    }
  }
}

function handleConnectGeminiRootResponse(status, errorMsg) {
  if (status === 'success') {
    connectionState = 'connected';
    showView('wizard-2');
  } else {
    connectionState = 'not_configured';
    const statusEl = document.getElementById('antigravity-modal-status');
    if (statusEl) {
      statusEl.className = 'antigravity-modal-status-container error active';
      statusEl.innerText = errorMsg || 'Connecting ~/.gemini/ folder failed or was cancelled.';
    }
  }
}

function handleCreateSkillResponse(status, errorMsg) {
  const btn = document.getElementById('antigravity-btn-create-skill');
  if (btn) btn.disabled = false;

  if (status === 'success') {
    showView('wizard-3');
  } else {
    alert(errorMsg || 'Failed to create skill file.');
  }
}

function handleAppendConfigResponse(status, errorMsg) {
  const btn = document.getElementById('antigravity-btn-append-config');
  if (btn) btn.disabled = false;

  if (status === 'success') {
    showView('wizard-4');
  } else {
    alert(errorMsg || 'Failed to update global config.');
    showView('wizard-4'); // Continue wizard even if config update had warning
  }
}

function handleGetContextResponse(status, contextText, projectName, errorMsg) {
  const injectBtn = document.getElementById('antigravity-modal-inject');
  if (injectBtn) {
    injectBtn.disabled = false;
    injectBtn.innerText = 'Inject Context';
  }
  
  if (status !== 'success') {
    alert(errorMsg || 'Failed to retrieve project context.');
    return;
  }
  
  const inputEl = document.querySelector('div[contenteditable="true"]') || document.querySelector('textarea');
  if (!inputEl) {
    alert('Could not find Gemini chat box input.');
    return;
  }
  
  const prompt = `<antigravity_context project="${projectName}">\n${contextText}\n</antigravity_context>\n\nPlease analyze the Antigravity workspace context above. My question/instruction is:\n`;
  
  inputEl.focus();
  document.execCommand('insertText', false, prompt);
  
  try {
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(inputEl);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch (e) {}
  
  inputEl.scrollTop = inputEl.scrollHeight;
  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  
  closeModal();
}

// Window message receiver
window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || event.data.source !== 'antigravity-main') return;
  
  const { action, status, projects, contextText, projectName, message } = event.data;
  if (typeof action !== 'string' || !action.startsWith('ANTIGRAVITY_')) return;
  
  if (action === 'ANTIGRAVITY_CHECK_PERMISSION_RESPONSE') {
    handleCheckPermissionResponse(status, event.data.skillExists);
  }
  
  else if (action === 'ANTIGRAVITY_LIST_PROJECTS_RESPONSE') {
    handleListProjectsResponse(status, projects, message);
  }
  
  else if (action === 'ANTIGRAVITY_CONNECT_FOLDER_RESPONSE') {
    handleConnectResponse(status, message);
  }

  else if (action === 'ANTIGRAVITY_CONNECT_GEMINI_ROOT_RESPONSE') {
    handleConnectGeminiRootResponse(status, message);
  }
  
  else if (action === 'ANTIGRAVITY_CREATE_SKILL_RESPONSE') {
    handleCreateSkillResponse(status, message);
  }
  
  else if (action === 'ANTIGRAVITY_APPEND_GLOBAL_CONFIG_RESPONSE') {
    handleAppendConfigResponse(status, message);
  }
  
  else if (action === 'ANTIGRAVITY_GET_CONTEXT_RESPONSE') {
    handleGetContextResponse(status, contextText, projectName, message);
  }
});

// Optimized and debounced MutationObserver to handle client-side SPA routing
let scanTimeout = null;
const observer = new MutationObserver((mutations) => {
  let shouldScan = false;
  for (const mut of mutations) {
    if (mut.addedNodes.length > 0) {
      shouldScan = true;
      break;
    }
  }
  if (!shouldScan) return;
  
  if (scanTimeout) clearTimeout(scanTimeout);
  scanTimeout = setTimeout(scanAndInjectMenu, 25);
});
observer.observe(document.body, { childList: true, subtree: true });

document.addEventListener('click', () => {
  setTimeout(scanAndInjectMenu, 50);
});

scanAndInjectMenu();
