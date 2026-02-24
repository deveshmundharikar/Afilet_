const express = require('express');
const router = express.Router();
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const ImapTestResult = require('../models/ImapTestResult');

/**
 * Check inbox for emails
 * POST /imap/check-inbox
 */
router.post('/check-inbox', async (req, res) => {
    const { host, port, ssl, email, password } = req.body;

    if (!host || !email || !password) {
        return res.status(400).json({ error: 'Missing required fields: host, email, password' });
    }

    let client;

    try {
        // Create IMAP client
        client = new ImapFlow({
            host: host,
            port: port || 993,
            secure: ssl !== false,
            auth: {
                user: email,
                pass: password
            },
            logger: false
        });

        // Connect to IMAP server
        await client.connect();

        // Select INBOX
        let lock = await client.getMailboxLock('INBOX');

        try {
            // Fetch recent emails (last 20)
            const messages = [];

            // Get message count
            const mailbox = client.mailbox;
            if (mailbox.exists === 0) {
                return res.json({ emails: [] });
            }

            // Fetch last 20 messages or all if less than 20
            const count = Math.min(20, mailbox.exists);
            const start = Math.max(1, mailbox.exists - count + 1);

            for await (let message of client.fetch(`${start}:*`, {
                envelope: true,
                bodyStructure: true,
                source: true
            })) {
                try {
                    // Parse email
                    const parsed = await simpleParser(message.source);

                    messages.push({
                        uid: message.uid,
                        subject: parsed.subject || '(No Subject)',
                        from: parsed.from?.text || 'Unknown',
                        date: parsed.date || new Date(),
                        preview: parsed.text ? parsed.text.substring(0, 100) + '...' : '',
                        hasAttachments: parsed.attachments?.length > 0
                    });
                } catch (parseError) {
                    console.error('Error parsing message:', parseError);
                }
            }

            // Sort by date (newest first)
            messages.sort((a, b) => new Date(b.date) - new Date(a.date));

            res.json({ emails: messages });
        } finally {
            lock.release();
        }
    } catch (error) {
        console.error('IMAP Inbox Error:', error);

        let errorMessage = 'Failed to check inbox';

        if (error.message.includes('authentication')) {
            errorMessage = 'Authentication failed. Please check your email and app password.';
        } else if (error.message.includes('connect')) {
            errorMessage = 'Connection failed. Please check IMAP host and port.';
        } else if (error.message.includes('timeout')) {
            errorMessage = 'Connection timeout. Please check your network connection.';
        }

        res.status(500).json({ error: errorMessage, details: error.message });
    } finally {
        if (client) {
            try {
                await client.logout();
            } catch (logoutError) {
                console.error('Error during logout:', logoutError);
            }
        }
    }
});

/**
 * Check spam/junk folder for emails
 * POST /imap/check-spam
 */
router.post('/check-spam', async (req, res) => {
    const { host, port, ssl, email, password } = req.body;

    if (!host || !email || !password) {
        return res.status(400).json({ error: 'Missing required fields: host, email, password' });
    }

    let client;

    try {
        // Create IMAP client
        client = new ImapFlow({
            host: host,
            port: port || 993,
            secure: ssl !== false,
            auth: {
                user: email,
                pass: password
            },
            logger: false
        });

        // Connect to IMAP server
        await client.connect();

        // Try different spam folder names
        const spamFolderNames = [
            '[Gmail]/Spam',
            'Spam',
            'Junk',
            'Junk Email',
            'Bulk Mail',
            'INBOX.Spam',
            'INBOX.Junk',
            'Bulk',
            '[Yahoo]/Bulk',
            '[Yahoo]/Spam',
            'Junk E-mail',
            'Deleted Messages',
            'INBOX/Spam',
            'INBOX/Junk'
        ];

        let spamFolder = null;
        let lock = null;

        // First, list all mailboxes to help debug
        let availableFolders = [];
        try {
            const mailboxes = await client.list();
            availableFolders = mailboxes.map(mb => mb.path);
            console.log('Available mailboxes:', availableFolders);
        } catch (listError) {
            console.error('Error listing mailboxes:', listError);
        }

        // Find the spam folder
        for (const folderName of spamFolderNames) {
            try {
                lock = await client.getMailboxLock(folderName);
                spamFolder = folderName;
                break;
            } catch (error) {
                // Folder doesn't exist, try next one
                continue;
            }
        }

        if (!lock) {
            return res.status(404).json({
                error: 'Spam folder not found. Tried: ' + spamFolderNames.join(', '),
                availableFolders: availableFolders,
                suggestion: 'Please check available folders and update the spam folder name',
                emails: []
            });
        }

        try {
            // Fetch recent emails (last 20)
            const messages = [];

            // Get message count
            const mailbox = client.mailbox;
            if (mailbox.exists === 0) {
                return res.json({ emails: [] });
            }

            // Fetch last 20 messages or all if less than 20
            const count = Math.min(20, mailbox.exists);
            const start = Math.max(1, mailbox.exists - count + 1);

            for await (let message of client.fetch(`${start}:*`, {
                envelope: true,
                bodyStructure: true,
                source: true
            })) {
                try {
                    // Parse email
                    const parsed = await simpleParser(message.source);

                    messages.push({
                        uid: message.uid,
                        subject: parsed.subject || '(No Subject)',
                        from: parsed.from?.text || 'Unknown',
                        date: parsed.date || new Date(),
                        preview: parsed.text ? parsed.text.substring(0, 100) + '...' : '',
                        hasAttachments: parsed.attachments?.length > 0,
                        folder: spamFolder
                    });
                } catch (parseError) {
                    console.error('Error parsing message:', parseError);
                }
            }

            // Sort by date (newest first)
            messages.sort((a, b) => new Date(b.date) - new Date(a.date));

            res.json({ emails: messages, folder: spamFolder });
        } finally {
            lock.release();
        }
    } catch (error) {
        console.error('IMAP Spam Error:', error);

        let errorMessage = 'Failed to check spam folder';

        if (error.message.includes('authentication')) {
            errorMessage = 'Authentication failed. Please check your email and app password.';
        } else if (error.message.includes('connect')) {
            errorMessage = 'Connection failed. Please check IMAP host and port.';
        } else if (error.message.includes('timeout')) {
            errorMessage = 'Connection timeout. Please check your network connection.';
        }

        res.status(500).json({ error: errorMessage, details: error.message });
    } finally {
        if (client) {
            try {
                await client.logout();
            } catch (logoutError) {
                console.error('Error during logout:', logoutError);
            }
        }
    }
});

/**
 * List all available mailboxes
 * POST /imap/list-mailboxes
 */
router.post('/list-mailboxes', async (req, res) => {
    const { host, port, ssl, email, password } = req.body;

    if (!host || !email || !password) {
        return res.status(400).json({ error: 'Missing required fields: host, email, password' });
    }

    let client;

    try {
        // Create IMAP client
        client = new ImapFlow({
            host: host,
            port: port || 993,
            secure: ssl !== false,
            auth: {
                user: email,
                pass: password
            },
            logger: false
        });

        // Connect to IMAP server
        await client.connect();

        // List all mailboxes
        const mailboxes = await client.list();

        const mailboxList = mailboxes.map(mb => ({
            path: mb.path,
            name: mb.name,
            specialUse: mb.specialUse,
            subscribed: mb.subscribed
        }));

        res.json({ mailboxes: mailboxList });
    } catch (error) {
        console.error('IMAP List Mailboxes Error:', error);
        res.status(500).json({ error: 'Failed to list mailboxes', details: error.message });
    } finally {
        if (client) {
            try {
                await client.logout();
            } catch (logoutError) {
                console.error('Error during logout:', logoutError);
            }
        }
    }
});

module.exports = router;

/**
 * Save auto test result
 * POST /imap/save-test-result
 */
router.post('/save-test-result', async (req, res) => {
    try {
        const { testId, testType, testEmail, ipAddress, subject, fromEmail } = req.body;
        const userId = req.user?.email || 'unknown';

        if (!testId || !testType || !testEmail || !ipAddress) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const testResult = new ImapTestResult({
            testId,
            testType,
            testEmail,
            userId,
            ipAddress,
            subject,
            fromEmail,
            status: 'pending'
        });

        await testResult.save();
        res.json({ success: true, testResult });
    } catch (error) {
        console.error('Error saving test result:', error);
        res.status(500).json({ error: 'Failed to save test result', details: error.message });
    }
});

/**
 * Save manual test results (batch)
 * POST /imap/save-manual-test-results
 */
router.post('/save-manual-test-results', async (req, res) => {
    try {
        const { recipients, ipAddress, subject, fromEmail } = req.body;
        const userId = req.user?.email || 'unknown';

        if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
            return res.status(400).json({ error: 'Recipients array is required' });
        }

        if (!ipAddress) {
            return res.status(400).json({ error: 'IP address is required' });
        }

        const savedResults = [];

        for (const recipient of recipients) {
            const testId = `manual-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

            const testResult = new ImapTestResult({
                testId,
                testType: 'manual',
                testEmail: recipient,
                userId,
                ipAddress,
                subject: subject || '(No Subject)',
                fromEmail: fromEmail || '',
                status: 'pending'
            });

            await testResult.save();
            savedResults.push(testResult);
        }

        res.json({ success: true, count: savedResults.length, results: savedResults });
    } catch (error) {
        console.error('Error saving manual test results:', error);
        res.status(500).json({ error: 'Failed to save manual test results', details: error.message });
    }
});

/**
 * Check auto test status
 * POST /imap/check-auto-test
 */
router.post('/check-auto-test', async (req, res) => {
    const { host, port, ssl, email, password, testIds } = req.body;

    if (!host || !email || !password || !testIds || !Array.isArray(testIds)) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    let client;

    try {
        // Get test results from database to match against
        const testResults = await ImapTestResult.find({ testId: { $in: testIds } });

        if (testResults.length === 0) {
            return res.json({ success: true, results: [], checkedCount: 0 });
        }

        // Create IMAP client
        client = new ImapFlow({
            host: host,
            port: port || 993,
            secure: ssl !== false,
            auth: {
                user: email,
                pass: password
            },
            logger: false
        });

        await client.connect();

        const results = [];
        const foundTestIds = new Set();

        // Check inbox
        let inboxLock = await client.getMailboxLock('INBOX');
        try {
            const mailbox = client.mailbox;
            if (mailbox.exists > 0) {
                const count = Math.min(50, mailbox.exists);
                const start = Math.max(1, mailbox.exists - count + 1);

                for await (let message of client.fetch(`${start}:*`, {
                    envelope: true,
                    source: true
                })) {
                    try {
                        const parsed = await simpleParser(message.source);

                        // Extract Message-ID first
                        let extractedMessageId = parsed.messageId;
                        if (!extractedMessageId && parsed.headers) {
                            extractedMessageId = parsed.headers.get('message-id');
                        }

                        // Match by Message-ID first (most accurate), then fallback to recipient/subject
                        for (const testResult of testResults) {
                            if (foundTestIds.has(testResult.testId)) continue;

                            let isMatch = false;
                            let matchMethod = '';

                            // Primary: Match by Message-ID
                            if (extractedMessageId && testResult.messageId) {
                                isMatch = extractedMessageId.toLowerCase() === testResult.messageId.toLowerCase();
                                if (isMatch) {
                                    matchMethod = 'Message-ID';
                                    console.log(`✅ INBOX: Matched by Message-ID: ${extractedMessageId} for ${testResult.testEmail}`);
                                }
                            }

                            // Fallback: Match by recipient, subject, and time
                            // ONLY if test record has placeholder Message-ID (not yet updated by worker)
                            if (!isMatch && testResult.messageId && testResult.messageId.startsWith('pending-')) {
                                const isRecipient = parsed.to?.value?.some(addr =>
                                    addr.address?.toLowerCase() === testResult.testEmail.toLowerCase()
                                );
                                const subjectMatches = !testResult.subject ||
                                    testResult.subject === '(No Subject)' ||
                                    parsed.subject?.includes(testResult.subject) ||
                                    testResult.subject?.includes(parsed.subject);
                                const emailDate = parsed.date || new Date();
                                const testDate = new Date(testResult.sentAt);
                                const timeDiff = Math.abs(emailDate - testDate) / 1000 / 60;
                                const isRecent = timeDiff < 10;
                                isMatch = isRecipient && subjectMatches && isRecent;
                                if (isMatch) {
                                    matchMethod = 'Fallback (recipient+subject+time)';
                                    console.log(`⚠️ INBOX: Matched by fallback for ${testResult.testEmail} - MessageID in DB: ${testResult.messageId}, MessageID in email: ${extractedMessageId}`);
                                }
                            }

                            if (isMatch) {
                                foundTestIds.add(testResult.testId);
                                console.log(`📧 INBOX: Found test email for ${testResult.testEmail} using ${matchMethod}`);

                                // Update test result status Fast for inbox


                                // Extract raw headers and body
                                const rawHeaders = parsed.headers ? parsed.headers.toString() : '';
                                const rawBody = parsed.text || parsed.html || '';
                                const fullRaw = message.source ? message.source.toString() : '';

                                results.push({
                                    testId: testResult.testId,
                                    status: 'inbox',
                                    folder: 'INBOX',
                                    subject: parsed.subject,
                                    from: parsed.from?.text,
                                    date: parsed.date,
                                    uid: message.uid,
                                    messageId: extractedMessageId,
                                    preview: parsed.text ? parsed.text.substring(0, 100) : '',
                                    rawHeaders: rawHeaders,
                                    rawBody: rawBody,
                                    fullRaw: fullRaw
                                });
                            }
                        }
                    } catch (parseError) {
                        console.error('Error parsing message:', parseError);
                    }
                }
            }
        } finally {
            inboxLock.release();
        }

        // Check spam folder
        const spamFolderNames = [
            '[Gmail]/Spam', 'Spam', 'Junk', 'Junk Email', 'Bulk Mail',
            'INBOX.Spam', 'INBOX.Junk', 'Bulk', '[Yahoo]/Bulk', '[Yahoo]/Spam',
            'Junk E-mail', 'INBOX/Spam', 'INBOX/Junk'
        ];

        let spamFolder = null;
        for (const folderName of spamFolderNames) {
            try {
                let spamLock = await client.getMailboxLock(folderName);
                spamFolder = folderName;

                try {
                    const mailbox = client.mailbox;
                    if (mailbox.exists > 0) {
                        const count = Math.min(50, mailbox.exists);
                        const start = Math.max(1, mailbox.exists - count + 1);

                        for await (let message of client.fetch(`${start}:*`, {
                            envelope: true,
                            source: true
                        })) {
                            try {
                                const parsed = await simpleParser(message.source);

                                // Extract Message-ID first
                                let extractedMessageId = parsed.messageId;
                                if (!extractedMessageId && parsed.headers) {
                                    extractedMessageId = parsed.headers.get('message-id');
                                }

                                // Match by Message-ID first (most accurate), then fallback to recipient/subject
                                for (const testResult of testResults) {
                                    if (foundTestIds.has(testResult.testId)) continue;

                                    let isMatch = false;
                                    let matchMethod = '';

                                    // Primary: Match by Message-ID
                                    if (extractedMessageId && testResult.messageId) {
                                        isMatch = extractedMessageId.toLowerCase() === testResult.messageId.toLowerCase();
                                        if (isMatch) {
                                            matchMethod = 'Message-ID';
                                            console.log(`✅ SPAM: Matched by Message-ID: ${extractedMessageId} for ${testResult.testEmail}`);
                                        }
                                    }

                                    // Fallback: Match by recipient, subject, and time
                                    // ONLY if test record has placeholder Message-ID (not yet updated by worker)
                                    if (!isMatch && testResult.messageId && testResult.messageId.startsWith('pending-')) {
                                        const isRecipient = parsed.to?.value?.some(addr =>
                                            addr.address?.toLowerCase() === testResult.testEmail.toLowerCase()
                                        );
                                        const subjectMatches = !testResult.subject ||
                                            testResult.subject === '(No Subject)' ||
                                            parsed.subject?.includes(testResult.subject) ||
                                            testResult.subject?.includes(parsed.subject);
                                        const emailDate = parsed.date || new Date();
                                        const testDate = new Date(testResult.sentAt);
                                        const timeDiff = Math.abs(emailDate - testDate) / 1000 / 60;
                                        const isRecent = timeDiff < 10;
                                        isMatch = isRecipient && subjectMatches && isRecent;
                                        if (isMatch) {
                                            matchMethod = 'Fallback (recipient+subject+time)';
                                            console.log(`⚠️ SPAM: Matched by fallback for ${testResult.testEmail} - MessageID in DB: ${testResult.messageId}, MessageID in email: ${extractedMessageId}`);
                                        }
                                    }

                                    if (isMatch) {
                                        foundTestIds.add(testResult.testId);
                                        console.log(`📧 SPAM: Found test email for ${testResult.testEmail} using ${matchMethod}`);

                                        // Update test result status Fast for spam


                                        // Extract raw headers and body
                                        const rawHeaders = parsed.headers ? parsed.headers.toString() : '';
                                        const rawBody = parsed.text || parsed.html || '';
                                        const fullRaw = message.source ? message.source.toString() : '';

                                        results.push({
                                            testId: testResult.testId,
                                            status: 'spam',
                                            folder: spamFolder,
                                            subject: parsed.subject,
                                            from: parsed.from?.text,
                                            date: parsed.date,
                                            uid: message.uid,
                                            messageId: extractedMessageId,
                                            preview: parsed.text ? parsed.text.substring(0, 100) : '',
                                            rawHeaders: rawHeaders,
                                            rawBody: rawBody,
                                            fullRaw: fullRaw
                                        });
                                    }
                                }
                            } catch (parseError) {
                                console.error('Error parsing message:', parseError);
                            }
                        }
                    }
                } finally {
                    spamLock.release();
                }
                break;
            } catch (error) {
                continue;
            }
        }

        // Update database with results
        for (const result of results) {
            await ImapTestResult.findOneAndUpdate(
                { testId: result.testId },
                {
                    status: result.status,
                    messageId: result.messageId,
                    checkedAt: new Date(),
                    emailDetails: {
                        messageId: result.messageId,
                        uid: result.uid,
                        preview: result.preview,
                        rawHeaders: result.rawHeaders,
                        rawBody: result.rawBody,
                        fullRaw: result.fullRaw
                    }
                }
            );
        }

        res.json({ success: true, results, checkedCount: results.length });
    } catch (error) {
        console.error('IMAP Auto Test Error:', error);
        res.status(500).json({ error: 'Failed to check auto test', details: error.message });
    } finally {
        if (client) {
            try {
                await client.logout();
            } catch (logoutError) {
                console.error('Error during logout:', logoutError);
            }
        }
    }
});

/**
 * Get test results (filtered by user)
 * GET /imap/test-results
 */
router.get('/test-results', async (req, res) => {
    try {
        const { testType, limit = 50 } = req.query;

        // Get user ID from authenticated user
        const userId = req.user?.email;

        if (!userId) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        // Build query to filter by userId
        const query = { userId };
        if (testType) {
            query.testType = testType;
        }

        // Fetch results for this user only
        const results = await ImapTestResult.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit));

        // Return all current results to the user
        // Note: Old completed results are deleted when new test emails are sent (in sendemails.js)
        // Pending results are never deleted automatically
        res.json({ success: true, results });
    } catch (error) {
        console.error('Error fetching test results:', error);
        res.status(500).json({ error: 'Failed to fetch test results', details: error.message });
    }
});

/**
 * Delete test results (user-specific)
 * DELETE /imap/test-results/:testId
 */
router.delete('/test-results/:testId', async (req, res) => {
    try {
        const { testId } = req.params;
        const userId = req.user?.email;

        if (!userId) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        // Only delete if the result belongs to this user
        const result = await ImapTestResult.deleteOne({ testId, userId });

        if (result.deletedCount === 0) {
            return res.status(404).json({ error: 'Test result not found or unauthorized' });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting test result:', error);
        res.status(500).json({ error: 'Failed to delete test result', details: error.message });
    }
});

module.exports = router;