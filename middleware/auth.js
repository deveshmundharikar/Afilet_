const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';

/**
 * Middleware to verify JWT token from cookies
 * Protects routes from unauthorized access
 */
function authenticateToken(req, res, next) {
    const token = req.cookies.auth_token;

    if (!token) {
        // For API requests, return JSON
        if (req.path.startsWith('/api') || req.xhr || req.headers.accept?.includes('application/json')) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required',
                redirect: '/'
            });
        }
        // For page requests, redirect to login
        return res.redirect('/');
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = {
            email: decoded.email,
            name: decoded.name
        };
        next();
    } catch (err) {
        console.error('[AUTH] Token verification failed:', err.message);
        res.clearCookie('auth_token');

        // For API requests, return JSON
        if (req.path.startsWith('/api') || req.xhr || req.headers.accept?.includes('application/json')) {
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired token',
                redirect: '/'
            });
        }
        // For page requests, redirect to login
        return res.redirect('/');
    }
}

/**
 * Middleware to check if user is already authenticated
 * Redirects to dashboard if already logged in
 */
function redirectIfAuthenticated(req, res, next) {
    const token = req.cookies.auth_token;

    if (!token) {
        return next();
    }

    try {
        jwt.verify(token, JWT_SECRET);
        // User is authenticated, redirect to interface
        return res.redirect('/interface');
    } catch (err) {
        // Token is invalid, clear it and continue
        res.clearCookie('auth_token');
        next();
    }
}

module.exports = {
    authenticateToken,
    redirectIfAuthenticated
};
