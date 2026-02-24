const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const sampleDir = path.join(__dirname, '..', 'uploads', 'sample');

// Ensure directory exists
if (!fs.existsSync(sampleDir)) {
    fs.mkdirSync(sampleDir, { recursive: true });
}

/**
 * @route GET /api/samples
 * @desc Get list of all HTML samples
 */
router.get('/api/samples', (req, res) => {
    try {
        if (!fs.existsSync(sampleDir)) {
            return res.json([]);
        }

        const files = fs.readdirSync(sampleDir);
        const sampleFiles = files
            .filter(file => file.endsWith('.html'))
            .map(file => {
                const filePath = path.join(sampleDir, file);
                const stats = fs.statSync(filePath);
                return {
                    name: file,
                    size: (stats.size / 1024).toFixed(2) + ' KB',
                    createdAt: stats.birthtime,
                    modifiedAt: stats.mtime
                };
            })
            .sort((a, b) => b.createdAt - a.createdAt);

        res.json(sampleFiles);
    } catch (error) {
        console.error('Error listing samples:', error);
        res.status(500).json({ error: 'Failed to list samples' });
    }
});

/**
 * @route GET /api/samples/download/:filename
 * @desc Download a specific HTML sample
 */
router.get('/api/samples/download/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(sampleDir, filename);

    // Security check: ensure the file is inside the sample directory
    if (!filePath.startsWith(sampleDir) || !fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }

    res.download(filePath, filename);
});

/**
 * @route GET /api/samples/view/:filename
 * @desc View a specific HTML sample in browser
 */
router.get('/api/samples/view/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(sampleDir, filename);

    if (!filePath.startsWith(sampleDir) || !fs.existsSync(filePath)) {
        return res.status(404).send('File not found');
    }

    res.sendFile(filePath);
});

/**
 * @route DELETE /api/samples/:filename
 * @desc Delete a specific HTML sample
 */
router.delete('/api/samples/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(sampleDir, filename);

    if (!filePath.startsWith(sampleDir) || !fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }

    try {
        fs.unlinkSync(filePath);
        res.json({ success: true, message: 'File deleted' });
    } catch (error) {
        console.error('Error deleting sample:', error);
        res.status(500).json({ error: 'Failed to delete file' });
    }
});

/**
 * @route GET /samples
 * @desc Render the samples page
 */
router.get('/samplesaa', (req, res) => {
    res.render('sample', { title: 'HTML Samples', user: req.user });
});

module.exports = router;
