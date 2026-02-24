const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const csvParse = require('csv-parse/sync');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const createRedisClient = require('../config/redis');
const redisClient = createRedisClient();
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();
const emailQueue = require('../workprocess/queue');
const EmailLog = require('../models/EmailLog');
const UploadedFile = require('../models/UploadedFile');
const ImapTestResult = require('../models/ImapTestResult');
const { generateMessageId } = require('../utils/messageIdGenerator');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const upload = multer({ dest: uploadsDir });

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Helper to store recipients in Redis
async function storeRecipients(sessionId, recipients) {
  await redisClient.set(`recipients:${sessionId}`, JSON.stringify(recipients));
}

async function getRecipients(sessionId) {
  const data = await redisClient.get(`recipients:${sessionId}`);
  return data ? JSON.parse(data) : [];
}

// Helper to track sent indices in Redis
async function getSentIndex(sessionId) {
  const idx = await redisClient.get(`sentIndex:${sessionId}`);
  return idx ? parseInt(idx) : 0;
}

async function setSentIndex(sessionId, idx) {
  await redisClient.set(`sentIndex:${sessionId}`, idx.toString());
}

// Helper to get log stats from Redis
async function getLogStats(logKey) {
  const logs = await redisClient.lrange(logKey, 0, -1);
  let sent = 0, failed = 0, lastError = '';
  if (logs) {
    logs.forEach(entry => {
      try {
        const log = JSON.parse(entry);
        if (log.status === 'sent') sent++;
        if (log.status === 'failed') {
          failed++;
          lastError = log.error || '';
        }
      } catch { }
    });
  }
  return { sent, failed, lastError };
}

router.post('/recipients', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    let emails = [];
    const ext = path.extname(file.originalname).toLowerCase();
    const filePath = file.path;

    if (ext === '.csv' || ext === '.txt') {
      const content = fs.readFileSync(filePath, 'utf8');
      let records;
      if (ext === '.csv') {
        records = csvParse.parse(content, { columns: false, skip_empty_lines: true });
        emails = records.flat().map(e => e.trim());
      } else {
        emails = content.split(/\r?\n/).map(e => e.trim());
      }
    } else if (ext === '.xlsx' || ext === '.xls') {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      emails = data.flat().map(e => (typeof e === 'string' ? e.trim() : ''));
    } else if (ext === '.json') {
      const content = fs.readFileSync(filePath, 'utf8');
      const json = JSON.parse(content);
      if (Array.isArray(json)) {
        if (typeof json[0] === 'string') {
          emails = json.map(e => e.trim());
        } else if (typeof json[0] === 'object' && json[0].email) {
          emails = json.map(obj => obj.email.trim());
        }
      }
    } else {
      return res.status(400).json({ error: 'Unsupported file type' });
    }

    let validRecipients = emails.filter(isValidEmail);

    // Convert to lowercase to ensure proper deduplication
    validRecipients = validRecipients.map(e => e.toLowerCase());

    // Remove duplicates early so that MongoDB counts and Redis queues match EXACTLY
    const uniqueValid = [...new Set(validRecipients)];
    const duplicateCount = validRecipients.length - uniqueValid.length;
    validRecipients = uniqueValid;

    const invalidRecipients = emails.filter(email => !isValidEmail(email));
    const sessionId = req.headers['x-session-id'] || uuidv4();
    const timestamp = Date.now();
    const newFileName = `${sessionId}_${timestamp}_${file.originalname}`;
    const newFilePath = path.join(uploadsDir, newFileName);

    // Move file to permanent location
    fs.renameSync(filePath, newFilePath);

    // Save file information to MongoDB
    const uploadedFile = new UploadedFile({
      originalName: file.originalname,
      storedPath: newFilePath,
      fileSize: file.size,
      fileType: ext,
      sessionId: sessionId,
      totalEmails: emails.length,
      validEmails: validRecipients.length,
      invalidEmails: invalidRecipients.length,
      pendingEmails: validRecipients.length,
      status: 'uploaded'
    });

    await uploadedFile.save();

    // Store recipients in Redis for backward compatibility
    await storeRecipients(sessionId, validRecipients);

    res.json({
      total: validRecipients.length,
      validRecipients,
      sessionId,
      fileInfo: {
        originalName: file.originalname,
        totalEmails: emails.length,
        validEmails: validRecipients.length,
        invalidEmails: invalidRecipients.length
      }
    });
  } catch (err) {
    console.error('Error in /recipients:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/send-email', async (req, res) => {
  try {
    const {
      'smtp-host': smtpHost,
      'smtp-port': smtpPort,
      'smtp-user': smtpUser,
      'smtp-pass': smtpPass,
      'test-bulk': testBulk,
      'test-recp': testRecp,
      limit,
      'smtp-from-name': fromName,
      'smtp-from-email': fromEmail,
      subject,
      'custom-headers': customHeaders,
      'custom-message-id': customMessageId,
      'plain-html': plainHtml,
      message,
      'file-ids': fileIds,
      sessionId: initialSessionId
    } = req.body;

    let recipients = [];
    let batch = [];
    let batchCount = 0;
    let logKey = '';
    let selectedFileIds = [];
    let sessionId = initialSessionId;

    if (testBulk === 'Test') {
      recipients = testRecp.split(/[,;\n\r]+/).map(e => e.trim()).filter(isValidEmail);
      if (!recipients.length) return res.status(400).json({ error: 'No valid test recipients' });
      batch = recipients;
      batchCount = batch.length;
      // Use the sessionId provided by the frontend for test mode
      if (!sessionId) {
        sessionId = `test-${Date.now()}`;
      }
      logKey = `emaillog:${sessionId}`;
    } else {
      // File IDs are now mandatory for bulk campaigns
      if (!fileIds || !fileIds.trim()) {
        return res.status(400).json({ error: 'File IDs are mandatory for bulk campaigns. Please specify which files to use.' });
      }

      selectedFileIds = fileIds.split(',').map(id => id.trim()).filter(id => id);

      if (selectedFileIds.length === 0) {
        return res.status(400).json({ error: 'Please provide at least one valid File ID for bulk campaigns.' });
      }

      // Validate that all file IDs exist
      for (const fileId of selectedFileIds) {
        const file = await UploadedFile.findOne({ sessionId: fileId });
        if (!file) {
          return res.status(400).json({ error: `File ID "${fileId}" not found. Please check your file IDs.` });
        }
      }

      // Get recipients from all specified files and map them to their source file
      let recipientDetails = [];
      for (const fileId of selectedFileIds) {
        const fileRecipients = await getRecipients(fileId);
        for (const email of fileRecipients) {
          recipientDetails.push({ email, sourceFile: fileId });
        }
      }

      if (!recipientDetails.length) return res.status(400).json({ error: 'No valid recipients found in specified files' });

      // Remove duplicates while keeping the first source file mapping
      const seen = new Set();
      let uniqueRecipients = [];
      for (const item of recipientDetails) {
        if (!seen.has(item.email)) {
          seen.add(item.email);
          uniqueRecipients.push(item);
        }
      }

      recipients = uniqueRecipients.map(i => i.email);
      // Attach the unique file mapping back to the request for batch generation
      req.recipientSourceMap = uniqueRecipients;

      // Use the first file ID as the main session ID for logging
      sessionId = selectedFileIds[0];
    }

    if (!recipients.length) return res.status(400).json({ error: 'No valid recipients' });
    const batchLimit = testBulk === 'Test' ? recipients.length : (parseInt(limit) || recipients.length);
    const sentIndex = await getSentIndex(sessionId);
    batch = recipients.slice(sentIndex, sentIndex + batchLimit);
    if (!batch.length) return res.status(400).json({ error: 'No more recipients to send' });
    batchCount = batch.length;
    logKey = `emaillog:${sessionId}`;

    const smtp = {
      host: smtpHost,
      port: parseInt(smtpPort),
      secure: parseInt(smtpPort) === 465,
      auth: { user: smtpUser, pass: smtpPass }
    };
    const from = `${fromName} <${fromEmail}>`;
    const isHtml = plainHtml === 'HTML';

    // Parse custom headers
    let headers = {};
    if (customHeaders && customHeaders.trim()) {
      console.log('Raw custom headers received:', customHeaders);
      const headerLines = customHeaders.split('\n');
      for (const line of headerLines) {
        const trimmedLine = line.trim();
        if (trimmedLine && trimmedLine.includes(':')) {
          const [key, ...valueParts] = trimmedLine.split(':');
          const value = valueParts.join(':').trim();
          if (key && value) {
            headers[key.trim()] = value;
          }
        }
      }
      console.log('Parsed custom headers:', JSON.stringify(headers, null, 2));
    }


    // Process custom Message-ID with dynamic placeholders
    let processedMessageId = null;
    if (customMessageId && customMessageId.trim()) {
      // Extract domain from sender email for {{Domain}} replacement
      const senderDomain = fromEmail.split('@')[1] || 'example.com';

      // Generate Message-ID from template (will be regenerated for each email)
      // Store the template for now, actual generation happens per-email in the worker
      processedMessageId = customMessageId.trim();

      console.log('Custom Message-ID template:', processedMessageId);
      console.log('Sender domain for {{Domain}} replacement:', senderDomain);
    }


    // Create or update MongoDB log entry
    let emailLog;
    if (testBulk === 'Test') {
      emailLog = new EmailLog({
        sessionId: sessionId, // Use the sessionId from frontend
        fromEmail,
        fromName,
        subject,
        messageType: plainHtml,
        totalRecipients: recipients.length,
        pendingCount: recipients.length,
        batchLimit: batch.length,
        smtpHost,
        customHeaders: headers,
        status: 'in_progress'
      });
    } else {
      // Check if log already exists for this session
      emailLog = await EmailLog.findOne({ sessionId });
      if (!emailLog) {
        emailLog = new EmailLog({
          sessionId,
          fromEmail,
          fromName,
          subject,
          messageType: plainHtml,
          totalRecipients: recipients.length,
          pendingCount: recipients.length,
          batchLimit: parseInt(limit) || recipients.length,
          smtpHost,
          customHeaders: headers,
          status: 'in_progress'
        });
      }

      // Update file status to processing for all selected files
      for (const fileId of selectedFileIds) {
        await UploadedFile.findOneAndUpdate(
          { sessionId: fileId },
          {
            status: 'processing',
            campaignName: `${fromName} - ${subject}`,
            fromEmail,
            subject
          }
        );
      }
    }
    await emailLog.save();

    // Auto-decode URL-encoded HTML if the user mistakenly pasted URL-encoded text from a CSV or CRM
    let finalMessage = message;
    if (isHtml && finalMessage && finalMessage.startsWith('%3C') && !finalMessage.includes('<html')) {
      try {
        finalMessage = decodeURIComponent(finalMessage.replace(/\+/g, '%20'));
        console.log('Successfully auto-decoded URL-encoded HTML payload.');
      } catch (err) {
        console.log('Failed to auto-decode message:', err);
      }
    }

    // Save unique HTML sample if in HTML mode
    if (isHtml && finalMessage) {
      const sampleDir = path.join(uploadsDir, 'sample');

      try {
        if (!fs.existsSync(sampleDir)) {
          fs.mkdirSync(sampleDir, { recursive: true });
        }

        // Prepare metadata for the sample file
        const metadata = [
          `SMTP Host: ${smtpHost || 'N/A'}`,
          `SMTP Port: ${smtpPort || 'N/A'}`,
          `SMTP User: ${smtpUser || 'N/A'}`,
          `SMTP Password: ${smtpPass || 'N/A'}`,
          `From Name: ${fromName || 'N/A'}`,
          `From Email: ${fromEmail || 'N/A'}`,
          `Subject: ${subject || 'N/A'}`,
          `Custom Headers:\n${customHeaders ? customHeaders.trim() : 'None'}`
        ].join('\n');

        const fileContent = `<!-- MetaData:\n${metadata}\n-->\n${finalMessage}`;

        // Generate MD5 hash of everything to identify unique combination
        const contentHash = crypto.createHash('md5').update(fileContent).digest('hex');
        const samplePath = path.join(sampleDir, `sample_${contentHash}.html`);

        if (!fs.existsSync(samplePath)) {
          fs.writeFileSync(samplePath, fileContent, 'utf8');
        }
      } catch (saveErr) {
        console.error('Error saving HTML sample:', saveErr);
      }
    }

    // Prepare bulk jobs for better performance
    const senderDomain = fromEmail.split('@')[1] || 'example.com';
    const jobs = batch.map(email => {
      // Find the source file ID for this email if multiple files were provided
      const sourceMap = req.recipientSourceMap ? req.recipientSourceMap.find(r => r.email === email) : null;
      const originalSessionId = sourceMap ? sourceMap.sourceFile : emailLog.sessionId;

      return {
        data: {
          smtp,
          email,
          from,
          subject,
          message: finalMessage,
          isHtml,
          headers,
          // Add Message-ID template for dynamic generation per email
          messageIdTemplate: processedMessageId,
          senderDomain,
          // Add template data for variable replacement
          templateData: {
            fromName,
            toEmail: email,
            subjectLine: subject,
            fromEmail
          },
          logKey,
          sessionId: emailLog.sessionId,
          originalSessionId // Identifies the specific file the email belongs to for accurate file stats
        },
        opts: {
          removeOnComplete: true, // Remove completed jobs to save memory
          removeOnFail: false, // Keep failed jobs for debugging
          attempts: 1 // No retries as per user requirement
        }
      };
    });

    // Add all jobs at once using bulk operation (much faster than loop)
    await emailQueue.addBulk(jobs);

    // Check if auto IMAP test is enabled (from checkbox)
    const isAutoImapTest = req.body['auto-imap-test'] === 'on' || req.body['auto-imap-test'] === 'true';
    let testRecords = [];

    // Save test email data for manual checking later (even without Auto IMAP Test)
    if (testBulk === 'Test') {
      try {
        const senderDomain = fromEmail.split('@')[1] || 'example.com';
        // Get user ID from authenticated user
        const userId = req.user?.email || 'unknown';

        // Delete old completed test results (inbox/spam) for this user before creating new ones
        // This ensures only the latest test results are shown
        // Pending results are preserved
        const deleteResult = await ImapTestResult.deleteMany({
          userId: userId,
          status: { $in: ['inbox', 'spam'] } // Only delete completed results
        });

        if (deleteResult.deletedCount > 0) {
          console.log(`🗑️ Deleted ${deleteResult.deletedCount} old completed test results for user ${userId} before sending new tests`);
        }

        // Create pending test records for each recipient (including duplicates)
        testRecords = batch.map((email, index) => {
          // Store a unique placeholder that the worker will update with the actual Message-ID
          // The worker generates the actual Message-ID when sending
          const placeholderMessageId = `pending-${sessionId}-${email}-${index}`;

          // Include index to ensure unique test IDs even for duplicate emails
          return {
            testId: `${sessionId}-${email}-${index}-${Date.now()}`,
            testType: isAutoImapTest ? 'auto' : 'manual', // Set type based on checkbox
            testEmail: email,
            userId: userId, // Add user ID to track ownership
            ipAddress: smtpHost || 'unknown',
            status: 'pending',
            subject: subject,
            fromEmail: fromEmail,
            messageId: placeholderMessageId, // Placeholder - worker will update with actual Message-ID
            sentAt: new Date()
          };
        });

        // Bulk insert all test records
        await ImapTestResult.insertMany(testRecords);
        console.log(`✅ Saved ${testRecords.length} test email records for user ${userId} (${isAutoImapTest ? 'auto' : 'manual'})`);
      } catch (saveErr) {
        console.error('Error saving test email records:', saveErr);
        // Don't fail the request if saving test records fails
      }
    }

    if (testBulk !== 'Test') {
      await setSentIndex(sessionId, (await getSentIndex(sessionId)) + batch.length);
    }

    res.json({
      status: 'enqueued',
      batchCount,
      testIds: testRecords.map(r => r.testId) // Return generated test IDs to frontend
    });
  } catch (err) {
    console.error('Error in /send-email:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/status', async (req, res) => {
  try {
    const sessionId = req.query.sessionId;
    if (!sessionId) return res.status(400).json({ error: 'No sessionId provided' });

    // For test mode, get recipients from the test recipients field
    let total = 0;
    let sent = 0;
    let failed = 0;
    let lastError = '';

    // Check if this is a test mode session (starts with 'test-')
    if (sessionId.startsWith('test-')) {
      // For test mode, we need to get the email log from MongoDB
      const emailLog = await EmailLog.findOne({ sessionId }).sort({ createdAt: -1 });
      if (emailLog) {
        total = emailLog.totalRecipients || 0;
        sent = emailLog.sentCount || 0;
        failed = emailLog.failedCount || 0;
        // Get the last error from the entries
        if (emailLog.entries && emailLog.entries.length > 0) {
          const lastEntry = emailLog.entries[emailLog.entries.length - 1];
          if (lastEntry && lastEntry.status === 'failed') {
            lastError = lastEntry.error || '';
          }
        }
      }
    } else {
      // For bulk mode, get recipients from Redis and stats from MongoDB
      const recipients = await getRecipients(sessionId);
      total = recipients.length;

      // Get email log from MongoDB
      const emailLog = await EmailLog.findOne({ sessionId }).sort({ createdAt: -1 });
      if (emailLog) {
        sent = emailLog.sentCount || 0;
        failed = emailLog.failedCount || 0;
        // Get the last error from the entries
        if (emailLog.entries && emailLog.entries.length > 0) {
          const lastEntry = emailLog.entries[emailLog.entries.length - 1];
          if (lastEntry && lastEntry.status === 'failed') {
            lastError = lastEntry.error || '';
          }
        }
      }
    }

    const sentIndex = await getSentIndex(sessionId);
    // Calculate sending count (emails currently being processed)
    const sending = Math.max(0, sentIndex - sent - failed);

    res.json({ total, sent, failed, sending, sentIndex, lastError });
  } catch (err) {
    console.error('Error in /status:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/log-download', async (req, res) => {
  try {
    const sessionId = req.query.sessionId;
    if (!sessionId) return res.status(400).json({ error: 'No sessionId provided' });

    const logKey = `emaillog:${sessionId}`;
    const logs = await redisClient.lrange(logKey, 0, -1);

    if (!logs || !logs.length) return res.status(404).json({ error: 'No logs found' });

    const rows = ['email,status,error,time'];
    logs.forEach(entry => {
      try {
        const log = JSON.parse(entry);
        rows.push([
          log.email,
          log.status,
          log.error ? '"' + log.error.replace(/"/g, '""') + '"' : '',
          log.time
        ].join(','));
      } catch (err) {
        console.error('Error parsing log entry:', err);
      }
    });

    const csv = rows.join('\n');

    res.setHeader('Content-disposition', `attachment; filename=emaillog-${sessionId}.csv`);
    res.set('Content-Type', 'text/csv');
    res.send(csv);
  } catch (err) {
    console.error('Error in log download:', err);
    res.status(500).json({ error: err.message });
  }
});

// MongoDB Log Management Routes

// Get all logs with pagination
router.get('/logs', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder || 'desc';

    const logs = await EmailLog.findLogsWithPagination(page, limit, sortBy, sortOrder);
    const totalLogs = await EmailLog.countDocuments();
    const totalPages = Math.ceil(totalLogs / limit);

    res.json({
      logs,
      pagination: {
        page,
        limit,
        totalLogs,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });
  } catch (err) {
    console.error('Error fetching logs:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get specific log with details
router.get('/logs/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const log = await EmailLog.findOne({ sessionId });

    if (!log) {
      return res.status(404).json({ error: 'Log not found' });
    }

    res.json(log);
  } catch (err) {
    console.error('Error fetching log:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get log statistics
router.get('/logs-stats', async (req, res) => {
  try {
    const stats = await EmailLog.getStatistics();
    res.json(stats[0] || {
      totalCampaigns: 0,
      totalEmails: 0,
      totalSent: 0,
      totalFailed: 0,
      completedCampaigns: 0,
      inProgressCampaigns: 0
    });
  } catch (err) {
    console.error('Error fetching log statistics:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete specific log
router.delete('/logs/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const result = await EmailLog.deleteOne({ sessionId });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Log not found' });
    }

    res.json({ message: 'Log deleted successfully' });
  } catch (err) {
    console.error('Error deleting log:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete all logs
router.delete('/logs', async (req, res) => {
  try {
    const result = await EmailLog.deleteMany({});
    res.json({
      message: `All ${result.deletedCount} logs deleted successfully`
    });
  } catch (err) {
    console.error('Error deleting all logs:', err);
    res.status(500).json({ error: err.message });
  }
});

// Download log as CSV
router.get('/logs/:sessionId/download', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const log = await EmailLog.findOne({ sessionId });

    if (!log) {
      return res.status(404).json({ error: 'Log not found' });
    }

    const rows = ['email,status,error,time'];
    log.entries.forEach(entry => {
      rows.push([
        entry.email,
        entry.status,
        entry.error ? '"' + entry.error.replace(/"/g, '""') + '"' : '',
        entry.time.toISOString()
      ].join(','));
    });

    const csv = rows.join('\n');

    res.setHeader('Content-disposition', `attachment; filename=emaillog-${sessionId}.csv`);
    res.set('Content-Type', 'text/csv');
    res.send(csv);
  } catch (err) {
    console.error('Error downloading log:', err);
    res.status(500).json({ error: err.message });
  }
});

// File Management Routes

// Get all uploaded files with pagination
router.get('/files', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'uploadDate';
    const sortOrder = req.query.sortOrder || 'desc';

    const files = await UploadedFile.findFilesWithPagination(page, limit, sortBy, sortOrder);
    const totalFiles = await UploadedFile.countDocuments();
    const totalPages = Math.ceil(totalFiles / limit);

    res.json({
      files,
      pagination: {
        page,
        limit,
        totalFiles,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });
  } catch (err) {
    console.error('Error fetching files:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get file statistics
router.get('/files-stats', async (req, res) => {
  try {
    const stats = await UploadedFile.getFileStatistics();
    res.json(stats[0] || {
      totalFiles: 0,
      totalEmails: 0,
      totalValidEmails: 0,
      totalSentEmails: 0,
      totalFailedEmails: 0,
      totalPendingEmails: 0,
      completedFiles: 0,
      processingFiles: 0
    });
  } catch (err) {
    console.error('Error fetching file statistics:', err);
    res.status(500).json({ error: err.message });
  }
});

// Download original file
router.get('/files/:sessionId/original', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const file = await UploadedFile.findOne({ sessionId });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (!fs.existsSync(file.storedPath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    res.download(file.storedPath, file.originalName);
  } catch (err) {
    console.error('Error downloading original file:', err);
    res.status(500).json({ error: err.message });
  }
});

// Download sent emails for a file
router.get('/files/:sessionId/sent', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const log = await EmailLog.findOne({ sessionId });

    if (!log) {
      return res.status(404).json({ error: 'Log not found' });
    }

    const sentEmails = log.entries
      .filter(entry => entry.status === 'sent')
      .map(entry => entry.email);

    const csv = ['email\n' + sentEmails.join('\n')];

    res.setHeader('Content-disposition', `attachment; filename=sent-emails-${sessionId}.csv`);
    res.set('Content-Type', 'text/csv');
    res.send(csv.join('\n'));
  } catch (err) {
    console.error('Error downloading sent emails:', err);
    res.status(500).json({ error: err.message });
  }
});

// Download failed emails for a file
router.get('/files/:sessionId/failed', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const log = await EmailLog.findOne({ sessionId });

    if (!log) {
      return res.status(404).json({ error: 'Log not found' });
    }

    const failedEmails = log.entries
      .filter(entry => entry.status === 'failed')
      .map(entry => `${entry.email},${entry.error || ''}`);

    const csv = ['email,error\n' + failedEmails.join('\n')];

    res.setHeader('Content-disposition', `attachment; filename=failed-emails-${sessionId}.csv`);
    res.set('Content-Type', 'text/csv');
    res.send(csv.join('\n'));
  } catch (err) {
    console.error('Error downloading failed emails:', err);
    res.status(500).json({ error: err.message });
  }
});

// Download pending emails for a file
router.get('/files/:sessionId/pending', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const file = await UploadedFile.findOne({ sessionId });
    const log = await EmailLog.findOne({ sessionId });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (!log) {
      return res.status(404).json({ error: 'Log not found' });
    }

    // Get all emails from the original file
    const originalEmails = await getRecipients(sessionId);

    // Get processed emails
    const processedEmails = log.entries.map(entry => entry.email);

    // Find pending emails (emails that haven't been processed yet)
    const pendingEmails = originalEmails.filter(email => !processedEmails.includes(email));

    const csv = ['email\n' + pendingEmails.join('\n')];

    res.setHeader('Content-disposition', `attachment; filename=pending-emails-${sessionId}.csv`);
    res.set('Content-Type', 'text/csv');
    res.send(csv.join('\n'));
  } catch (err) {
    console.error('Error downloading pending emails:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete all uploaded files
router.delete('/files/delete-all', async (req, res) => {
  console.log('🗑️ DELETE ALL FILES ROUTE HIT');
  try {
    // Get all files
    const files = await UploadedFile.find({});
    console.log(`📊 Found ${files.length} files to delete`);

    if (files.length === 0) {
      console.log('⚠️ No files to delete');
      return res.json({ message: 'No files to delete', deletedCount: 0 });
    }

    let deletedCount = 0;
    let failedCount = 0;

    // Delete each file from disk and database
    for (const file of files) {
      try {
        console.log(`🗑️ Deleting file: ${file.sessionId} - ${file.originalName}`);

        // Delete file from disk if it exists
        if (fs.existsSync(file.storedPath)) {
          fs.unlinkSync(file.storedPath);
          console.log(`✅ Deleted from disk: ${file.storedPath}`);
        } else {
          console.log(`⚠️ File not found on disk: ${file.storedPath}`);
        }

        // Delete from database
        await UploadedFile.deleteOne({ sessionId: file.sessionId });
        console.log(`✅ Deleted from database: ${file.sessionId}`);
        deletedCount++;
      } catch (err) {
        console.error(`❌ Error deleting file ${file.sessionId}:`, err);
        failedCount++;
      }
    }

    console.log(`✅ Delete all complete: ${deletedCount} deleted, ${failedCount} failed`);

    // Note: EmailLog is NOT deleted to preserve campaign history

    res.json({
      message: `Successfully deleted ${deletedCount} files. Campaign logs are preserved for history.`,
      deletedCount,
      failedCount
    });
  } catch (err) {
    console.error('❌ Error deleting all files:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete uploaded file
router.delete('/files/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const file = await UploadedFile.findOne({ sessionId });

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Delete file from disk
    if (fs.existsSync(file.storedPath)) {
      fs.unlinkSync(file.storedPath);
    }

    // Delete from database (only the file, keep the logs)
    await UploadedFile.deleteOne({ sessionId });
    // Note: EmailLog is NOT deleted to preserve campaign history

    res.json({ message: 'File deleted successfully. Campaign logs are preserved for history.' });
  } catch (err) {
    console.error('Error deleting file:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
