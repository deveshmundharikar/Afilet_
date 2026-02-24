const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

// Authorized users
const AUTHORIZED_USERS = [
    { email: 'tejas.bansod.work@gmail.com', name: 'Tejas Bansod' },
    { email: 'akshay.ulhalkar@gmail.com', name: 'akshay ulhalkar' },
    { email: 'rooknighty@gmail.com', name: 'rookie yt' }
   

];

// OTP storage (in production, use Redis with TTL)
const otpStore = new Map();

// JWT Secret (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';

// Create nodemailer transporter
function createTransporter() {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true' || false, // true for 465, false for other ports
        auth: {
            user: process.env.SMTP_USER || 'your-email@gmail.com',
            pass: process.env.SMTP_PASS || 'your-app-password'
        }
    });
}

// Configure Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://bulk-email-sender.duckdns.org/auth/google/callback'
    },
        async (accessToken, refreshToken, profile, done) => {
            try {
                // Get email from Google profile
                const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;

                if (!email) {
                    return done(null, false, { message: 'No email found in Google profile' });
                }

                // Check if user is authorized
                const user = AUTHORIZED_USERS.find(u => u.email.toLowerCase() === email.toLowerCase());

                if (!user) {
                    console.log(`[GOOGLE AUTH] Unauthorized login attempt: ${email}`);
                    return done(null, false, { message: 'Unauthorized: Your email is not in the authorized users list' });
                }

                console.log(`[GOOGLE AUTH] Authorized user logged in: ${email}`);
                return done(null, { email: user.email, name: user.name });
            } catch (error) {
                console.error('[GOOGLE AUTH] Error:', error);
                return done(error, null);
            }
        }));
} else {
    console.warn('[AUTH] Google OAuth credentials (GOOGLE_CLIENT_ID/SECRET) not found. Google login will be disabled.');
}

// Serialize user for session
passport.serializeUser((user, done) => {
    done(null, user);
});

// Deserialize user from session
passport.deserializeUser((user, done) => {
    done(null, user);
});

// Route to send OTP
router.post('/send-otp', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        // Check if user is authorized
        const user = AUTHORIZED_USERS.find(u => u.email === email);
        if (!user) {
            return res.status(403).json({ success: false, message: 'Unauthorized user' });
        }

        // Generate a random 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        // Store OTP with expiration (5 minutes)
        otpStore.set(email, {
            otp,
            expires: Date.now() + 5 * 60 * 1000,
            attempts: 0
        });

        console.log(`[OTP DEBUG] OTP for ${email} is: ${otp}`);

        // Send OTP via email
        try {
            const transporter = createTransporter();

            // Read favicon as base64 for embedding
            const fs = require('fs');
            const path = require('path');
            const faviconPath = path.join(__dirname, '../public/images/favicon.ico');
            let faviconBase64 = '';

            try {
                const faviconBuffer = fs.readFileSync(faviconPath);
                faviconBase64 = faviconBuffer.toString('base64');
            } catch (err) {
                console.log('[OTP] Could not read favicon, using emoji instead');
            }


            await transporter.sendMail({
                from: `"Bulk Email Sender" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
                to: email,
                subject: 'Your Login OTP - Bulk Email Sender',
                html: `
                    <!DOCTYPE html>
                    <html lang="en">
                    <head>
                        <meta charset="UTF-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <meta http-equiv="X-UA-Compatible" content="IE=edge">
                        <title>Login OTP</title>
                        <style>
                            @media only screen and (max-width: 600px) {
                                .email-container {
                                    width: 100% !important;
                                    max-width: 100% !important;
                                }
                                .content-padding {
                                    padding: 20px 15px !important;
                                }
                                .header-padding {
                                    padding: 30px 20px !important;
                                }
                                .otp-text {
                                    font-size: 32px !important;
                                    letter-spacing: 5px !important;
                                }
                                .otp-box {
                                    padding: 20px !important;
                                }
                                h1 {
                                    font-size: 22px !important;
                                }
                                h2 {
                                    font-size: 18px !important;
                                }
                                .logo-img {
                                    width: 50px !important;
                                    height: 50px !important;
                                }
                            }
                        </style>
                    </head>
                    <body style="margin: 0; padding: 0; background-color: #f4f7fa; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f7fa; padding: 20px 10px;">
                            <tr>
                                <td align="center">
                                    <table class="email-container" width="600" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); max-width: 600px; width: 100%;">
                                        <!-- Header with Gradient and Icon -->
                                        <tr>
                                            <td class="header-padding" style="background: linear-gradient(135deg, #007bff 0%, #0056b3 100%); padding: 40px 30px; text-align: center;">
                                                <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">
                                                    Bulk Email Sender
                                                </h1>
                                                <p style="color: #e7f1ff; margin: 10px 0 0 0; font-size: 14px;">Secure Login Verification</p>
                                            </td>
                                        </tr>
                                        
                                        <!-- Content -->
                                        <tr>
                                            <td class="content-padding" style="padding: 40px 30px;">
                                                <h2 style="color: #343a40; margin: 0 0 20px 0; font-size: 22px; font-weight: 600;">
                                                    Hello ${user.name}! 👋
                                                </h2>
                                                
                                                <p style="color: #6c757d; line-height: 1.6; margin: 0 0 25px 0; font-size: 15px;">
                                                    You've requested to log in to your Bulk Email Sender Interface. Please use the One-Time Password (OTP) below to complete your authentication:
                                                </p>
                                                
                                                <!-- OTP Box -->
                                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 30px 0;">
                                                    <tr>
                                                        <td align="center">
                                                            <table cellpadding="0" cellspacing="0" border="0" class="otp-box" style="background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); border: 2px dashed #007bff; border-radius: 10px; padding: 30px; margin: 0 auto;">
                                                                <tr>
                                                                    <td align="center">
                                                                        <p style="color: #6c757d; margin: 0 0 10px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">Your OTP Code</p>
                                                                        <h1 class="otp-text" style="color: #007bff; margin: 0; font-size: 42px; letter-spacing: 8px; font-weight: 700; font-family: 'Courier New', monospace;">
                                                                            ${otp}
                                                                        </h1>
                                                                    </td>
                                                                </tr>
                                                            </table>
                                                        </td>
                                                    </tr>
                                                </table>
                                                
                                                <!-- Important Info -->
                                                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #fff3cd; border-left: 4px solid #ffc107; border-radius: 6px; margin: 25px 0;">
                                                    <tr>
                                                        <td style="padding: 15px;">
                                                            <p style="color: #856404; margin: 0; font-size: 14px; line-height: 1.5;">
                                                                ⏰ <strong>Important:</strong> This OTP will expire in <strong>5 minutes</strong> for security reasons.
                                                            </p>
                                                        </td>
                                                    </tr>
                                                </table>
                                                
                                                <p style="color: #6c757d; line-height: 1.6; margin: 25px 0 0 0; font-size: 14px;">
                                                    If you didn't request this OTP, please ignore this email or contact +91 9307349162 if you have concerns about your account security.
                                                </p>
                                            </td>
                                        </tr>
                                        
                                        <!-- Security Tips -->
                                        <tr>
                                            <td class="content-padding" style="background-color: #f8f9fa; padding: 25px 30px; border-top: 1px solid #dee2e6;">
                                                <h3 style="color: #495057; margin: 0 0 15px 0; font-size: 16px; font-weight: 600;">
                                                    🛡️ Security Tips
                                                </h3>
                                                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                                                    <tr>
                                                        <td style="color: #6c757d; font-size: 13px; line-height: 1.8; padding: 3px 0;">• Never share your OTP with anyone</td>
                                                    </tr>
                                                    <tr>
                                                        <td style="color: #6c757d; font-size: 13px; line-height: 1.8; padding: 3px 0;">• Always verify the sender's email address</td>
                                                    </tr>
                                                    <tr>
                                                        <td style="color: #6c757d; font-size: 13px; line-height: 1.8; padding: 3px 0;">• Use a secure internet connection when logging in</td>
                                                    </tr>
                                                </table>
                                            </td>
                                        </tr>
                                        
                                        <!-- Footer -->
                                        <tr>
                                            <td style="background-color: #343a40; padding: 25px 30px; text-align: center;">
                                                <p style="color: #adb5bd; margin: 0 0 10px 0; font-size: 13px;">
                                                    © 2026 Bulk Email Sender. All rights reserved.
                                                </p>
                                                <p style="color: #6c757d; margin: 0; font-size: 12px;">
                                                    This is an automated message, please do not reply to this email.
                                                </p>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                            </tr>
                        </table>
                    </body>
                    </html>
                `
            });
            console.log(`[OTP] Email sent successfully to ${email}`);
        } catch (emailError) {
            console.error('[OTP] Email sending failed:', emailError.message);
            // Continue anyway for development - OTP is logged to console
        }

        res.json({ success: true, message: 'OTP sent successfully!' });
    } catch (err) {
        console.error('Error sending OTP:', err);
        res.status(500).json({ success: false, message: 'Failed to send OTP' });
    }
});

// Route to verify OTP and login
router.post('/login', async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({ success: false, message: 'Email and OTP are required' });
        }

        // Check if user is authorized
        const user = AUTHORIZED_USERS.find(u => u.email === email);
        if (!user) {
            return res.status(403).json({ success: false, message: 'Unauthorized user' });
        }

        // Get stored OTP
        const storedOtpData = otpStore.get(email);

        if (!storedOtpData) {
            return res.status(400).json({ success: false, message: 'OTP not found. Please request a new one.' });
        }

        // Check if OTP expired
        if (Date.now() > storedOtpData.expires) {
            otpStore.delete(email);
            return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
        }

        // Check attempts (max 3)
        if (storedOtpData.attempts >= 5) {
            otpStore.delete(email);
            return res.status(400).json({ success: false, message: 'Too many failed attempts. Please request a new OTP.' });
        }

        // Verify OTP
        if (storedOtpData.otp !== otp) {
            storedOtpData.attempts++;
            return res.status(400).json({
                success: false,
                message: `Invalid OTP. ${3 - storedOtpData.attempts} attempts remaining.`
            });
        }

        // OTP is valid - delete it
        otpStore.delete(email);

        // Generate JWT token (valid for 1 day)
        const token = jwt.sign(
            {
                email: user.email,
                name: user.name
            },
            JWT_SECRET,
            { expiresIn: '1d' }
        );

        // Set HTTP-only cookie
        res.cookie('auth_token', token, {
            httpOnly: true,
            secure: false, // Allow over HTTP for VPS usage
            maxAge: 24 * 60 * 60 * 1000, // 1 day
            sameSite: 'lax'
        });

        console.log(`[AUTH] User ${email} logged in successfully`);

        res.json({
            success: true,
            message: 'Login successful',
            user: {
                email: user.email,
                name: user.name
            }
        });
    } catch (err) {
        console.error('Error during login:', err);
        res.status(500).json({ success: false, message: 'Login failed' });
    }
});

// Route to logout
router.post('/logout', (req, res) => {
    res.clearCookie('auth_token');
    res.json({ success: true, message: 'Logged out successfully' });
});

// Route to check auth status
router.get('/check-auth', (req, res) => {
    const token = req.cookies.auth_token;

    if (!token) {
        return res.json({ authenticated: false });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        res.json({
            authenticated: true,
            user: {
                email: decoded.email,
                name: decoded.name
            }
        });
    } catch (err) {
        res.clearCookie('auth_token');
        res.json({ authenticated: false });
    }
});


// Google OAuth Routes
// Initiate Google OAuth login
router.get('/auth/google', (req, res, next) => {
    // Check if Google Auth is configured
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        console.error('[AUTH] Google login attempted but credentials are missing');
        return res.status(503).send('Google Login is not configured on this server. Please contact support.');
    }

    // Check if user is already logged in
    const token = req.cookies.auth_token;

    if (token) {
        try {
            // Verify the token
            jwt.verify(token, JWT_SECRET);
            // If valid, redirect to interface
            console.log('[GOOGLE AUTH] User already logged in, redirecting to interface');
            return res.redirect('/interface');
        } catch (err) {
            // Token invalid, continue with Google login
            console.log('[GOOGLE AUTH] Invalid token, proceeding with Google login');
        }
    }

    // Proceed with Google OAuth
    next();
}, passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false  // We'll use JWT instead of sessions
}));

// Google OAuth callback
router.get('/auth/google/callback',
    passport.authenticate('google', {
        session: false,
        failureRedirect: '/?error=unauthorized'
    }),
    (req, res) => {
        try {
            // Generate JWT token
            const token = jwt.sign(
                { email: req.user.email, name: req.user.name },
                JWT_SECRET,
                { expiresIn: '1d' }
            );

            // Set HTTP-only cookie
            res.cookie('auth_token', token, {
                httpOnly: true,
                secure: false, // Allow over HTTP for VPS usage
                sameSite: 'lax',
                maxAge: 24 * 60 * 60 * 1000 // 1 day
            });

            console.log(`[GOOGLE AUTH] JWT token generated for ${req.user.email}`);

            // Redirect to interface
            res.redirect('/interface');
        } catch (error) {
            console.error('[GOOGLE AUTH] Error generating token:', error);
            res.redirect('/?error=auth_failed');
        }
    }
);

module.exports = router;
