require('dotenv').config();
const emailQueue = require('./queue');
const nodemailer = require('nodemailer');
const createRedisClient = require('../config/redis');
const client = createRedisClient();
const EmailLog = require('../models/EmailLog');
const UploadedFile = require('../models/UploadedFile');
const ImapTestResult = require('../models/ImapTestResult');
const { generateMessageId } = require('../utils/messageIdGenerator');
const { convert: convertHtmlToText } = require('html-to-text');

// Connect to MongoDB
const mongoose = require('mongoose');
const connectMongoDB = require('../config/mongodb');

// Initialize MongoDB connection
connectMongoDB();

// Get concurrency from environment variable (set in PM2 config)
const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY) || 20;

// Production mode - reduce logging
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const log = IS_PRODUCTION ? () => { } : console.log;
const logError = console.error; // Always log errors

console.log(`🚀 Email worker started with concurrency: ${CONCURRENCY}`);
console.log(`📧 This worker can process ${CONCURRENCY} emails simultaneously`);

// Pre-compile regex patterns for better performance
const TEMPLATE_PATTERNS = {
  fromName: /\{\{FromName\}\}/g,
  toEmail: /\{\{ToEmail\}\}/g,
  subjectLine: /\{\{SubjectLine\}\}/g,
  fromEmail: /\{\{FromEmail\}\}/g,
  messageId: /\{\{MessageId\}\}/g,
  rfcDate: /\[\[RFC_Date_EST\]\]/g
};

// SMTP transporter cache for connection pooling
// Key: JSON.stringify(smtp config), Value: transporter instance
const transporterCache = new Map();

// Helper function to get or create a pooled transporter
function getTransporter(smtp) {
  const key = JSON.stringify(smtp);

  if (!transporterCache.has(key)) {
    log('Creating new SMTP transporter with connection pooling');
    const transporter = nodemailer.createTransport({
      ...smtp,
      pool: true, // Enable connection pooling
      maxConnections: 10, // Increased to 10 for better concurrency
      maxMessages: 100, // Avoid forced reconnections to save CPU
      rateDelta: 1000,
      rateLimit: 15 // Increased rate limit
    });

    transporterCache.set(key, transporter);

    // Clean up transporter on error
    transporter.on('error', (err) => {
      logError('Transporter error:', err.message);
      transporterCache.delete(key);
    });
  }

  return transporterCache.get(key);
}

// Helper function to replace template variables in a string (optimized)
const replaceTemplateVars = (str, data) => {
  if (!str || typeof str !== 'string') return str;

  // Generate unique Message-ID if needed
  const messageId = `<${Date.now()}.${Math.random().toString(36).substr(2, 9)}@${data.fromEmail?.split('@')[1] || 'mail.local'}>`;

  // Generate RFC Date
  const rfcDate = new Date().toUTCString();

  // Use pre-compiled patterns for faster replacement
  return str
    .replace(TEMPLATE_PATTERNS.fromName, data.fromName || '')
    .replace(TEMPLATE_PATTERNS.toEmail, data.toEmail || '')
    .replace(TEMPLATE_PATTERNS.subjectLine, data.subjectLine || '')
    .replace(TEMPLATE_PATTERNS.fromEmail, data.fromEmail || '')
    .replace(TEMPLATE_PATTERNS.messageId, messageId)
    .replace(TEMPLATE_PATTERNS.rfcDate, rfcDate);
};

// Process emails with concurrency
emailQueue.process(CONCURRENCY, async (job) => {
  log(`Processing job ${job.id} for email: ${job.data.email}`);

  const { smtp, email, from, subject, message, isHtml, headers, templateData, logKey, sessionId, messageIdTemplate, senderDomain } = job.data;

  try {
    // Get or create pooled transporter (reuses connections)
    const transporter = getTransporter(smtp);

    // Replace template variables in custom headers
    let processedHeaders = {};

    if (headers && Object.keys(headers).length > 0 && templateData) {
      for (const [key, value] of Object.entries(headers)) {
        processedHeaders[key] = replaceTemplateVars(value, templateData);
      }
      log('✅ Template variables replaced in headers');
    } else {
      processedHeaders = headers || {};
    }

    // Generate unique Message-ID if template is provided
    if (messageIdTemplate && senderDomain) {
      const uniqueMessageId = generateMessageId(messageIdTemplate, senderDomain);
      processedHeaders['Message-ID'] = uniqueMessageId;
      log(`Generated unique Message-ID: ${uniqueMessageId}`);
    }

    // Check if custom From header is provided
    let customFrom = from;
    let customHeaders = {};

    if (processedHeaders && Object.keys(processedHeaders).length > 0) {
      customHeaders = { ...processedHeaders };

      // Check for From header (case-insensitive)
      const fromHeaderKey = Object.keys(customHeaders).find(
        key => key.toLowerCase() === 'from'
      );

      if (fromHeaderKey) {
        customFrom = customHeaders[fromHeaderKey];
        delete customHeaders[fromHeaderKey];
        log(`Using custom From header: ${customFrom}`);
      }
    }

    const mailOptions = {
      from: customFrom,
      to: email,
      subject
    };
    if (isHtml) {
      mailOptions.html = message;
      try {
        // Automatically create a plain text version from the HTML to improve deliverability
        mailOptions.text = convertHtmlToText(message, {
          wordwrap: 130,
          selectors: [
            { selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
            { selector: 'img', format: 'skip' }
          ]
        });
      } catch (err) {
        logError('Error converting HTML to text:', err);
        // Basic fallback if conversion fails
        mailOptions.text = message.replace(/<[^>]*>?/gm, '');
      }
    } else {
      mailOptions.text = message;
    }

    // Add remaining custom headers if any
    if (Object.keys(customHeaders).length > 0) {
      mailOptions.headers = customHeaders;
    }

    await transporter.sendMail(mailOptions);

    log(`✅ Email sent successfully to ${email}`);

    // Log success to MongoDB
    if (sessionId) {
      try {
        const updateResult = await EmailLog.updateOne(
          { sessionId },
          {
            $inc: { sentCount: 1, pendingCount: -1 },
            $push: {
              entries: {
                email: email,
                status: 'sent',
                time: new Date()
              }
            }
          }
        );
        if (updateResult.matchedCount > 0) {
          log(`✅ EmailLog updated for ${email}`);
        } else {
          logError(`⚠️ EmailLog not found for sessionId: ${sessionId}`);
        }

        // Update file statistics
        const originalSessionId = job.data.originalSessionId || sessionId;
        await UploadedFile.findOneAndUpdate(
          { sessionId: originalSessionId },
          { $inc: { sentEmails: 1, pendingEmails: -1 } }
        );

        // Update ImapTestResult with actual Message-ID for test emails
        if (sessionId.startsWith('test-')) {
          // Extract the actual Message-ID that was sent
          const actualMessageId = customHeaders['Message-ID'] || mailOptions.messageId || 'unknown';

          // Update the test result with the actual Message-ID
          // Match by testEmail and placeholder messageId pattern
          const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const updateResult = await ImapTestResult.findOneAndUpdate(
            {
              testEmail: email,
              status: 'pending',
              messageId: { $regex: `^pending-${sessionId}-${escapedEmail}-` }
            },
            {
              messageId: actualMessageId,
              $set: { sentAt: new Date() }
            },
            { sort: { createdAt: -1 } } // Update the most recent pending record
          );

          if (updateResult) {
            log(`✅ Updated test record for ${email} with Message-ID: ${actualMessageId}`);
          } else {
            logError(`⚠️ Could not find test record to update for ${email}`);
          }
        }
      } catch (logErr) {
        logError('Error logging to MongoDB:', logErr);
      }
    }

    // Also log to Redis for backward compatibility
    await client.rpush(logKey, JSON.stringify({ email, status: 'sent', time: Date.now() }));
    // done(); - removed as async function handles completion automatically
  } catch (err) {
    logError(`❌ Failed to send email to ${email}:`, err.message);

    // Log failure to MongoDB
    if (sessionId) {
      try {
        await EmailLog.updateOne(
          { sessionId },
          {
            $inc: { failedCount: 1, pendingCount: -1 },
            $push: {
              entries: {
                email: email,
                status: 'failed',
                error: err.message,
                time: new Date()
              }
            }
          }
        );

        // Update file statistics
        const originalSessionId = job.data.originalSessionId || sessionId;
        await UploadedFile.findOneAndUpdate(
          { sessionId: originalSessionId },
          { $inc: { failedEmails: 1, pendingEmails: -1 } }
        );
      } catch (logErr) {
        logError('Error logging to MongoDB:', logErr);
      }
    }

    // Also log to Redis for backward compatibility
    await client.rpush(logKey, JSON.stringify({ email, status: 'failed', error: err.message, time: Date.now() }));
    // done(err); - throwing error for async function
    throw err;
  }
});

// Add queue event listeners for debugging
emailQueue.on('completed', (job) => {
  log(`✅ Job ${job.id} completed successfully`);
});

emailQueue.on('failed', (job, err) => {
  logError(`❌ Job ${job.id} failed:`, err.message);
});

emailQueue.on('error', (err) => {
  logError('❌ Queue error:', err);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('📴 Received SIGTERM, closing transporters and shutting down gracefully...');

  // Close all transporters
  for (const [key, transporter] of transporterCache.entries()) {
    await transporter.close();
    console.log('Closed transporter');
  }

  await emailQueue.close();
  process.exit(0);
}); 