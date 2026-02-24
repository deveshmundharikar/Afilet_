const mongoose = require('mongoose');
const EmailLog = require('./models/EmailLog');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    const logs = await EmailLog.find({}).sort({createdAt: -1}).limit(2);
    console.log(logs.map(l => ({ 
      session: l.sessionId, 
      total: l.totalRecipients, 
      sent: l.sentCount, 
      pending: l.pendingCount 
    })));
    process.exit(0);
  });
