// IMAP Email Checker - Frontend Logic
// Manages IMAP credentials, test email accounts, and inbox/spam verification

// State management
let imapCredentials = {
    host: '',
    port: 993,
    ssl: true
};

let testEmailAccounts = [];
let selectedEmails = []; // Changed to array for multi-select
let autoImapTestEnabled = false;
let currentTestType = 'manual'; // 'auto' or 'manual'

// Load saved data from localStorage
function loadImapData() {
    const savedCreds = localStorage.getItem('imapCredentials');
    const savedEmails = localStorage.getItem('testEmailAccounts');

    if (savedCreds) {
        imapCredentials = JSON.parse(savedCreds);
        document.getElementById('imap-host').value = imapCredentials.host || '';
        document.getElementById('imap-port').value = imapCredentials.port || 993;
        document.getElementById('imap-ssl').checked = imapCredentials.ssl !== false;
    }

    if (savedEmails) {
        testEmailAccounts = JSON.parse(savedEmails);
        renderEmailList();
    }
}

// Save IMAP credentials
document.getElementById('save-imap-credentials')?.addEventListener('click', function () {
    const host = document.getElementById('imap-host').value.trim();
    const port = parseInt(document.getElementById('imap-port').value) || 993;
    const ssl = document.getElementById('imap-ssl').checked;

    if (!host) {
        showError('⚠️ Please enter IMAP host');
        return;
    }

    imapCredentials = { host, port, ssl };
    localStorage.setItem('imapCredentials', JSON.stringify(imapCredentials));
    showError('✅ IMAP credentials saved successfully!');
});

// Toggle password visibility for test email password
document.getElementById('toggle-test-email-pass')?.addEventListener('click', function () {
    const passInput = document.getElementById('test-email-password');
    const eyeIcon = document.getElementById('test-email-pass-eye');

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

// Add test email account
document.getElementById('add-test-email')?.addEventListener('click', function () {
    const email = document.getElementById('test-email').value.trim();
    const password = document.getElementById('test-email-password').value.trim();

    if (!email || !password) {
        showError('⚠️ Please enter both email and app password');
        return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showError('⚠️ Please enter a valid email address');
        return;
    }

    // Check if email already exists
    if (testEmailAccounts.some(acc => acc.email === email)) {
        showError('⚠️ This email account is already added');
        return;
    }

    // Add email account
    testEmailAccounts.push({
        email: email,
        password: password,
        addedAt: new Date().toISOString()
    });

    // Save to localStorage
    localStorage.setItem('testEmailAccounts', JSON.stringify(testEmailAccounts));

    // Clear inputs
    document.getElementById('test-email').value = '';
    document.getElementById('test-email-password').value = '';

    // Render list
    renderEmailList();

    showError(`✅ Email account ${email} added successfully!`);
});

// Render email list
function renderEmailList() {
    const listContainer = document.getElementById('test-emails-list');

    if (testEmailAccounts.length === 0) {
        listContainer.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">No email accounts added yet</p>';
        return;
    }

    let html = '<div style="display: flex; flex-direction: column; gap: 10px;">';

    testEmailAccounts.forEach((account, index) => {
        const isSelected = selectedEmails.includes(account.email);
        const domain = account.email.split('@')[1];

        html += `
      <div style="border: 1px solid ${isSelected ? '#007bff' : '#ddd'}; padding: 10px; border-radius: 4px; background: ${isSelected ? '#e7f3ff' : '#fff'};">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="flex: 1;">
            <div style="font-weight: bold; color: #495057;">${account.email}</div>
            <div style="font-size: 0.8em; color: #666;">Added: ${new Date(account.addedAt).toLocaleString()}</div>
          </div>
          <div style="display: flex; gap: 5px;">
            <button onclick="toggleSelectEmail('${account.email}')" 
                    style="background: ${isSelected ? '#28a745' : '#007bff'}; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid ${isSelected ? 'fa-check-circle' : 'fa-circle'}"></i> ${isSelected ? 'Selected' : 'Select'}
            </button>
            <button onclick="deleteEmail(${index})" 
                    style="background: #dc3545; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer; font-size: 0.8em;">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </div>
      </div>
    `;
    });

    html += '</div>';
    listContainer.innerHTML = html;
}

// Toggle select email for checking (multi-select with same domain validation)
function toggleSelectEmail(email) {
    const index = selectedEmails.indexOf(email);

    if (index > -1) {
        // Deselect email
        selectedEmails.splice(index, 1);
        showError(`✅ Deselected email: ${email}`);


    } else {
        // Check if we can select more emails
        if (selectedEmails.length >= 5) {
            showError('⚠️ Maximum 5 email accounts can be selected at once');
            return;
        }

        // Check domain matching if there are already selected emails
        if (selectedEmails.length > 0) {
            const selectedDomain = selectedEmails[0].split('@')[1];
            const newDomain = email.split('@')[1];

            if (selectedDomain !== newDomain) {
                showError(`⚠️ Please select emails from the same domain (@${selectedDomain})`);
                return;
            }
        }

        // Select email
        selectedEmails.push(email);
        showError(`✅ Selected email: ${email}`);
    }

    renderEmailList();
    updateCurrentEmailDisplay();
}

// Delete email account
function deleteEmail(index) {
    const email = testEmailAccounts[index].email;

    if (confirm(`Are you sure you want to delete ${email}?`)) {
        testEmailAccounts.splice(index, 1);
        localStorage.setItem('testEmailAccounts', JSON.stringify(testEmailAccounts));

        // Remove from selected emails if present
        const selectedIndex = selectedEmails.indexOf(email);
        if (selectedIndex > -1) {
            selectedEmails.splice(selectedIndex, 1);
            updateCurrentEmailDisplay();
        }

        renderEmailList();
        showError(`✅ Email account ${email} deleted`);
    }
}

// Update current email display
function updateCurrentEmailDisplay() {
    const display = document.getElementById('current-email-display');
    const text = document.getElementById('current-email-text');

    if (display && text) {
        if (selectedEmails.length > 0) {
            text.textContent = selectedEmails.join(', ');
            display.style.display = 'block';
        } else {
            display.style.display = 'none';
        }
    }
}

// Check both inbox and spam
document.getElementById('check-both')?.addEventListener('click', async function () {
    if (selectedEmails.length === 0) {
        showError('⚠️ Please select at least one email account first');
        return;
    }

    if (!imapCredentials.host) {
        showError('⚠️ Please configure IMAP credentials first');
        return;
    }

    const button = this;
    const originalHTML = button.innerHTML;

    // Disable button and show loading animation
    button.disabled = true;
    button.style.opacity = '0.7';
    button.style.cursor = 'not-allowed';
    button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking...';

    showError(`⏳ Checking ${selectedEmails.length} email account(s) for pending test emails...`);

    try {
        // Get ALL pending test results from database (both auto and manual)
        const pendingResponse = await fetch('/imap/test-results?limit=100');
        const pendingData = await pendingResponse.json();

        let pendingResults = [];
        if (pendingData.success && pendingData.results) {
            // Filter only pending status
            pendingResults = pendingData.results.filter(r => r.status === 'pending');
        }

        if (pendingResults.length === 0) {
            showError('ℹ️ No pending test emails found. Send test emails first.');
            return;
        }

        showError(`⏳ Found ${pendingResults.length} pending test email(s). Checking IMAP servers...`);

        // Refresh results to show current pending status
        await loadTestResults();

        // Extract test IDs from pending results
        const testIds = pendingResults.map(r => r.testId);

        // Prepare requests for all selected emails
        const checkPromises = selectedEmails.map(async (email) => {
            const account = testEmailAccounts.find(acc => acc.email === email);
            if (!account) {
                return {
                    email,
                    error: 'Account not found',
                    results: []
                };
            }

            const requestBody = {
                host: imapCredentials.host,
                port: imapCredentials.port,
                ssl: imapCredentials.ssl,
                email: account.email,
                password: account.password,
                testIds: testIds
            };

            try {
                // Check for test emails using the check-auto-test endpoint
                const response = await fetch('/imap/check-auto-test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestBody)
                });

                const data = await response.json();

                // Refresh results after each check
                await loadTestResults();

                return {
                    email: account.email,
                    results: response.ok ? (data.results || []) : [],
                    error: !response.ok ? data.error : null
                };
            } catch (error) {
                return {
                    email: account.email,
                    error: error.message,
                    results: []
                };
            }
        });

        // Wait for all checks to complete
        const results = await Promise.all(checkPromises);

        // Count total found emails
        const totalFound = results.reduce((sum, r) => sum + r.results.length, 0);
        const errors = results.filter(r => r.error).length;

        // Reload test results to show updated statuses
        await loadTestResults();

        if (errors === 0) {
            if (totalFound > 0) {
                showError(`✅ Manual check completed: Found ${totalFound} test email(s) and updated their status`);
            } else {
                showError(`ℹ️ Manual check completed: No pending test emails found in inbox or spam folders`);
            }
        } else {
            showError(`⚠️ Manual check completed with ${errors} error(s): Found ${totalFound} test email(s)`);
        }
    } catch (error) {
        console.error('Error checking emails:', error);
        showError('❌ Failed to check emails: ' + error.message);
    } finally {
        // Re-enable button
        button.disabled = false;
        button.style.opacity = '1';
        button.style.cursor = 'pointer';
        button.innerHTML = originalHTML;

        // Final refresh to ensure all updates are shown
        await loadTestResults();
    }
});

// Change spam page
function changeSpamPage(email, direction) {
    if (!window.spamPagination) {
        window.spamPagination = {};
    }
    if (!window.spamPagination[email]) {
        window.spamPagination[email] = 0;
    }

    const currentResults = window.lastSpamResults.find(r => r.email === email);
    if (!currentResults) return;

    const emailsPerPage = 5;
    const totalPages = Math.ceil(Math.min(currentResults.spam.length, 20) / emailsPerPage);

    let newPage = window.spamPagination[email] + direction;
    if (newPage < 0) newPage = 0;
    if (newPage >= totalPages) newPage = totalPages - 1;

    window.spamPagination[email] = newPage;

    // Re-render with current results
    if (window.lastSpamResults) {
        renderSpamMailsMultiple(window.lastSpamResults);
    }
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', function () {
    loadImapData();
    setupAutoImapTestToggle();
    setupTestModeToggle();
    setupTestResultsHandlers();
});

// Setup auto IMAP test checkbox toggle
function setupAutoImapTestToggle() {
    const bulkRadio = document.getElementById('bulk');
    const testRadio = document.getElementById('test');
    const autoImapCheckbox = document.getElementById('auto-imap-test');

    if (!bulkRadio || !testRadio || !autoImapCheckbox) return;

    // Enable/disable checkbox based on mode
    function updateCheckboxState() {
        if (testRadio.checked) {
            autoImapCheckbox.disabled = false;
        } else {
            autoImapCheckbox.disabled = true;
            autoImapCheckbox.checked = false;
            autoImapTestEnabled = false;
        }
    }

    bulkRadio.addEventListener('change', updateCheckboxState);
    testRadio.addEventListener('change', updateCheckboxState);

    autoImapCheckbox.addEventListener('change', function () {
        autoImapTestEnabled = this.checked;

        if (autoImapTestEnabled) {
            // Check if test emails are available
            if (testEmailAccounts.length === 0) {
                showError('⚠️ Please add test email accounts first');
                this.checked = false;
                autoImapTestEnabled = false;
                return;
            }

            // Check if IMAP credentials are configured
            if (!imapCredentials.host) {
                showError('⚠️ Please configure IMAP credentials first');
                this.checked = false;
                autoImapTestEnabled = false;
                return;
            }

            // Check if test recipients are entered
            const testRecpField = document.getElementById('test-recp');
            const testRecipients = testRecpField ? testRecpField.value.trim() : '';

            if (!testRecipients) {
                showError('⚠️ Please enter test recipients first');
                this.checked = false;
                autoImapTestEnabled = false;
                return;
            }

            // Check if test recipients have matching test accounts
            const recipients = testRecipients.split(/[,\n]/).map(e => e.trim()).filter(e => e);
            const missingAccounts = recipients.filter(r => !testEmailAccounts.some(acc => acc.email === r));

            if (missingAccounts.length > 0) {
                showError(`⚠️ Please add test email accounts for: ${missingAccounts.join(', ')}`);
                this.checked = false;
                autoImapTestEnabled = false;
                return;
            }

            currentTestType = 'auto';
            updateTestModeIndicator();
            showError('✅ Auto IMAP Test enabled - emails will be checked automatically');
        } else {
            currentTestType = 'manual';
            updateTestModeIndicator();
            showError('ℹ️ Auto IMAP Test disabled - use manual checking');
        }
    });

    updateCheckboxState();
}

// Setup test mode toggle (bulk/test)
function setupTestModeToggle() {
    const testRadio = document.getElementById('test');
    const bulkRadio = document.getElementById('bulk');

    if (testRadio) {
        testRadio.addEventListener('change', function () {
            if (this.checked) {
                currentTestType = 'manual';
                updateTestModeIndicator();
                loadTestResults();
            }
        });
    }

    if (bulkRadio) {
        bulkRadio.addEventListener('change', function () {
            if (this.checked) {
                currentTestType = 'manual';
                autoImapTestEnabled = false;
                updateTestModeIndicator();
            }
        });
    }
}

// Update test mode indicator
function updateTestModeIndicator() {
    const indicator = document.getElementById('test-mode-indicator');
    if (!indicator) return;

    if (currentTestType === 'auto') {
        indicator.textContent = 'Auto Testing';
        indicator.style.background = '#28a745';
    } else {
        indicator.textContent = 'Manual Testing';
        indicator.style.background = '#6c757d';
    }
}

// Setup test results handlers
function setupTestResultsHandlers() {
    const refreshBtn = document.getElementById('refresh-test-results');
    const clearBtn = document.getElementById('clear-test-results');

    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadTestResults);
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', async function () {
            if (!confirm('Are you sure you want to delete ALL test results? This cannot be undone.')) return;

            try {
                // Get all results
                const results = await fetch(`/imap/test-results?limit=1000`);
                const data = await results.json();

                if (data.success && data.results) {
                    let deleted = 0;
                    for (const result of data.results) {
                        try {
                            await fetch(`/imap/test-results/${result.testId}`, {
                                method: 'DELETE'
                            });
                            deleted++;
                        } catch (err) {
                            console.error(`Error deleting ${result.testId}:`, err);
                        }
                    }

                    showError(`✅ Deleted ${deleted} test result(s)`);
                } else {
                    showError('ℹ️ No test results to delete');
                }

                loadTestResults();
            } catch (error) {
                console.error('Error clearing results:', error);
                showError('❌ Failed to clear test results');
            }
        });
    }

    // Load initial results
    loadTestResults();
}

// Load test results from database
async function loadTestResults() {
    try {
        // Load ALL results, not filtered by test type
        const response = await fetch(`/imap/test-results?limit=100`);
        const data = await response.json();

        if (data.success) {
            renderTestResults(data.results || []);
        }
    } catch (error) {
        console.error('Error loading test results:', error);
    }
}

// Render test results in table
function renderTestResults(results) {
    const tbody = document.getElementById('test-results-body');
    if (!tbody) return;

    if (results.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="padding: 15px; text-align: center; color: #666;">
                    No test results available. Send test emails to see results here.
                </td>
            </tr>
        `;
        return;
    }

    let html = '';
    results.forEach(result => {
        const statusColor = result.status === 'inbox' ? '#28a745' :
            result.status === 'spam' ? '#dc3545' :
                result.status === 'pending' ? '#ffc107' : '#6c757d';

        const statusIcon = result.status === 'inbox' ? 'fa-inbox' :
            result.status === 'spam' ? 'fa-exclamation-triangle' :
                result.status === 'pending' ? 'fa-clock' : 'fa-question';

        const statusText = result.status.charAt(0).toUpperCase() + result.status.slice(1).replace('_', ' ');

        // Truncate email if too long
        const displayEmail = result.testEmail.length > 25 ? result.testEmail.substring(0, 22) + '...' : result.testEmail;

        // Truncate IP if too long
        const displayIP = result.ipAddress.length > 15 ? result.ipAddress.substring(0, 12) + '...' : result.ipAddress;

        // Format date more compactly
        const sentDate = new Date(result.sentAt);
        const dateStr = sentDate.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' });
        const timeStr = sentDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

        html += `
            <tr style="border-bottom: 1px solid #dee2e6;">
                <td style="padding: 6px 8px; border: 1px solid #dee2e6;">
                    ${result.messageId ? `<div style="font-size: 0.7em; color: #666; margin-bottom: 2px; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px;" title="Message-ID: ${result.messageId}">ID: ${result.messageId.substring(0, 20)}...</div>` : ''}
                    <div style="font-weight: 500; font-size: 0.9em; color: #212529;" title="${result.testEmail}">${displayEmail}</div>
                    ${result.subject ? `<div style="font-size: 0.75em; color: #495057; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px;" title="${result.subject}">${result.subject}</div>` : ''}
                </td>
                <td style="padding: 6px 8px; border: 1px solid #dee2e6;">
                    <code style="background: #f8f9fa; padding: 2px 4px; border-radius: 2px; font-size: 0.8em; color: #212529;" title="${result.ipAddress}">${displayIP}</code>
                </td>
                <td style="padding: 6px 8px; text-align: center; border: 1px solid #dee2e6;">
                    <span style="background: ${statusColor}; color: white; padding: 3px 8px; border-radius: 10px; font-size: 0.75em; display: inline-block; white-space: nowrap;">
                        <i class="fa-solid ${statusIcon}"></i> ${statusText}
                    </span>
                </td>
                <td style="padding: 6px 8px; border: 1px solid #dee2e6;">
                    <div style="font-size: 0.85em; white-space: nowrap; color: #212529;">${dateStr}</div>
                    <div style="font-size: 0.75em; color: #6c757d;">${timeStr}</div>
                    ${result.checkedAt ? `<div style="font-size: 0.7em; color: #28a745; margin-top: 1px;">✓ ${new Date(result.checkedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</div>` : ''}
                </td>
                <td style="padding: 6px 8px; text-align: center; border: 1px solid #dee2e6;">
                    <div style="display: flex; gap: 4px; justify-content: center; flex-wrap: nowrap;">
                        <button onclick="showEmailDetails('${result.testId}')" 
                                style="background: #007bff; color: white; border: none; padding: 4px 8px; border-radius: 3px; cursor: pointer; font-size: 0.75em; white-space: nowrap;"
                                title="View Details">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                        <button onclick="deleteTestResult('${result.testId}')" 
                                style="background: #dc3545; color: white; border: none; padding: 4px 8px; border-radius: 3px; cursor: pointer; font-size: 0.75em; white-space: nowrap;"
                                title="Delete">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

// Show email details in popup
async function showEmailDetails(testId) {
    try {
        const response = await fetch(`/imap/test-results?limit=100`);
        const data = await response.json();

        if (data.success) {
            const result = data.results.find(r => r.testId === testId);
            if (!result) {
                showError('❌ Test result not found');
                return;
            }

            const popup = document.createElement('div');
            popup.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
            `;

            const statusColor = result.status === 'inbox' ? '#28a745' :
                result.status === 'spam' ? '#dc3545' :
                    result.status === 'pending' ? '#ffc107' : '#6c757d';

            popup.innerHTML = `
                <div style="background: white; padding: 0; border-radius: 8px; max-width: 900px; width: 95%; max-height: 85vh; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.3); display: flex; flex-direction: column;">
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 20px; border-bottom: 2px solid #dee2e6;">
                        <h3 style="margin: 0; color: #343a40;">
                            <i class="fa-solid fa-envelope-open-text"></i> Email Test Details
                        </h3>
                        <button onclick="this.closest('div[style*=fixed]').remove()" 
                                style="background: #dc3545; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; font-size: 1em;">
                            <i class="fa-solid fa-times"></i>
                        </button>
                    </div>
                    
                    <!-- Tabs -->
                    <div style="display: flex; border-bottom: 1px solid #dee2e6; background: #f8f9fa; padding: 0 20px;">
                        <button onclick="switchTab(event, 'details-tab')" class="tab-button active" 
                                style="padding: 12px 20px; border: none; background: white; border-bottom: 3px solid #007bff; cursor: pointer; font-weight: 600; color: #007bff; margin-right: 5px;">
                            <i class="fa-solid fa-info-circle"></i> Details
                        </button>
                        <button onclick="switchTab(event, 'raw-tab')" class="tab-button" 
                                style="padding: 12px 20px; border: none; background: transparent; border-bottom: 3px solid transparent; cursor: pointer; font-weight: 600; color: #666;">
                            <i class="fa-solid fa-code"></i> Raw Email
                        </button>
                    </div>
                    
                    <div style="flex: 1; overflow-y: auto; padding: 20px;">
                        <!-- Details Tab -->
                        <div id="details-tab" class="tab-content" style="display: block;">
                            <div style="display: grid; gap: 15px;">
                                ${result.messageId ? `
                                <div>
                                    <strong style="color: #495057;">Message-ID (from IMAP):</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #e7f3ff; border-radius: 4px; border-left: 3px solid #007bff;">
                                        <code style="font-size: 0.85em; word-break: break-all; color: #0056b3;">${result.messageId}</code>
                                    </div>
                                </div>
                                ` : ''}
                                
                                <div>
                                    <strong style="color: #495057;">Test Email:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">${result.testEmail}</div>
                                </div>
                                
                                <div>
                                    <strong style="color: #495057;">IP Address:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">
                                        <code>${result.ipAddress}</code>
                                    </div>
                                </div>
                                
                                <div>
                                    <strong style="color: #495057;">Status:</strong>
                                    <div style="margin-top: 5px;">
                                        <span style="background: ${statusColor}; color: white; padding: 8px 16px; border-radius: 12px; display: inline-block;">
                                            ${result.status.toUpperCase()}
                                        </span>
                                    </div>
                                </div>
                                
                                ${result.subject ? `
                                <div>
                                    <strong style="color: #495057;">Subject:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">${result.subject}</div>
                                </div>
                                ` : ''}
                                
                                ${result.fromEmail ? `
                                <div>
                                    <strong style="color: #495057;">From:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">${result.fromEmail}</div>
                                </div>
                                ` : ''}
                                
                                <div>
                                    <strong style="color: #495057;">Sent At:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">${new Date(result.sentAt).toLocaleString()}</div>
                                </div>
                                
                                ${result.checkedAt ? `
                                <div>
                                    <strong style="color: #495057;">Checked At:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">${new Date(result.checkedAt).toLocaleString()}</div>
                                </div>
                                ` : ''}
                                
                                ${result.emailDetails?.preview ? `
                                <div>
                                    <strong style="color: #495057;">Preview:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px; font-size: 0.9em; color: #666; font-style: italic;">
                                        ${result.emailDetails.preview}
                                    </div>
                                </div>
                                ` : ''}
                                
                                <div>
                                    <strong style="color: #495057;">Test Type:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px;">
                                        <span style="background: ${result.testType === 'auto' ? '#28a745' : '#6c757d'}; color: white; padding: 4px 12px; border-radius: 12px; font-size: 0.85em;">
                                            ${result.testType === 'auto' ? 'Auto' : 'Manual'}
                                        </span>
                                    </div>
                                </div>
                                
                                <div>
                                    <strong style="color: #495057;">Test ID:</strong>
                                    <div style="margin-top: 5px; padding: 10px; background: #f8f9fa; border-radius: 4px; font-family: monospace; font-size: 0.85em; word-break: break-all;">
                                        ${result.testId}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Raw Email Tab -->
                        <div id="raw-tab" class="tab-content" style="display: none;">
                            ${result.emailDetails?.fullRaw ? `
                                <div>
                                    <strong style="color: #495057; margin-bottom: 10px; display: block;">Full Raw Email:</strong>
                                    <div style="padding: 15px; background: #1e1e1e; border-radius: 4px; overflow-x: auto; max-height: 600px; overflow-y: auto;">
                                        <pre style="margin: 0; color: #d4d4d4; font-size: 0.75em; font-family: 'Courier New', monospace; white-space: pre-wrap; word-wrap: break-word;">${result.emailDetails.fullRaw}</pre>
                                    </div>
                                </div>
                            ` : `
                                <div style="text-align: center; padding: 40px; color: #666;">
                                    <i class="fa-solid fa-inbox" style="font-size: 3em; margin-bottom: 15px; opacity: 0.3;"></i>
                                    <p>Raw email data not available.</p>
                                    <p style="font-size: 0.9em;">This email may not have been checked yet, or raw data was not captured.</p>
                                </div>
                            `}
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(popup);

            // Add tab switching function
            window.switchTab = function (event, tabId) {
                // Hide all tab contents
                const tabContents = popup.querySelectorAll('.tab-content');
                tabContents.forEach(content => content.style.display = 'none');

                // Remove active class from all buttons
                const tabButtons = popup.querySelectorAll('.tab-button');
                tabButtons.forEach(button => {
                    button.style.background = 'transparent';
                    button.style.borderBottom = '3px solid transparent';
                    button.style.color = '#666';
                });

                // Show selected tab
                document.getElementById(tabId).style.display = 'block';

                // Add active class to clicked button
                event.currentTarget.style.background = 'white';
                event.currentTarget.style.borderBottom = '3px solid #007bff';
                event.currentTarget.style.color = '#007bff';
            };
        }
    } catch (error) {
        console.error('Error showing email details:', error);
        showError('❌ Failed to load email details');
    }
}

// Delete individual test result
async function deleteTestResult(testId) {
    if (!confirm('Are you sure you want to delete this test result?')) {
        return;
    }

    try {
        const response = await fetch(`/imap/test-results/${testId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (data.success) {
            showError('✅ Test result deleted successfully');
            await loadTestResults();
        } else {
            showError('❌ Failed to delete test result');
        }
    } catch (error) {
        console.error('Error deleting test result:', error);
        showError('❌ Failed to delete test result: ' + error.message);
    }
}

// Export function to be called after sending test emails
// Export function to be called after sending test emails
window.handleAutoImapTest = async function (testRecipients, smtpHost, subject, fromEmail, backendTestIds) {
    if (!autoImapTestEnabled) return;

    if (!backendTestIds || backendTestIds.length === 0) {
        console.error('No test IDs received from backend');
        return;
    }

    try {
        // Auto-select test email accounts that match recipients
        const matchedAccounts = [];
        for (const recipient of testRecipients) {
            const account = testEmailAccounts.find(acc => acc.email === recipient);
            if (account) {
                matchedAccounts.push(account.email);
            }
        }

        // Check if all recipients have matching test accounts
        const missingAccounts = testRecipients.filter(r => !matchedAccounts.includes(r));
        if (missingAccounts.length > 0) {
            showError(`⚠️ Please add test email accounts for: ${missingAccounts.join(', ')}`);
            // Even if some are missing, we proceed with the ones we have
        }

        // Auto-select the matched accounts
        selectedEmails = [...matchedAccounts];
        renderEmailList();
        updateCurrentEmailDisplay();

        showError(`✅ Test emails logged (IDs: ${backendTestIds.length}). Auto-checking IMAP in 10 seconds...`);

        // Reload results immediately to show the pending items
        await loadTestResults();

        // Show loading on Check Both button
        const checkBothBtn = document.getElementById('check-both');
        if (checkBothBtn) {
            checkBothBtn.disabled = true;
            checkBothBtn.style.opacity = '0.7';
            checkBothBtn.style.cursor = 'not-allowed';
            checkBothBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Auto-Checking...';
        }

        // Wait 10 seconds for emails to arrive
        setTimeout(async () => {
            // Use the backend-provided test IDs
            await checkAutoTestStatus(backendTestIds);
            // Button is re-enabled in checkAutoTestStatus's finally block
        }, 10000);

    } catch (error) {
        console.error('Error handling auto IMAP test:', error);
        showError('❌ Failed to setup auto IMAP test');

        // Re-enable button on error
        const checkBothBtn = document.getElementById('check-both');
        if (checkBothBtn) {
            checkBothBtn.disabled = false;
            checkBothBtn.style.opacity = '1';
            checkBothBtn.style.cursor = 'pointer';
            checkBothBtn.innerHTML = '<i class="fa-solid fa-sync-alt"></i> Check Manually';
        }
    }
};

// Check auto test status
async function checkAutoTestStatus(testIds) {
    if (selectedEmails.length === 0) {
        showError('⚠️ No test email accounts selected for checking');
        return;
    }

    if (!imapCredentials.host) {
        showError('⚠️ IMAP credentials not configured. Please configure IMAP settings first.');
        return;
    }

    try {
        showError('⏳ Auto-checking IMAP for test emails...');

        // Refresh results to show pending status
        await loadTestResults();

        let totalChecked = 0;
        let totalErrors = 0;
        const errorMessages = [];

        // Check each selected test email account
        for (const email of selectedEmails) {
            const account = testEmailAccounts.find(acc => acc.email === email);

            if (!account) {
                errorMessages.push(`Account ${email} not found`);
                totalErrors++;
                continue;
            }

            if (!account.password) {
                errorMessages.push(`App password missing for ${email}`);
                totalErrors++;
                continue;
            }

            try {
                const response = await fetch('/imap/check-auto-test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        host: imapCredentials.host,
                        port: imapCredentials.port,
                        ssl: imapCredentials.ssl,
                        email: account.email,
                        password: account.password,
                        testIds
                    })
                });

                const data = await response.json();

                if (!response.ok) {
                    if (data.error && data.error.includes('AUTHENTICATIONFAILED')) {
                        errorMessages.push(`Authentication failed for ${email}. Please check app password.`);
                    } else {
                        errorMessages.push(`Error checking ${email}: ${data.error || 'Unknown error'}`);
                    }
                    totalErrors++;
                } else {
                    totalChecked += (data.results || []).length;
                }

                // Refresh results after each account check
                await loadTestResults();
            } catch (error) {
                errorMessages.push(`Network error for ${email}: ${error.message}`);
                totalErrors++;
            }
        }

        // Final reload of test results
        await loadTestResults();

        // Show summary
        if (totalErrors === 0) {
            showError(`✅ Auto IMAP check completed: Found and updated ${totalChecked} test email(s)`);
        } else {
            let errorMsg = `⚠️ Auto IMAP check completed with ${totalErrors} error(s)`;
            if (totalChecked > 0) {
                errorMsg += `: Found ${totalChecked} test email(s)`;
            }
            if (errorMessages.length > 0) {
                errorMsg += `\n${errorMessages.join('\n')}`;
            }
            showError(errorMsg);
        }

    } catch (error) {
        console.error('Error checking auto test status:', error);
        showError('❌ Failed to check auto test status: ' + error.message);
    } finally {
        // Re-enable the Check Manually button after auto-check completes
        const checkBothBtn = document.getElementById('check-both');
        if (checkBothBtn) {
            checkBothBtn.disabled = false;
            checkBothBtn.style.opacity = '1';
            checkBothBtn.style.cursor = 'pointer';
            checkBothBtn.innerHTML = '<i class="fa-solid fa-sync-alt"></i> Check Manually';
        }
    }
}
