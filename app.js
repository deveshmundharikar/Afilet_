// Load environment variables first
require('dotenv').config();

const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const sendEmailsRouter = require('./routes/sendemails');
const systemHealthRouter = require('./routes/system-health');
const imapRouter = require('./routes/imap');
const authRouter = require('./routes/auth');
const apiRouter = require('./routes/api');
const connectMongoDB = require('./config/mongodb');
const { authenticateToken, redirectIfAuthenticated } = require('./middleware/auth');
const passport = require('passport');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.urlencoded({ extended: true, limit: '500mb' }));
app.use(bodyParser.json({ limit: '500mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Passport (we're not using sessions, just for OAuth flow)
app.use(passport.initialize());

// Connect to MongoDB
connectMongoDB();

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Public routes (no authentication required)
app.get('/', redirectIfAuthenticated, (req, res) => {
  res.render('login', { title: 'Login' });
});

// Auth routes (must be before protected routes)
app.use('/', authRouter);

// Protected routes (authentication required)
app.get('/interface', authenticateToken, (req, res) => {
  res.render('index', { title: 'Bulk Email Sender', user: req.user });
});
app.use('/', authenticateToken, sendEmailsRouter);
app.use('/', authenticateToken, systemHealthRouter);
app.use('/imap', authenticateToken, imapRouter);
app.use('/', authenticateToken, apiRouter);

// 404 handler (should be last)
app.use((req, res) => {
  res.status(404).render('404');
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});