let sessionId = null;
let lastLimit = 0;
let lastBatchCount = 0;
let isSending = false;

// MongoDB Log Management
let currentLogs = [];
let currentPage = 1;
let totalPages = 1;
let logsPerPage = 10;

// File Management
let currentFiles = [];
let currentFilePage = 1;
let totalFilePages = 1;
let filesPerPage = 10;

// Load files from MongoDB
async function loadFiles(page = 1) {
  try {
    // Add cache-busting parameter to ensure fresh data
    const cacheBuster = Date.now();
    const response = await fetch(`/files?page=${page}&limit=${filesPerPage}&sortBy=uploadDate&sortOrder=desc&_=${cacheBuster}`);
    if (!response.ok) {
      throw new Error('Failed to load files');
    }

    const data = await response.json();
    currentFiles = data.files;
    currentFilePage = data.pagination.page;
    totalFilePages = data.pagination.totalPages;

    return data;
  } catch (error) {
    console.error('Error loading files:', error);
    showError('Failed to load files: ' + error.message);
    return null;
  }
}

// Load logs from MongoDB
async function loadLogs(page = 1) {
  try {
    const response = await fetch(`/logs?page=${page}&limit=${logsPerPage}&sortBy=createdAt&sortOrder=desc`);
    if (!response.ok) {
      throw new Error('Failed to load logs');
    }

    const data = await response.json();
    currentLogs = data.logs;
    currentPage = data.pagination.page;
    totalPages = data.pagination.totalPages;

    updateLogDisplay();
    return data;
  } catch (error) {
    console.error('Error loading logs:', error);
    showError('Failed to load logs: ' + error.message);
    return null;
  }
}

// Update log display in UI
function updateLogDisplay() {
  const logCount = currentLogs.length;
  const logBtn = document.getElementById('Download-log');
  const deleteBtn = document.getElementById('delete-log');

  if (logBtn) {
    logBtn.innerHTML = `<i class="fa-solid fa-download"></i> Download Log (${logCount})`;
    logBtn.disabled = logCount === 0;
  }

  if (deleteBtn) {
    deleteBtn.innerHTML = `<i class="fa-solid fa-trash"></i> Delete Log (${logCount})`;
    deleteBtn.disabled = logCount === 0;
  }
}


// SMTP credentials save/load in localStorage
const smtpFields = [
  { id: 'smtp-host', key: 'smtpHost' },
  { id: 'smtp-port', key: 'smtpPort' },
  { id: 'smtp-user', key: 'smtpUser' },
  { id: 'smtp-pass', key: 'smtpPass' }
];

function loadSmtpCreds() {
  smtpFields.forEach(f => {
    const el = document.getElementById(f.id);
    if (el && localStorage.getItem(f.key)) {
      el.value = localStorage.getItem(f.key);
    }
  });
}
function saveSmtpCreds() {
  smtpFields.forEach(f => {
    const el = document.getElementById(f.id);
    if (el) {
      localStorage.setItem(f.key, el.value);
    }
  });
}
window.addEventListener('DOMContentLoaded', loadSmtpCreds);

// Email form AJAX submit
const emailForm = document.getElementById('email-form');
if (emailForm) {
  emailForm.addEventListener('submit', function (e) {
    e.preventDefault();
    saveSmtpCreds();

    // Check if bulk mode is selected
    if (bulkRadio && bulkRadio.checked) {
      const fileIdsField = document.getElementById('file-ids');
      const fileIds = fileIdsField ? fileIdsField.value.trim() : '';

      if (!fileIds) {
        showError('❌ File IDs are mandatory for bulk campaigns. Please add file IDs to proceed.');
        return;
      }

      // Validate that at least one valid file ID is provided
      const fileIdArray = fileIds.split(',').map(id => id.trim()).filter(id => id);
      if (fileIdArray.length === 0) {
        showError('❌ Please provide at least one valid File ID for bulk campaigns.');
        return;
      }
    }

    const formData = new FormData(emailForm);

    // Set sessionId for status polling based on mode
    if (testRadio && testRadio.checked) {
      // For test mode, generate a session ID that will be used by the backend
      // The backend will create a sessionId like "test-timestamp" for test mode
      sessionId = `test-${Date.now()}`;
      formData.append('sessionId', sessionId);
      console.log('Added test sessionId to form:', sessionId);
    } else if (bulkRadio && bulkRadio.checked) {
      const fileIdsField = document.getElementById('file-ids');
      const fileIds = fileIdsField ? fileIdsField.value.trim() : '';
      if (fileIds) {
        const fileIdArray = fileIds.split(',').map(id => id.trim()).filter(id => id);
        if (fileIdArray.length > 0) {
          // Use the first file ID as the session ID for status polling
          sessionId = fileIdArray[0];
          formData.append('sessionId', sessionId);
          console.log('Added bulk sessionId to form:', sessionId);
        } else {
          console.log('No valid file IDs found');
        }
      } else {
        console.log('No file IDs provided');
      }
    }

    lastLimit = parseInt(formData.get('limit')) || 0;
    isSending = true;

    // Debug: Log what we're sending
    const formDataObj = Object.fromEntries(formData.entries());
    console.log('Sending form data:', formDataObj);

    fetch('/send-email', {
      method: 'POST',
      body: new URLSearchParams([...formData])
    })
      .then(async res => {
        let data;
        try { data = await res.json(); } catch { data = {}; }
        if (!res.ok) {
          showError(data.error || 'Send failed.');
          return;
        }
        if (data.status === 'enqueued') {
          showError(''); // clear errors
          lastBatchCount = data.batchCount;

          // Update UI immediately - move emails from pending to queue
          if (testRadio && testRadio.checked) {
            // Test mode - no immediate UI updates needed, will be handled by status polling
          } else if (bulkRadio && bulkRadio.checked) {
            // Bulk mode - update bulk status box
            const currentPending = parseInt(document.getElementById('bulk-pending').textContent) || 0;
            const newPending = Math.max(0, currentPending - lastBatchCount);

            document.getElementById('bulk-queue').textContent = lastBatchCount;
            document.getElementById('bulk-total-sending').textContent = lastLimit;
            document.getElementById('bulk-pending').textContent = newPending;
          }

          startStatusPolling();
          // Reload logs to show new campaign
          loadLogs();

          // Show appropriate message based on mode
          if (testRadio && testRadio.checked) {
            // Test mode
            const testRecpField = document.getElementById('test-recp');
            const testRecipients = testRecpField ? testRecpField.value.trim() : '';
            showError(`✅ Test campaign started! ${lastBatchCount} test emails moved from pending to queue. Recipients: ${testRecipients}`);

            const recipients = testRecipients.split(/[,\n]/).map(e => e.trim()).filter(e => e);
            const smtpHost = document.getElementById('smtp-host')?.value || '';
            const subject = document.getElementById('subject')?.value || '';
            const fromEmail = document.getElementById('smtp-from-email')?.value || '';

            // Handle auto IMAP test if enabled (backend already saved the records)
            if (window.handleAutoImapTest && typeof window.handleAutoImapTest === 'function' && data.testIds && data.testIds.length > 0) {
              // Pass the test IDs generated by the backend
              window.handleAutoImapTest(recipients, smtpHost, subject, fromEmail, data.testIds);
            } else if (!window.handleAutoImapTest && data.testIds && data.testIds.length > 0) {
              // Just log success if auto checker not available
              console.log(`✅ Saved ${data.testIds.length} test records on backend`);
            }
          } else if (bulkRadio && bulkRadio.checked) {
            // Bulk mode
            const fileIdsField = document.getElementById('file-ids');
            if (fileIdsField && fileIdsField.value.trim()) {
              showError(`✅ Bulk campaign started! ${lastBatchCount} emails moved from pending to queue. File IDs: ${fileIdsField.value.trim()}`);
            }
          }
        } else if (data.error) {
          showError(data.error);
        }
      })
      .catch(err => showError('Send failed: ' + (err.message || err)));
  });
}

// Live status polling
let statusInterval = null;
let fastPollTimeout = null;
function startStatusPolling() {
  console.log('Starting status polling with sessionId:', sessionId);
  if (statusInterval) clearInterval(statusInterval);
  if (fastPollTimeout) clearTimeout(fastPollTimeout);
  if (!sessionId) {
    console.log('No sessionId available for status polling');
    return;
  }
  let pollInterval = 2000;
  // After sending, poll every 1s for 10s, then revert to 2s
  if (isSending) {
    pollInterval = 1000;
    fastPollTimeout = setTimeout(() => {
      if (statusInterval) clearInterval(statusInterval);
      statusInterval = setInterval(pollStatus, 2000);
    }, 10000);
  }
  statusInterval = setInterval(pollStatus, pollInterval);
}

function pollStatus() {
  fetch(`/status?sessionId=${sessionId}`)
    .then(async res => {
      let data;
      try { data = await res.json(); } catch { data = {}; }
      if (!res.ok) {
        showError(data.error || 'Status fetch failed.');
        return;
      }
      if (data.total !== undefined) {
        // Determine which status box to update based on current mode
        const isTestMode = testRadio && testRadio.checked;
        const prefix = isTestMode ? 'test-' : 'bulk-';

        if (isTestMode) {
          // Test mode: only show Total Sent and Total Failed
          document.getElementById(prefix + 'sent').textContent = data.sent || 0;
          document.getElementById(prefix + 'failed').textContent = data.failed || 0;
        } else {
          // Bulk mode: show all fields
          document.getElementById(prefix + 'total').textContent = data.total;
          // Queue: emails currently being processed
          const queueCount = data.sending || 0;
          document.getElementById(prefix + 'queue').textContent = queueCount;
          // Limit: batch size set by user
          document.getElementById(prefix + 'total-sending').textContent = lastLimit;
          // Live sending: current batch being processed
          const liveSending = isSending ? Math.min(lastBatchCount, (data.sent || 0) + (data.failed || 0)) : 0;
          // Pending: remaining emails to send (total - sent - failed)
          const pending = Math.max(0, data.total - (data.sent || 0) - (data.failed || 0));
          document.getElementById(prefix + 'pending').textContent = pending;
          // Total Sent: always use backend's sent value
          document.getElementById(prefix + 'sent').textContent = data.sent || 0;
          // Total Failed: always use backend's failed value
          document.getElementById(prefix + 'failed').textContent = data.failed || 0;
        }

        window.currentSessionId = sessionId;

        // If current batch is complete, stop live sending indicator
        if ((data.sent + data.failed) >= (data.sentIndex || 0)) {
          isSending = false;
          // Note: We don't need to update limit here as it's not shown in the status boxes
        }
        if (data.lastError) {
          showError(data.lastError);
        } else {
          showError('');
        }
      }
    })
    .catch(err => showError('Status fetch failed: ' + (err.message || err)));
}

// Error box
function showError(msg) {
  const errBox = document.getElementById('errors');
  if (errBox) errBox.textContent = msg;
}

// Preview popup
const previewBtn = document.getElementById('preview-html');
if (previewBtn) {
  previewBtn.addEventListener('click', function () {
    const msg = document.getElementById('message').value;
    const isHtml = document.getElementById('html').checked;
    if (isHtml) {
      showPopup('Preview', msg);
    } else {
      showPopup('Preview', `<pre style="white-space:pre-wrap;word-break:break-word;">${escapeHtml(msg)}</pre>`);
    }
  });
}

// Helper to escape HTML
function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showPopup(title, html) {
  // Remove any existing popup
  let oldPopup = document.getElementById('custom-popup');
  if (oldPopup) oldPopup.remove();

  // Create popup
  const popup = document.createElement('div');
  popup.id = 'custom-popup';
  popup.style.position = 'fixed';
  popup.style.top = '50%';
  popup.style.left = '50%';
  popup.style.transform = 'translate(-50%, -50%)';
  popup.style.background = '#fff';
  popup.style.zIndex = 10000;
  popup.style.border = '1px solid #333';
  popup.style.boxShadow = '0 2px 10px #0002';
  popup.style.boxSizing = 'border-box';
  popup.style.overflowY = 'auto';
  popup.style.maxHeight = '90vh';
  popup.style.minWidth = '280px';
  popup.style.width = '90vw';
  popup.style.maxWidth = title === 'Preview' ? '900px' : '95vw';
  popup.style.padding = '2.5em 3em 1em 1em'; // More right padding for close button

  // Responsive: adjust padding and minWidth for small screens
  if (window.innerWidth < 400) {
    popup.style.padding = '2.5em 2em 0.5em 0.5em';
    popup.style.minWidth = '0';
  }

  // Close button (top right)
  const closeBtn = document.createElement('button');
  closeBtn.id = 'close-popup';
  closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  closeBtn.style.position = 'absolute';
  closeBtn.style.top = '10px';
  closeBtn.style.right = '10px';
  closeBtn.style.background = 'none';
  closeBtn.style.border = 'none';
  closeBtn.style.fontSize = '1.5em';
  closeBtn.style.cursor = 'pointer';
  closeBtn.style.color = '#333';
  closeBtn.onclick = () => {
    popup.remove();
    // Stop auto-refresh when popup is closed
    stopFileManagementAutoRefresh();
    stopLogPopupAutoRefresh();
  };
  popup.appendChild(closeBtn);

  // Title
  const h3 = document.createElement('h3');
  h3.textContent = title;
  h3.style.marginTop = '0';
  h3.style.marginRight = '0';
  popup.appendChild(h3);

  // Content
  const contentDiv = document.createElement('div');
  contentDiv.id = 'popup-content';

  if (title === 'Preview') {
    contentDiv.style.maxWidth = '900px';
    contentDiv.style.margin = '0 auto';
    contentDiv.style.background = '#f9f9f9';
    contentDiv.style.padding = '1em';
    contentDiv.style.borderRadius = '8px';
    contentDiv.style.boxShadow = '0 1px 4px #0001';
    contentDiv.style.overflow = 'auto';
    contentDiv.style.display = 'block';
    contentDiv.innerHTML = html;
  } else {
    contentDiv.innerHTML = html;
  }

  popup.appendChild(contentDiv);
  document.body.appendChild(popup);
  popup.style.display = 'block';
}

// Test/Bulk radio logic
const testRadio = document.getElementById('test');
const bulkRadio = document.getElementById('bulk');
const testRecpTextarea = document.getElementById('test-recp');

function updateModeUI() {
  const testStatusBox = document.getElementById('test-status');
  const bulkStatusBox = document.getElementById('bulk-status');

  if (testRadio && testRadio.checked) {
    if (testRecpTextarea) testRecpTextarea.disabled = false;

    // Show test status box, hide bulk status box
    if (testStatusBox) testStatusBox.style.display = 'block';
    if (bulkStatusBox) bulkStatusBox.style.display = 'none';

    // Update live status for test mode
    updateLiveStatusForTestMode();
  } else if (bulkRadio && bulkRadio.checked) {
    if (testRecpTextarea) testRecpTextarea.disabled = true;

    // Show bulk status box, hide test status box
    if (testStatusBox) testStatusBox.style.display = 'none';
    if (bulkStatusBox) bulkStatusBox.style.display = 'block';

    // Update live status for bulk mode
    updateLiveStatusFromFileIds();
  }
}
if (testRadio) testRadio.addEventListener('change', updateModeUI);
if (bulkRadio) bulkRadio.addEventListener('change', updateModeUI);
window.addEventListener('DOMContentLoaded', function () {
  updateModeUI();

  // If no mode is selected, default to test mode and show test status box
  if (!testRadio.checked && !bulkRadio.checked) {
    testRadio.checked = true;
    updateModeUI();
  }
});

// Refresh test stats button
const refreshTestStatsBtn = document.getElementById('refresh-test-stats');
if (refreshTestStatsBtn) {
  refreshTestStatsBtn.addEventListener('click', refreshTestModeStats);
}

// Info popup
const infoBtn = document.getElementById('info');
if (infoBtn) {
  infoBtn.addEventListener('click', function () {
    showPopup('Info', `
      <b>Bulk Email Sender - How to Use</b><br><br>
      <ul>
        <li><b>1. Upload Recipients:</b> Upload a file (.csv, .txt, .xlsx, .xls, .json) containing email addresses. Only valid emails are counted. The total is shown in the status panel. <b>If you select Test mode, file upload is disabled.</b></li>
        <li><b>2. Configure SMTP:</b> Enter your SMTP server details (host, port, user, password). This is required to send emails.</li>
        <li><b>3. Email Configuration:</b>
          <ul>
            <li><b>Test or Bulk:</b> Choose <b>Test</b> to send to test recipients (entered below), or <b>Bulk</b> to use the uploaded file. <b>Switching between Test and Bulk is allowed at any time. Bulk progress is preserved if you pause to send a test email.</b></li>
            <li><b>Test Recipients:</b> (for Test mode) Enter one or more email addresses, separated by commas. <b>This field is disabled in Bulk mode.</b></li>
            <li><b>Limit:</b> Set how many emails to send in one batch. For example, if you upload 100 emails and set limit to 25, only the first 25 will be sent. Next batch will start from the next email.</li>
            <li><b>From Name/Email:</b> Set the sender's name and email address.</li>
            <li><b>Subject:</b> Enter the email subject.</li>
            <li><b>File IDs:</b> (Mandatory for Bulk) Specify which uploaded files to use for recipients. You can specify multiple file IDs separated by commas. File IDs are required for bulk campaigns.</li>
            <li><b>Custom Headers:</b> (Optional) Add custom email headers in format "Header-Name: value". One header per line. Example:
              <ul>
                <li>X-Campaign-ID: summer2024</li>
                <li>X-Priority: high</li>
                <li>List-Unsubscribe: &lt;mailto:unsubscribe@example.com&gt;</li>
              </ul>
            </li>
            <li><b>Message Type:</b> Choose <b>Plain</b> for plain text or <b>HTML</b> for HTML emails.</li>
            <li><b>Message/HTML:</b> Enter your email content. Use the Preview button to see how it will look.</li>
          </ul>
        </li>
                    <li><b>4. Send Email:</b> Click <b>Send Email</b> to start sending. The system will send emails in batches as per your limit. No duplicate emails will be sent. <b>File IDs are mandatory for bulk campaigns.</b></li>
        <li><b>5. Live Status:</b> Separate status boxes for each mode:
          <ul>
            <li><b>Test Mode Status Box:</b> Shows statistics for test recipients entered in the form (green theme)</li>
            <li><b>Bulk Mode Status Box:</b> Shows statistics for emails from selected file IDs (blue theme)</li>
            <li><b>Mode Switching:</b> Only the relevant status box is shown based on selected mode</li>
            <li><b>Total:</b> Total emails (test recipients or valid emails from files)</li>
            <li><b>Queue:</b> Emails currently being processed</li>
            <li><b>Limit:</b> The batch size you set</li>
            <li><b>Live Sending:</b> Number of emails being sent in the current batch</li>
            <li><b>Pending:</b> Emails left to send (decreases as emails are sent)</li>
            <li><b>Total Sent:</b> Emails sent successfully</li>
            <li><b>Total Failed:</b> Emails that failed to send</li>
          </ul>
        </li>
        <li><b>6. File Management:</b> 
          <ul>
            <li><b>File Storage:</b> All uploaded recipient files are stored on the server</li>
            <li><b>File Statistics:</b> Track total, valid, invalid, sent, failed, and pending emails for each file</li>
            <li><b>File IDs:</b> Each uploaded file gets a unique ID that you can copy and use in campaigns</li>
            <li><b>Download Options:</b> Download original file, sent emails, failed emails, or pending emails</li>
            <li><b>File Management:</b> Click "View Files" to see all uploaded files with detailed statistics</li>
            <li><b>Add to Form:</b> Use "Add to Form" button to easily add file IDs to your campaign</li>
            <li><b>Log Preservation:</b> Campaign logs are preserved even when files are deleted</li>
          </ul>
        </li>
        <li><b>7. Database Logs:</b> 
          <ul>
            <li><b>MongoDB Storage:</b> All email logs are automatically saved in MongoDB database</li>
            <li><b>Persistent Logs:</b> Logs remain available even after server restarts</li>
            <li><b>Separate Test Logs:</b> Test mode creates separate logs with "test-" prefix</li>
                    <li><b>Log Management:</b> Click "Download Log" to see all available logs separated by mode (Test/Bulk) and choose which to download</li>
            <li><b>Log Count:</b> Button shows number of available logs (e.g., "Download Log (5)")</li>
          </ul>
        </li>
        <li><b>8. Delete Log:</b>
          <ul>
                    <li><b>Individual Delete:</b> Delete specific session logs directly</li>
        <li><b>Delete All:</b> Clear all stored logs at once</li>
        <li><b>Separated Sections:</b> Test mode and bulk mode logs are shown in separate sections</li>
            <li><b>Permanent Action:</b> Deleted logs cannot be recovered - download important data first!</li>
            <li><b>Log Count:</b> Button shows number of available logs (e.g., "Delete Log (5)")</li>
          </ul>
        </li>
        <li><b>9. Error Handling:</b> All errors (upload, send, status, log) are shown in the error box below the status panel. No page reloads are needed.</li>
        <li><b>10. Info & Preview:</b> Use the Info button (this popup) for help, and the Preview button to see your message before sending.</li>
      </ul>
      <b>🆕 New Features:</b><br>
      - <b>Mandatory File IDs:</b> File IDs are now required for bulk campaigns - upload files first, then add their IDs to campaigns<br>
      - <b>Live Status Updates:</b> Live status updates automatically when file IDs are added or removed from the form<br>
      - <b>Separate Status Boxes:</b> Test and bulk modes have completely separate live status boxes<br>
      - <b>File ID System:</b> Each uploaded file gets a unique ID that can be copied and reused in campaigns<br>
      - <b>Multi-File Campaigns:</b> Combine recipients from multiple uploaded files in a single campaign<br>
      - <b>File Storage System:</b> All uploaded recipient files are stored on the server with detailed tracking<br>
      - <b>Advanced File Management:</b> View all uploaded files with comprehensive statistics and download options<br>
      - <b>Multiple Download Types:</b> Download original files, sent emails, failed emails, or pending emails<br>
      - <b>MongoDB Database:</b> All email logs are automatically saved in MongoDB database<br>
      - <b>Persistent Storage:</b> Logs persist across server restarts and are stored securely<br>
      - <b>Advanced Log Management:</b> View, download, and delete logs with pagination<br>
      - <b>Direct Delete:</b> Delete operations work directly without confirmations<br>
      - <b>Real-time Updates:</b> Logs are updated in real-time as emails are sent<br>
      - <b>Log Preservation:</b> Campaign logs are preserved even when recipient files are deleted<br>
      - <b>Separate Test Logs:</b> Test mode creates separate logs with "test-" prefix for easy identification<br><br>
      <b>Tips:</b><br>
      - Use batching (limit) to avoid SMTP rate limits.<br>
      - Always check the status and error box for feedback.<br>
      - <b>Download important logs before deleting them!</b><br>
      - For best results, use a reliable SMTP server.<br>
      - Logs are stored in MongoDB database - they won't be lost when you restart the server.<br><br><br>
    `);
  });
}

// File management
const viewFilesBtn = document.getElementById('view-files');
if (viewFilesBtn) {
  viewFilesBtn.addEventListener('click', function () {
    showFileManagementPopup();
  });
}

// Log download
const logBtn = document.getElementById('Download-log');
if (logBtn) {
  logBtn.addEventListener('click', function () {
    showLogSelectionPopup();
  });
}



// Show file management popup
async function showFileManagementPopup() {
  try {
    // Load files if not already loaded
    if (currentFiles.length === 0) {
      const data = await loadFiles();
      if (!data) return;
    }

    let popupContent = '<div style="margin-bottom: 15px;"><b>Uploaded Files Management:</b></div>';

    // Add upload file section at the top
    popupContent += `
      <div style="margin-bottom: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px; border: 1px solid #dee2e6;">
        <div style="font-weight: bold; margin-bottom: 10px; color: #495057;">
          <i class="fa-solid fa-cloud-arrow-up"></i> Upload Recipients (CSV, TXT, XLSX, XLS, JSON):
        </div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <input type="file" id="popup-file-input" accept=".csv, .txt, .xlsx, .xls, .json" 
                 style="flex: 1; padding: 8px; border: 1px solid #ced4da; border-radius: 4px; background: white;" />
          <button onclick="uploadFileFromPopup()" 
                  style="background: #28a745; color: white; border: none; padding: 10px 20px; border-radius: 4px; cursor: pointer; font-weight: bold; white-space: nowrap;">
            <i class="fa-solid fa-upload"></i> Upload
          </button>
        </div>
      </div>
    `;

    // Check if there are no files
    if (currentFiles.length === 0) {
      popupContent += '<div style="text-align: center; padding: 20px; color: #666;">No files uploaded yet. Upload a file to get started!</div>';
    } else {
      // Add pagination controls
      if (totalFilePages > 1) {
        popupContent += '<div style="margin-bottom: 15px; text-align: center;">';
        if (currentFilePage > 1) {
          popupContent += `<button onclick="changeFilePage(${currentFilePage - 1})" style="margin-right: 10px; padding: 5px 10px;">Previous</button>`;
        }
        popupContent += `<span>Page ${currentFilePage} of ${totalFilePages}</span>`;
        if (currentFilePage < totalFilePages) {
          popupContent += `<button onclick="changeFilePage(${currentFilePage + 1})" style="margin-left: 10px; padding: 5px 10px;">Next</button>`;
        }
        popupContent += '</div>';
      }


      popupContent += '<div style="margin-bottom: 15px; text-align: center;">';
      popupContent += '<button onclick="refreshFileManagement()" style="background: #007bff; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; margin-right: 10px;">';
      popupContent += '<i class="fa-solid fa-sync-alt"></i> Refresh Stats';
      popupContent += '</button>';
      popupContent += '<button onclick="deleteAllFiles()" style="background: #dc3545; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">';
      popupContent += '<i class="fa-solid fa-trash-alt"></i> Delete All Files';
      popupContent += '</button>';
      popupContent += '</div>';
    }

    popupContent += '<div style="max-height: 400px; overflow-y: auto;">';

    currentFiles.forEach((file) => {
      const date = new Date(file.uploadDate).toLocaleString();
      const status = file.status === 'uploaded' ? 'Uploaded' : file.status === 'processing' ? 'Processing' : file.status === 'completed' ? 'Completed' : 'Failed';
      const statusColor = file.status === 'uploaded' ? 'blue' : file.status === 'processing' ? 'orange' : file.status === 'completed' ? 'green' : 'red';

      const completionPercentage = file.validEmails > 0 ? Math.round(((file.sentEmails + file.failedEmails) / file.validEmails) * 100) : 0;
      const successRate = (file.sentEmails + file.failedEmails) > 0 ? Math.round((file.sentEmails / (file.sentEmails + file.failedEmails)) * 100) : 0;

      popupContent += `
        <div style="border: 1px solid #ddd; margin: 10px 0; padding: 15px; border-radius: 5px;">
          <div style="font-weight: bold; margin-bottom: 10px;">File: ${file.originalName}</div>
          <div style="font-size: 0.9em; color: #666; margin-bottom: 5px;">Uploaded: ${date}</div>
          
          <div style="margin-bottom: 10px; padding: 8px; background: #f8f9fa; border-radius: 4px; border: 1px solid #dee2e6;">
            <div style="font-weight: bold; margin-bottom: 5px; color: #495057;">File ID:</div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <code style="background: #e9ecef; padding: 4px 8px; border-radius: 3px; font-family: monospace; flex: 1; word-break: break-all;">${file.sessionId}</code>
              <button onclick="copyToClipboard('${file.sessionId}')" 
                      style="background: #007bff; color: white; border: none; padding: 6px 12px; border-radius: 3px; cursor: pointer; font-size: 0.8em; white-space: nowrap;">
                <i class="fa-solid fa-copy"></i> Copy
              </button>
        </div>
          </div>
          
          <div style="font-size: 0.9em; margin-bottom: 5px;">
            <strong>Statistics:</strong><br>
            • Total Emails: ${file.totalEmails}<br>
            • Valid Emails: ${file.validEmails}<br>
            • Invalid Emails: ${file.invalidEmails}<br>
            • Sent: ${file.sentEmails}<br>
            • Failed: ${file.failedEmails}<br>
            • Pending: ${file.pendingEmails}<br>
            • Completion: ${completionPercentage}%<br>
            • Success Rate: ${successRate}%
          </div>
          <div style="color: ${statusColor}; font-weight: bold; margin-bottom: 10px;">Status: ${status}</div>
          
          <div style="display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 10px;">
            <button onclick="downloadFile('${file.sessionId}', 'original')" 
                    style="background: #007bff; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid fa-download"></i> Original
            </button>
            <button onclick="downloadFile('${file.sessionId}', 'sent')" 
                    style="background: #28a745; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid fa-download"></i> Sent (${file.sentEmails})
            </button>
            <button onclick="downloadFile('${file.sessionId}', 'failed')" 
                    style="background: #dc3545; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid fa-download"></i> Failed (${file.failedEmails})
            </button>
            <button onclick="downloadFile('${file.sessionId}', 'pending')" 
                    style="background: #ffc107; color: black; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid fa-download"></i> Pending (${file.pendingEmails})
            </button>
            <button onclick="addFileIdToForm('${file.sessionId}')" 
                    style="background: #6f42c1; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid fa-plus"></i> Add to Form
            </button>
          </div>
          
          <button onclick="deleteFile('${file.sessionId}')" 
                  style="background: #dc3545; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
            <i class="fa-solid fa-trash"></i> Delete File
          </button>
      </div>
    `;
    });

    popupContent += '</div>';

    showPopup('File Management', popupContent);

    // Start auto-refresh for file management
    startFileManagementAutoRefresh();
  } catch (error) {
    showError('Failed to load files: ' + error.message);
  }
}

// Change file page
async function changeFilePage(page) {
  await loadFiles(page);
  showFileManagementPopup();
}

// Refresh file management popup
async function refreshFileManagement() {
  try {
    await loadFiles(currentFilePage);
    showFileManagementPopup();
  } catch (error) {
    console.error('Error refreshing file management:', error);
  }
}

// Auto-refresh file management popup
let fileManagementRefreshInterval = null;

function startFileManagementAutoRefresh() {
  if (fileManagementRefreshInterval) {
    clearInterval(fileManagementRefreshInterval);
  }
  fileManagementRefreshInterval = setInterval(async () => {
    // Only refresh if the popup is open
    const popup = document.getElementById('custom-popup');
    if (popup && popup.querySelector('div[style*="File Management"]')) {
      await refreshFileManagement();
    }
  }, 5000); // Refresh every 5 seconds
}

function stopFileManagementAutoRefresh() {
  if (fileManagementRefreshInterval) {
    clearInterval(fileManagementRefreshInterval);
    fileManagementRefreshInterval = null;
  }
}

// Upload file from popup
async function uploadFileFromPopup() {
  const fileInput = document.getElementById('popup-file-input');

  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    showError('⚠️ Please select a file to upload');
    return;
  }

  const file = fileInput.files[0];

  // Validate file type
  const allowedExtensions = ['.csv', '.txt', '.xlsx', '.xls', '.json'];
  const fileName = file.name.toLowerCase();
  const isValidType = allowedExtensions.some(ext => fileName.endsWith(ext));

  if (!isValidType) {
    showError('⚠️ Invalid file type. Please upload CSV, TXT, XLSX, XLS, or JSON files only');
    return;
  }

  try {
    // Show uploading message
    showError('⏳ Uploading file...');

    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch('/recipients', {
      method: 'POST',
      body: formData
    });

    let data;
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      showError(data.error || '❌ File upload failed');
      return;
    }

    if (data.total !== undefined) {
      // Show success message with file ID
      showError(`✅ File uploaded successfully! File ID: ${data.sessionId} | Total: ${data.total} | Valid: ${data.valid} | Invalid: ${data.invalid}`);

      // Clear the file input
      fileInput.value = '';

      // Reload files to show the new upload
      await loadFiles(1); // Go to first page to see the new file

      // Refresh the popup to show the updated list
      await refreshFileManagement();
    }
  } catch (error) {
    console.error('Error uploading file:', error);
    showError('❌ Failed to upload file: ' + error.message);
  }
}

// Download file
async function downloadFile(sessionId, type) {
  try {
    const response = await fetch(`/files/${sessionId}/${type}`);
    if (!response.ok) {
      throw new Error('Failed to download file');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;

    // Try to extract filename from Content-Disposition header
    let filename = '';
    const disposition = response.headers.get('content-disposition');
    if (disposition && disposition.indexOf('attachment') !== -1) {
      const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
      const matches = filenameRegex.exec(disposition);
      if (matches != null && matches[1]) {
        filename = matches[1].replace(/['"]/g, '');
      }
    }

    if (!filename) {
      switch (type) {
        case 'original':
          filename = `original-${sessionId}.csv`;
          break;
        case 'sent':
          filename = `sent-emails-${sessionId}.csv`;
          break;
        case 'failed':
          filename = `failed-emails-${sessionId}.csv`;
          break;
        case 'pending':
          filename = `pending-emails-${sessionId}.csv`;
          break;
      }
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    showError('');
  } catch (error) {
    showError('Download failed: ' + error.message);
  }
}

// Copy to clipboard function
function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    // Use the modern clipboard API
    navigator.clipboard.writeText(text).then(() => {
      showError('✅ File ID copied to clipboard!');
    }).catch(err => {
      console.error('Failed to copy: ', err);
      fallbackCopyToClipboard(text);
    });
  } else {
    // Fallback for older browsers
    fallbackCopyToClipboard(text);
  }
}

// Fallback copy function
function fallbackCopyToClipboard(text) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.left = '-999999px';
  textArea.style.top = '-999999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  try {
    document.execCommand('copy');
    showError('✅ File ID copied to clipboard!');
  } catch (err) {
    console.error('Fallback copy failed: ', err);
    showError('❌ Failed to copy File ID. Please copy manually: ' + text);
  }

  document.body.removeChild(textArea);
}

// Update live status for test mode
async function updateLiveStatusForTestMode() {
  const testRecpField = document.getElementById('test-recp');
  if (!testRecpField) return;

  const testRecipients = testRecpField.value.trim();
  if (!testRecipients) {
    // Clear live status if no test recipients
    document.getElementById('test-sent').textContent = '0';
    document.getElementById('test-failed').textContent = '0';

    // Clear sessionId for status polling
    sessionId = null;
    return;
  }

  try {
    // Parse test recipients
    const recipientArray = testRecipients.split(',').map(email => email.trim()).filter(email => email);

    if (recipientArray.length === 0) {
      showError('⚠️ No valid test recipients found');
      return;
    }

    // Update live status for test mode - only show sent and failed counts for current campaign
    document.getElementById('test-sent').textContent = '0'; // No emails sent yet
    document.getElementById('test-failed').textContent = '0'; // No emails failed yet

    // Clear sessionId for test mode (will be set when campaign starts)
    sessionId = null;

    showError(`✅ Test mode live status updated! Total test recipients: ${recipientArray.length}`);

  } catch (error) {
    console.error('Error updating test mode live status:', error);
    showError('❌ Failed to update test mode live status: ' + error.message);
  }
}

// Refresh test mode stats for current campaign only
async function refreshTestModeStats() {
  try {
    // Only refresh if we have a current sessionId for test mode
    if (!sessionId || !sessionId.startsWith('test-')) {
      showError('⚠️ No active test campaign to refresh');
      return;
    }

    // Get the current test campaign log from MongoDB
    const response = await fetch(`/status?sessionId=${sessionId}`);
    if (!response.ok) {
      throw new Error('Failed to fetch current test campaign status');
    }

    const data = await response.json();

    // Update the test mode status display with current campaign data only
    document.getElementById('test-sent').textContent = data.sent || 0;
    document.getElementById('test-failed').textContent = data.failed || 0;

    showError(`✅ Test mode stats refreshed! Current campaign - Sent: ${data.sent || 0}, Failed: ${data.failed || 0}`);

  } catch (error) {
    console.error('Error refreshing test mode stats:', error);
    showError('❌ Failed to refresh test mode stats: ' + error.message);
  }
}

// Update live status from file IDs
async function updateLiveStatusFromFileIds() {
  const fileIdsField = document.getElementById('file-ids');
  if (!fileIdsField) return;

  const fileIds = fileIdsField.value.trim();
  if (!fileIds) {
    // Clear live status if no file IDs
    document.getElementById('bulk-total').textContent = '0';
    document.getElementById('bulk-queue').textContent = '0';
    document.getElementById('bulk-total-sending').textContent = '0';
    document.getElementById('bulk-pending').textContent = '0';
    document.getElementById('bulk-sent').textContent = '0';
    document.getElementById('bulk-failed').textContent = '0';

    // Clear sessionId for status polling
    sessionId = null;
    return;
  }

  try {
    // Get file IDs array
    const fileIdArray = fileIds.split(',').map(id => id.trim()).filter(id => id);

    // Fetch file statistics for all file IDs
    const response = await fetch('/files-stats');
    if (!response.ok) {
      throw new Error('Failed to fetch file statistics');
    }

    const stats = await response.json();

    // Get specific files data
    const filesResponse = await fetch('/files?limit=1000'); // Get all files
    if (!filesResponse.ok) {
      throw new Error('Failed to fetch files');
    }

    const filesData = await filesResponse.json();
    const selectedFiles = filesData.files.filter(file => fileIdArray.includes(file.sessionId));

    if (selectedFiles.length === 0) {
      showError('⚠️ No valid files found with the specified File IDs');
      return;
    }

    // Calculate totals from selected files
    const totalValidEmails = selectedFiles.reduce((sum, file) => sum + file.validEmails, 0);
    const totalSentEmails = selectedFiles.reduce((sum, file) => sum + file.sentEmails, 0);
    const totalFailedEmails = selectedFiles.reduce((sum, file) => sum + file.failedEmails, 0);
    const totalPendingEmails = selectedFiles.reduce((sum, file) => sum + file.pendingEmails, 0);

    // Update live status
    document.getElementById('bulk-total').textContent = totalValidEmails;
    document.getElementById('bulk-queue').textContent = '0'; // Queue is always 0 for file-based campaigns
    document.getElementById('bulk-total-sending').textContent = '0'; // No active sending until campaign starts
    document.getElementById('bulk-pending').textContent = totalPendingEmails; // Use actual pending count from files
    document.getElementById('bulk-sent').textContent = totalSentEmails;
    document.getElementById('bulk-failed').textContent = totalFailedEmails;

    // Store selected file IDs for campaign
    window.selectedFileIds = fileIdArray;

    // Set sessionId to the first file ID for status polling
    if (fileIdArray.length > 0) {
      sessionId = fileIdArray[0];
    }

    showError(`✅ Live status updated! Files: ${selectedFiles.length}, Total: ${totalValidEmails}, Sent: ${totalSentEmails}, Failed: ${totalFailedEmails}, Pending: ${totalPendingEmails}`);

  } catch (error) {
    console.error('Error updating live status:', error);
    showError('❌ Failed to update live status: ' + error.message);
  }
}

// Add file ID to form
function addFileIdToForm(fileId) {
  const fileIdsField = document.getElementById('file-ids');
  if (fileIdsField) {
    const currentValue = fileIdsField.value.trim();
    if (currentValue) {
      // Check if file ID is already in the list
      const fileIds = currentValue.split(',').map(id => id.trim());
      if (!fileIds.includes(fileId)) {
        fileIdsField.value = currentValue + ', ' + fileId;
      } else {
        showError('⚠️ File ID already added to form');
        return;
      }
    } else {
      fileIdsField.value = fileId;
    }

    showError(`✅ File ID "${fileId}" added to form`);

    // Update live status with the new file ID
    updateLiveStatusFromFileIds();

    // Close popup
    const popup = document.getElementById('custom-popup');
    if (popup) popup.remove();
  }
}

// Delete file
async function deleteFile(sessionId) {
  const file = currentFiles.find(f => f.sessionId === sessionId);
  const fileName = file ? file.originalName : sessionId;

  const warningMessage = `⚠️ DELETE FILE WARNING ⚠️

🚨 PERMANENT ACTION: This recipient file will be deleted!

📋 File Details:
• File Name: ${fileName}
• Session ID: ${sessionId}
• Total Emails: ${file ? file.totalEmails : 0}
• Sent: ${file ? file.sentEmails : 0}
• Failed: ${file ? file.failedEmails : 0}
• Pending: ${file ? file.pendingEmails : 0}

💡 NOTE: Campaign logs will be preserved for history

❓ Do you want to delete this file permanently?`;

  const confirmed = confirm(warningMessage);

  if (confirmed) {
    try {
      const response = await fetch(`/files/${sessionId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Failed to delete file');
      }

      showError(`✅ File ${fileName} deleted successfully. Campaign logs are preserved.`);

      // Reload files
      await loadFiles(currentFilePage);

      // Close popup
      const popup = document.getElementById('custom-popup');
      if (popup) popup.remove();
    } catch (error) {
      showError('Delete failed: ' + error.message);
    }
  } else {
    showError('Delete operation cancelled.');
  }
}

// Delete all files
async function deleteAllFiles() {
  console.log('🗑️ Delete All Files button clicked');
  try {
    // Fetch all files statistics from server (not just current page)
    console.log('📊 Fetching file statistics...');
    const statsResponse = await fetch('/files-stats');
    if (!statsResponse.ok) {
      throw new Error('Failed to fetch file statistics');
    }

    const stats = await statsResponse.json();

    if (stats.totalFiles === 0) {
      showError('⚠️ No files to delete');
      return;
    }

    const totalFiles = stats.totalFiles;
    const totalEmails = stats.totalEmails;
    const totalSent = stats.totalSent;
    const totalFailed = stats.totalFailed;
    const totalPending = stats.totalPending;

    const warningMessage = `⚠️⚠️⚠️ DELETE ALL FILES WARNING ⚠️⚠️⚠️

🚨 PERMANENT ACTION: ALL recipient files will be deleted!

📊 Summary:
• Total Files: ${totalFiles}
• Total Emails: ${totalEmails}
• Sent: ${totalSent}
• Failed: ${totalFailed}
• Pending: ${totalPending}

💡 NOTE: Campaign logs will be preserved for history

⚠️ THIS CANNOT BE UNDONE!

❓ Are you absolutely sure you want to delete ALL ${totalFiles} files permanently?`;

    const confirmed = confirm(warningMessage);

    if (confirmed) {
      // Second confirmation for safety
      const doubleConfirm = confirm(`⚠️ FINAL CONFIRMATION ⚠️\n\nYou are about to delete ${totalFiles} files permanently.\n\nThis is your last chance to cancel.\n\nProceed with deletion?`);

      if (doubleConfirm) {
        try {
          showError('⏳ Deleting all files...');

          const response = await fetch('/files/delete-all', {
            method: 'DELETE'
          });

          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Failed to delete all files');
          }

          const data = await response.json();
          console.log('✅ Delete response:', data);
          showError(`✅ Successfully deleted ${data.deletedCount} files. Campaign logs are preserved.`);

          // Stop auto-refresh to prevent reloading old data
          stopFileManagementAutoRefresh();

          // Wait a moment for database to fully commit
          await new Promise(resolve => setTimeout(resolve, 500));

          // Reload files (should be empty now)
          await loadFiles(1);

          // Close popup
          const popup = document.getElementById('custom-popup');
          if (popup) popup.remove();
        } catch (error) {
          showError('❌ Delete all failed: ' + error.message);
        }
      } else {
        showError('Delete all operation cancelled.');
      }
    } else {
      showError('Delete all operation cancelled.');
    }
  } catch (error) {
    showError('❌ Failed to fetch file statistics: ' + error.message);
  }
}

// Show log selection popup
async function showLogSelectionPopup() {
  try {
    // Load logs if not already loaded
    if (currentLogs.length === 0) {
      const data = await loadLogs();
      if (!data) return;
    }

    if (currentLogs.length === 0) {
      showError('No logs available in database.');
      return;
    }

    let popupContent = '<div style="margin-bottom: 15px;"><b>Select a log to download:</b></div>';

    // Add refresh button
    popupContent += '<div style="margin-bottom: 15px; text-align: center;">';
    popupContent += '<button onclick="refreshLogPopup()" style="background: #007bff; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; margin-right: 10px;">';
    popupContent += '<i class="fa-solid fa-sync-alt"></i> Refresh Stats';
    popupContent += '</button>';
    popupContent += '</div>';

    // Add pagination controls
    if (totalPages > 1) {
      popupContent += '<div style="margin-bottom: 15px; text-align: center;">';
      if (currentPage > 1) {
        popupContent += `<button onclick="changeLogPage(${currentPage - 1})" style="margin-right: 10px; padding: 5px 10px;">Previous</button>`;
      }
      popupContent += `<span>Page ${currentPage} of ${totalPages}</span>`;
      if (currentPage < totalPages) {
        popupContent += `<button onclick="changeLogPage(${currentPage + 1})" style="margin-left: 10px; padding: 5px 10px;">Next</button>`;
      }
      popupContent += '</div>';
    }

    // Separate test mode and bulk mode logs
    const testLogs = currentLogs.filter(log => log.sessionId.startsWith('test-'));
    const bulkLogs = currentLogs.filter(log => !log.sessionId.startsWith('test-'));

    // Create side-by-side layout
    popupContent += '<div style="display: flex; gap: 20px; margin-bottom: 20px;">';

    // Test Mode Section (Left Column)
    popupContent += '<div style="flex: 1;">';
    if (testLogs.length > 0) {
      popupContent += '<div style="background: #e8f5e8; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #28a745;">';
      popupContent += '<h3 style="margin: 0; color: #28a745;"><i class="fa-solid fa-flask"></i> Test Mode Logs</h3>';
      popupContent += '</div>';

      testLogs.forEach((log) => {
        const date = new Date(log.createdAt).toLocaleString();
        const status = log.status === 'in_progress' ? 'In Progress' : log.status === 'completed' ? 'Completed' : 'Failed';
        const statusColor = log.status === 'in_progress' ? 'orange' : log.status === 'completed' ? 'green' : 'red';

        popupContent += `
          <div style="border: 1px solid #ddd; margin: 5px 0; padding: 10px; border-radius: 5px; cursor: pointer; background: #f8fff9;" 
               onclick="downloadSelectedLog('${log.sessionId}')">
            <div style="font-weight: bold;">Session: ${log.sessionId}</div>
            <div style="font-size: 0.9em; color: #666;">Date: ${date}</div>
            <div style="font-size: 0.9em;">
              Subject: ${log.subject || 'N/A'}
            </div>
            <div style="font-size: 0.9em;">
              Total: ${log.totalRecipients} | Sent: ${log.sentCount} | Failed: ${log.failedCount} | Pending: ${log.pendingCount}
            </div>
            <div style="color: ${statusColor}; font-weight: bold;">Status: ${status}</div>
          </div>
        `;
      });
    } else {
      popupContent += '<div style="background: #e8f5e8; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #28a745;">';
      popupContent += '<h3 style="margin: 0; color: #28a745;"><i class="fa-solid fa-flask"></i> Test Mode Logs (0)</h3>';
      popupContent += '</div>';
      popupContent += '<div style="border: 1px solid #ddd; margin: 5px 0; padding: 20px; border-radius: 5px; background: #f8fff9; text-align: center; color: #666;">';
      popupContent += '<i class="fa-solid fa-inbox"></i> No test logs available';
      popupContent += '</div>';
    }
    popupContent += '</div>';

    // Bulk Mode Section (Right Column)
    popupContent += '<div style="flex: 1;">';
    if (bulkLogs.length > 0) {
      popupContent += '<div style="background: #e8f2ff; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #007bff;">';
      popupContent += '<h3 style="margin: 0; color: #007bff;"><i class="fa-solid fa-chart-line"></i> Bulk Mode Logs</h3>';
      popupContent += '</div>';

      bulkLogs.forEach((log) => {
        const date = new Date(log.createdAt).toLocaleString();
        const status = log.status === 'in_progress' ? 'In Progress' : log.status === 'completed' ? 'Completed' : 'Failed';
        const statusColor = log.status === 'in_progress' ? 'orange' : log.status === 'completed' ? 'green' : 'red';

        popupContent += `
          <div style="border: 1px solid #ddd; margin: 5px 0; padding: 10px; border-radius: 5px; cursor: pointer; background: #f8fbff;" 
               onclick="downloadSelectedLog('${log.sessionId}')">
            <div style="font-weight: bold;">Session: ${log.sessionId}</div>
            <div style="font-size: 0.9em; color: #666;">Date: ${date}</div>
            <div style="font-size: 0.9em;">
              Subject: ${log.subject || 'N/A'}
            </div>
            <div style="font-size: 0.9em;">
              Total: ${log.totalRecipients} | Sent: ${log.sentCount} | Failed: ${log.failedCount} | Pending: ${log.pendingCount}
            </div>
            <div style="color: ${statusColor}; font-weight: bold;">Status: ${status}</div>
          </div>
        `;
      });
    } else {
      popupContent += '<div style="background: #e8f2ff; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #007bff;">';
      popupContent += '<h3 style="margin: 0; color: #007bff;"><i class="fa-solid fa-chart-line"></i> Bulk Mode Logs (0)</h3>';
      popupContent += '</div>';
      popupContent += '<div style="border: 1px solid #ddd; margin: 5px 0; padding: 20px; border-radius: 5px; background: #f8fbff; text-align: center; color: #666;">';
      popupContent += '<i class="fa-solid fa-inbox"></i> No bulk logs available';
      popupContent += '</div>';
    }
    popupContent += '</div>';

    popupContent += '</div>';

    popupContent += '</div>';

    showPopup('Download Log', popupContent);

    // Start auto-refresh for log popup
    startLogPopupAutoRefresh();
  } catch (error) {
    showError('Failed to load logs: ' + error.message);
  }
}

// Change log page
async function changeLogPage(page) {
  await loadLogs(page);
  showLogSelectionPopup();
}

// Refresh log popup
async function refreshLogPopup() {
  try {
    await loadLogs(currentPage);
    showLogSelectionPopup();
  } catch (error) {
    console.error('Error refreshing log popup:', error);
  }
}

// Auto-refresh log popup
let logPopupRefreshInterval = null;

function startLogPopupAutoRefresh() {
  if (logPopupRefreshInterval) {
    clearInterval(logPopupRefreshInterval);
  }
  logPopupRefreshInterval = setInterval(async () => {
    // Only refresh if the log popup is open
    const popup = document.getElementById('custom-popup');
    if (popup && popup.querySelector('div[style*="Select a log to download"]')) {
      await refreshLogPopup();
    }
  }, 5000); // Refresh every 5 seconds
}

function stopLogPopupAutoRefresh() {
  if (logPopupRefreshInterval) {
    clearInterval(logPopupRefreshInterval);
    logPopupRefreshInterval = null;
  }
}

// Download selected log
async function downloadSelectedLog(sessionId) {
  try {
    const response = await fetch(`/logs/${sessionId}/download`);
    if (!response.ok) {
      throw new Error('Failed to download log');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = `emaillog-${sessionId}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    showError('');

    // Close popup
    const popup = document.getElementById('custom-popup');
    if (popup) popup.remove();
  } catch (error) {
    showError('Log download failed: ' + error.message);
  }
}

// Delete log functionality
const deleteBtn = document.getElementById('delete-log');
if (deleteBtn) {
  deleteBtn.addEventListener('click', function () {
    showDeleteLogPopup();
  });
}

// Show delete log popup
async function showDeleteLogPopup() {
  try {
    // Load logs if not already loaded
    if (currentLogs.length === 0) {
      const data = await loadLogs();
      if (!data) return;
    }

    let popupContent = '<div style="margin-bottom: 15px;"><b>Select logs to delete:</b></div>';

    // Add pagination controls
    if (totalPages > 1) {
      popupContent += '<div style="margin-bottom: 15px; text-align: center;">';
      if (currentPage > 1) {
        popupContent += `<button onclick="changeDeletePage(${currentPage - 1})" style="margin-right: 10px; padding: 5px 10px;">Previous</button>`;
      }
      popupContent += `<span>Page ${currentPage} of ${totalPages}</span>`;
      if (currentPage < totalPages) {
        popupContent += `<button onclick="changeDeletePage(${currentPage + 1})" style="margin-left: 10px; padding: 5px 10px;">Next</button>`;
      }
      popupContent += '</div>';
    }

    // Separate test mode and bulk mode logs
    const testLogs = currentLogs.filter(log => log.sessionId.startsWith('test-'));
    const bulkLogs = currentLogs.filter(log => !log.sessionId.startsWith('test-'));

    // Create side-by-side layout
    popupContent += '<div style="display: flex; gap: 20px; margin-bottom: 20px;">';

    // Test Mode Section (Left Column)
    popupContent += '<div style="flex: 1;">';
    if (testLogs.length > 0) {
      popupContent += '<div style="background: #e8f5e8; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #28a745;">';
      popupContent += '<h3 style="margin: 0; color: #28a745;"><i class="fa-solid fa-flask"></i> Test Mode Logs</h3>';
      popupContent += '</div>';

      testLogs.forEach((log) => {
        const date = new Date(log.createdAt).toLocaleString();
        const status = log.status === 'in_progress' ? 'In Progress' : log.status === 'completed' ? 'Completed' : 'Failed';
        const statusColor = log.status === 'in_progress' ? 'orange' : log.status === 'completed' ? 'green' : 'red';

        popupContent += `
          <div style="border: 1px solid #ddd; margin: 5px 0; padding: 10px; border-radius: 5px; background: #f8fff9;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div style="flex: 1;">
                <div style="font-weight: bold;">Session: ${log.sessionId}</div>
                <div style="font-size: 0.9em; color: #666;">Date: ${date}</div>
                <div style="font-size: 0.9em;">
                  Subject: ${log.subject || 'N/A'}
                </div>
                <div style="font-size: 0.9em;">
                  Total: ${log.totalRecipients} | Sent: ${log.sentCount} | Failed: ${log.failedCount} | Pending: ${log.pendingCount}
                </div>
                <div style="color: ${statusColor}; font-weight: bold;">Status: ${status}</div>
              </div>
              <button onclick="deleteSelectedLog('${log.sessionId}')" 
                      style="background: #dc3545; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; margin-left: 10px;">
                <i class="fa-solid fa-trash"></i> Delete
              </button>
            </div>
          </div>
        `;
      });
    } else {
      popupContent += '<div style="background: #e8f5e8; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #28a745;">';
      popupContent += '<h3 style="margin: 0; color: #28a745;"><i class="fa-solid fa-flask"></i> Test Mode Logs (0)</h3>';
      popupContent += '</div>';
      popupContent += '<div style="border: 1px solid #ddd; margin: 5px 0; padding: 20px; border-radius: 5px; background: #f8fff9; text-align: center; color: #666;">';
      popupContent += '<i class="fa-solid fa-inbox"></i> No test logs available';
      popupContent += '</div>';
    }
    popupContent += '</div>';

    // Bulk Mode Section (Right Column)
    popupContent += '<div style="flex: 1;">';
    if (bulkLogs.length > 0) {
      popupContent += '<div style="background: #e8f2ff; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #007bff;">';
      popupContent += '<h3 style="margin: 0; color: #007bff;"><i class="fa-solid fa-chart-line"></i> Bulk Mode Logs</h3>';
      popupContent += '</div>';

      bulkLogs.forEach((log) => {
        const date = new Date(log.createdAt).toLocaleString();
        const status = log.status === 'in_progress' ? 'In Progress' : log.status === 'completed' ? 'Completed' : 'Failed';
        const statusColor = log.status === 'in_progress' ? 'orange' : log.status === 'completed' ? 'green' : 'red';

        popupContent += `
          <div style="border: 1px solid #ddd; margin: 5px 0; padding: 10px; border-radius: 5px; background: #f8fbff;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div style="flex: 1;">
            <div style="font-weight: bold;">Session: ${log.sessionId}</div>
            <div style="font-size: 0.9em; color: #666;">Date: ${date}</div>
            <div style="font-size: 0.9em;">
                  Subject: ${log.subject || 'N/A'}
                </div>
                <div style="font-size: 0.9em;">
                  Total: ${log.totalRecipients} | Sent: ${log.sentCount} | Failed: ${log.failedCount} | Pending: ${log.pendingCount}
            </div>
            <div style="color: ${statusColor}; font-weight: bold;">Status: ${status}</div>
          </div>
          <button onclick="deleteSelectedLog('${log.sessionId}')" 
                  style="background: #dc3545; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; margin-left: 10px;">
            <i class="fa-solid fa-trash"></i> Delete
          </button>
        </div>
      </div>
    `;
      });
    } else {
      popupContent += '<div style="background: #e8f2ff; padding: 10px; border-radius: 5px; margin-bottom: 10px; border-left: 4px solid #007bff;">';
      popupContent += '<h3 style="margin: 0; color: #007bff;"><i class="fa-solid fa-chart-line"></i> Bulk Mode Logs (0)</h3>';
      popupContent += '</div>';
      popupContent += '<div style="border: 1px solid #ddd; margin: 5px 0; padding: 20px; border-radius: 5px; background: #f8fbff; text-align: center; color: #666;">';
      popupContent += '<i class="fa-solid fa-inbox"></i> No bulk logs available';
      popupContent += '</div>';
    }
    popupContent += '</div>';

    popupContent += '</div>';

    popupContent += '</div>';
    popupContent += '<div style="margin-top: 15px; text-align: center;">';
    popupContent += '<button onclick="deleteAllLogs()" style="background: #dc3545; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">';
    popupContent += '<i class="fa-solid fa-trash"></i> Delete All Logs';
    popupContent += '</button>';
    popupContent += '</div>';

    showPopup('Delete Logs', popupContent);
  } catch (error) {
    showError('Failed to load logs: ' + error.message);
  }
}

// Change delete page
async function changeDeletePage(page) {
  await loadLogs(page);
  showDeleteLogPopup();
}

// Delete selected log
async function deleteSelectedLog(sessionId) {
  try {
    const response = await fetch(`/logs/${sessionId}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      throw new Error('Failed to delete log');
    }

    showError(`✅ Log for session ${sessionId} deleted successfully.`);

    // Reload logs
    await loadLogs(currentPage);

    // Close popup
    const popup = document.getElementById('custom-popup');
    if (popup) popup.remove();
  } catch (error) {
    showError('Delete failed: ' + error.message);
  }
}

// Delete all logs
async function deleteAllLogs() {
  try {
    const response = await fetch('/logs', {
      method: 'DELETE'
    });

    if (!response.ok) {
      throw new Error('Failed to delete all logs');
    }

    const result = await response.json();
    showError(`✅ ${result.message}`);

    // Reload logs
    await loadLogs(1);

    // Close popup
    const popup = document.getElementById('custom-popup');
    if (popup) popup.remove();
  } catch (error) {
    showError('Delete all failed: ' + error.message);
  }
}

// SMTP password eye toggle
window.addEventListener('DOMContentLoaded', function () {
  const passInput = document.getElementById('smtp-pass');
  const toggleBtn = document.getElementById('toggle-smtp-pass');
  const eyeIcon = document.getElementById('smtp-pass-eye');
  if (passInput && toggleBtn && eyeIcon) {
    toggleBtn.addEventListener('click', function () {
      if (passInput.type === 'password') {
        passInput.type = 'text';
        eyeIcon.classList.remove('fa-eye');
        eyeIcon.classList.add('fa-eye-slash');
      } else {
        passInput.type = 'password';
        eyeIcon.classList.remove('fa-eye-slash');
        eyeIcon.classList.add('fa-eye');
      }
    });
  }

  // Add event listener for file IDs field
  const fileIdsField = document.getElementById('file-ids');
  if (fileIdsField) {
    // Debounce function to avoid too many API calls
    let debounceTimer;
    fileIdsField.addEventListener('input', function () {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        updateLiveStatusFromFileIds();
      }, 500); // Wait 500ms after user stops typing
    });

    // Also update on blur (when user leaves the field)
    fileIdsField.addEventListener('blur', function () {
      clearTimeout(debounceTimer);
      updateLiveStatusFromFileIds();
    });
  }

  // Add event listener for test recipients field
  const testRecpField = document.getElementById('test-recp');
  if (testRecpField) {
    // Debounce function to avoid too many API calls
    let testDebounceTimer;
    testRecpField.addEventListener('input', function () {
      clearTimeout(testDebounceTimer);
      testDebounceTimer = setTimeout(() => {
        updateLiveStatusForTestMode();
      }, 500); // Wait 500ms after user stops typing
    });

    // Also update on blur (when user leaves the field)
    testRecpField.addEventListener('blur', function () {
      clearTimeout(testDebounceTimer);
      updateLiveStatusForTestMode();
    });
  }

  // Load initial logs
  loadLogs();
});