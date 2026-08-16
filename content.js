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
    // Remove symbols font classes to prevent ligature rendering glitches
    newIcon.classList.remove('google-symbols', 'material-symbols-outlined', 'material-icons');
    
    newIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="color: #c084fc; fill: #c084fc; flex-shrink: 0; display: inline-block; vertical-align: middle;">
      <path d="M12 2L14.85 9.15L22 12L14.85 14.85L12 22L9.15 14.85L2 12L9.15 9.15L12 2Z" fill="currentColor"/>
    </svg>`;
    
    // Set layout properties to match the previous structure
    newIcon.style.display = 'inline-flex';
    newIcon.style.alignItems = 'center';
    newIcon.style.justifyContent = 'center';
    newIcon.style.fontFamily = 'inherit';
    newIcon.style.backgroundImage = 'none';
    
    // Replace in DOM
    iconContainer.parentNode.replaceChild(newIcon, iconContainer);
  } else {
    // Fallback: if there was no container, try to find the SVG directly and replace it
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
    
    // Dispatch mousedown/click events to trigger native dropdown closure
    try {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      document.body.click();
    } catch (err) {
      // Ignore
    }
    
    // Open project picker dialog modal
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
          <span>Antigravity Context</span>
        </div>
        <button id="antigravity-modal-close" class="antigravity-modal-close-btn">&times;</button>
      </div>
      
      <div class="antigravity-modal-body">
        <div id="antigravity-modal-status" class="antigravity-modal-status-container"></div>
        
        <div class="antigravity-modal-field" id="antigravity-modal-field-select" style="display:none;">
          <label for="antigravity-modal-select">Select Active Project</label>
          <select id="antigravity-modal-select" class="antigravity-modal-select-el">
            <option value="" disabled selected>Choose a project...</option>
          </select>
        </div>
        
        <div class="antigravity-modal-field" id="antigravity-modal-field-checkboxes" style="display:none;">
          <label>Select Context to Include</label>
          <div class="antigravity-modal-checkbox-cards">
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
      
      <div class="antigravity-modal-footer">
        <button id="antigravity-modal-cancel" class="antigravity-modal-btn secondary">Cancel</button>
        <button id="antigravity-modal-inject" class="antigravity-modal-btn primary" disabled>Inject Context</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(overlay);
  
  // Event listeners
  document.getElementById('antigravity-modal-close').addEventListener('click', closeModal);
  document.getElementById('antigravity-modal-cancel').addEventListener('click', closeModal);
  document.getElementById('antigravity-modal-inject').addEventListener('click', handleMainAction);
  document.getElementById('antigravity-modal-select').addEventListener('change', handleProjectChange);
  
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      closeModal();
    }
  });
  
  document.getElementById('antigravity-modal-check-plan').addEventListener('change', validateInjectButton);
  document.getElementById('antigravity-modal-check-tasks').addEventListener('change', validateInjectButton);
  document.getElementById('antigravity-modal-check-walkthrough').addEventListener('change', validateInjectButton);
}

// Global modal state variables
let connectionState = 'not_configured';

// Open modal triggers project load request
function openModal() {
  createModal();
  
  const overlay = document.getElementById('antigravity-modal-overlay');
  if (overlay) {
    overlay.classList.add('active');
  }
  
  loadProjects();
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
  const selectField = document.getElementById('antigravity-modal-field-select');
  const checkboxField = document.getElementById('antigravity-modal-field-checkboxes');
  const injectBtn = document.getElementById('antigravity-modal-inject');
  
  if (!statusEl) return;
  
  statusEl.className = 'antigravity-modal-status-container info active';
  statusEl.innerText = 'Scanning Antigravity brain...';
  selectField.style.display = 'none';
  checkboxField.style.display = 'none';
  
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
    
    // Clean session title by stripping document prefixes (supporting colon, hyphen, en-dash, em-dash)
    let cleanTitle = project.sessionTitle || '';
    cleanTitle = cleanTitle.replace(/^(Implementation Plan|Tasks|Walkthrough)\s*[:\-\u2013\u2014]\s*/i, '').trim();
    if (!cleanTitle) {
      cleanTitle = 'Active Session';
    }
    
    const fullText = `[${project.workspaceName}] ${cleanTitle}`;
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
  ['plan', 'tasks', 'walkthrough'].forEach(id => {
    const check = document.getElementById(`antigravity-modal-check-${id}`);
    const card = document.getElementById(`antigravity-card-${id}`);
    if (check && card) {
      check.disabled = true;
      card.classList.add('disabled');
      check.checked = true;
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
  
  const planCheck = document.getElementById('antigravity-modal-check-plan');
  const planCard = document.getElementById('antigravity-card-plan');
  const tasksCheck = document.getElementById('antigravity-modal-check-tasks');
  const tasksCard = document.getElementById('antigravity-card-tasks');
  const wtCheck = document.getElementById('antigravity-modal-check-walkthrough');
  const wtCard = document.getElementById('antigravity-card-walkthrough');
  
  if (project.hasPlan) {
    planCheck.disabled = false;
    planCard.classList.remove('disabled');
    planCheck.checked = true;
  } else {
    planCheck.disabled = true;
    planCard.classList.add('disabled');
    planCheck.checked = false;
  }
  
  if (project.hasTasks) {
    tasksCheck.disabled = false;
    tasksCard.classList.remove('disabled');
    tasksCheck.checked = true;
  } else {
    tasksCheck.disabled = true;
    tasksCard.classList.add('disabled');
    tasksCheck.checked = false;
  }
  
  if (project.hasWalkthrough) {
    wtCheck.disabled = false;
    wtCard.classList.remove('disabled');
    wtCheck.checked = true;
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
  
  const planChecked = document.getElementById('antigravity-modal-check-plan').checked;
  const tasksChecked = document.getElementById('antigravity-modal-check-tasks').checked;
  const walkthroughChecked = document.getElementById('antigravity-modal-check-walkthrough').checked;
  
  injectBtn.disabled = !(planChecked || tasksChecked || walkthroughChecked);
}

// Route button click depending on connection state
function handleMainAction() {
  const injectBtn = document.getElementById('antigravity-modal-inject');
  if (!injectBtn) return;

  if (connectionState === 'not_configured') {
    const statusEl = document.getElementById('antigravity-modal-status');
    if (statusEl) {
      statusEl.className = 'antigravity-modal-status-container info active';
      statusEl.innerText = 'Opening folder picker...';
    }
    injectBtn.disabled = true;
    injectBtn.innerText = 'Connecting...';
    sendToMainWorld('ANTIGRAVITY_CONNECT_FOLDER');
  } 
  
  else if (connectionState === 'permission_required') {
    const statusEl = document.getElementById('antigravity-modal-status');
    if (statusEl) {
      statusEl.className = 'antigravity-modal-status-container info active';
      statusEl.innerText = 'Requesting permissions...';
    }
    injectBtn.disabled = true;
    injectBtn.innerText = 'Granting...';
    sendToMainWorld('ANTIGRAVITY_GRANT_PERMISSION');
  } 
  
  else if (connectionState === 'connected') {
    handleInject();
  }
}

// Request and insert selected project files into Gemini text box
function handleInject() {
  const select = document.getElementById('antigravity-modal-select');
  if (!select) return;
  
  const uuid = select.value;
  if (!uuid) return;
  
  const plan = document.getElementById('antigravity-modal-check-plan').checked;
  const tasks = document.getElementById('antigravity-modal-check-tasks').checked;
  const walkthrough = document.getElementById('antigravity-modal-check-walkthrough').checked;
  
  const injectBtn = document.getElementById('antigravity-modal-inject');
  if (injectBtn) {
    injectBtn.disabled = true;
    injectBtn.innerText = 'Injecting...';
  }
  
  sendToMainWorld('ANTIGRAVITY_GET_CONTEXT', { uuid, plan, tasks, walkthrough });
}

// Handle project list responses
function handleListProjectsResponse(status, projects, errorMsg) {
  const statusEl = document.getElementById('antigravity-modal-status');
  const selectField = document.getElementById('antigravity-modal-field-select');
  const checkboxField = document.getElementById('antigravity-modal-field-checkboxes');
  const injectBtn = document.getElementById('antigravity-modal-inject');
  
  if (!statusEl || !injectBtn) return;
  
  if (status === 'not_configured') {
    connectionState = 'not_configured';
    
    statusEl.className = 'antigravity-modal-status-container error active';
    statusEl.innerHTML = `
      Please connect your local Antigravity brain folder to begin scanning projects.
      <div style="margin-top: 10px; font-size: 11px; opacity: 0.85; line-height: 1.45;">
        <strong>Default location:</strong> <code>~/.gemini/antigravity/brain</code>
        <br><br>
        <em>Tip: In the macOS folder chooser, press <strong>Cmd + Shift + .</strong> (Command + Shift + Period) to toggle hidden folders and reveal the <code>.gemini</code> directory inside your User Home folder.</em>
      </div>
    `;
    
    selectField.style.display = 'none';
    checkboxField.style.display = 'none';
    
    injectBtn.disabled = false;
    injectBtn.innerText = 'Connect Folder';
  } 
  
  else if (status === 'permission_required') {
    connectionState = 'permission_required';
    
    statusEl.className = 'antigravity-modal-status-container error active';
    statusEl.innerHTML = `
      <strong>Folder permission required.</strong><br>
      Access to your Antigravity folder was reset. Grant permission to scan folders.
      <div style="margin-top: 6px; font-size: 11px; opacity: 0.85;">
        Make sure to select <strong>"Allow on every visit"</strong> in the browser prompt to maintain connection across tabs.
      </div>
    `;
    
    selectField.style.display = 'none';
    checkboxField.style.display = 'none';
    
    injectBtn.disabled = false;
    injectBtn.innerText = 'Grant Permission';
  } 
  
  else if (status === 'success') {
    connectionState = 'connected';
    
    statusEl.classList.remove('active');
    selectField.style.display = 'flex';
    checkboxField.style.display = 'flex';
    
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

// Handle folder pick responses
function handleConnectResponse(status, errorMsg) {
  if (status === 'success') {
    loadProjects();
  } else {
    connectionState = 'not_configured';
    const statusEl = document.getElementById('antigravity-modal-status');
    const injectBtn = document.getElementById('antigravity-modal-inject');
    
    if (statusEl) {
      statusEl.className = 'antigravity-modal-status-container error active';
      statusEl.innerHTML = `
        <strong>Connect folder failed.</strong><br>
        ${errorMsg || 'Action was cancelled.'}
        <div style="margin-top: 10px; font-size: 11px; opacity: 0.85; line-height: 1.45;">
          <strong>Default location:</strong> <code>~/.gemini/antigravity/brain</code>
          <br><br>
          <em>Tip: In the macOS folder chooser, press <strong>Cmd + Shift + .</strong> to toggle hidden folders.</em>
        </div>
      `;
    }
    
    if (injectBtn) {
      injectBtn.disabled = false;
      injectBtn.innerText = 'Connect Folder';
    }
  }
}

// Handle grant permissions responses
function handleGrantResponse(status, errorMsg) {
  if (status === 'success') {
    loadProjects();
  } else {
    connectionState = 'permission_required';
    const statusEl = document.getElementById('antigravity-modal-status');
    const injectBtn = document.getElementById('antigravity-modal-inject');
    
    if (statusEl) {
      statusEl.className = 'antigravity-modal-status-container error active';
      statusEl.innerHTML = `
        <strong>Permission grant failed.</strong><br>
        ${errorMsg || 'Access denied by user.'}
      `;
    }
    
    if (injectBtn) {
      injectBtn.disabled = false;
      injectBtn.innerText = 'Grant Permission';
    }
  }
}

// Handle context data responses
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
  
  // Place cursor at the end of the contenteditable area to scroll it into view
  try {
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(inputEl);
    range.collapse(false); // false collapses to the end
    sel.removeAllRanges();
    sel.addRange(range);
  } catch (e) {
    // Ignore selection issues
  }
  
  // Set scroll offset to the bottom
  inputEl.scrollTop = inputEl.scrollHeight;
  
  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  
  closeModal();
}

// Window message receiver
window.addEventListener('message', (event) => {
  // Validate origin/window target and filter only to antigravity-main payloads
  if (event.source !== window || !event.data || event.data.source !== 'antigravity-main') return;
  
  const { action, status, projects, contextText, projectName, message } = event.data;
  
  // Ignore any message whose action does not start with the prefix
  if (typeof action !== 'string' || !action.startsWith('ANTIGRAVITY_')) return;
  
  if (action === 'ANTIGRAVITY_LIST_PROJECTS_RESPONSE') {
    handleListProjectsResponse(status, projects, message);
  }
  
  else if (action === 'ANTIGRAVITY_CONNECT_FOLDER_RESPONSE') {
    handleConnectResponse(status, message);
  }
  
  else if (action === 'ANTIGRAVITY_GRANT_PERMISSION_RESPONSE') {
    handleGrantResponse(status, message);
  }
  
  else if (action === 'ANTIGRAVITY_GET_CONTEXT_RESPONSE') {
    handleGetContextResponse(status, contextText, projectName, message);
  }
});

// Optimized and debounced MutationObserver to handle client-side SPA routing and protect stream performance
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
