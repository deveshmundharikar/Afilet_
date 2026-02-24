require('dotenv').config();
const mongoose = require('mongoose');
const ImapTestResult = require('../models/ImapTestResult');

async function migrateTestResults() {
    try {
        // Connect to MongoDB with timeout
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/bulk-email-sender';
        console.log('📡 Connecting to MongoDB...');
        console.log('   URI:', mongoUri);

        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 10000
        });
        console.log('✅ Connected to MongoDB');

        // Find all test results without userId
        console.log('🔍 Checking for test results without userId...');
        const resultsWithoutUserId = await ImapTestResult.countDocuments({ userId: { $exists: false } });
        console.log(`📊 Found ${resultsWithoutUserId} test results without userId`);

        if (resultsWithoutUserId === 0) {
            console.log('✅ No migration needed - all test results already have userId');
            await mongoose.disconnect();
            process.exit(0);
        }

        // Update all test results without userId
        console.log('🔄 Updating test results...');
        const result = await ImapTestResult.updateMany(
            { userId: { $exists: false } },
            { $set: { userId: 'legacy-user' } }
        );

        console.log(`✅ Migration complete!`);
        console.log(`   - Modified: ${result.modifiedCount} documents`);
        console.log(`   - Matched: ${result.matchedCount} documents`);
        console.log('');
        console.log('ℹ️  Note: Legacy test results now have userId="legacy-user"');
        console.log('   These results will not be visible to any current user.');
        console.log('   You can delete them manually if needed.');

        await mongoose.disconnect();
        console.log('📡 Disconnected from MongoDB');
        process.exit(0);

    } catch (error) {
        console.error('❌ Migration failed:', error.message);
        console.error('   Full error:', error);
        try {
            await mongoose.disconnect();
        } catch (e) {
            // Ignore disconnect errors
        }
        process.exit(1);
    }
}

// Run migration
console.log('🚀 Starting migration...');
migrateTestResults();
