const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config();
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps, curl, etc.)
        if (!origin) return callback(null, true);
        
        // Allow file:// protocol for local development
        if (origin.startsWith('file://')) return callback(null, true);
        
        // Check against allowed origins
        const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5500').split(',');
        if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV === 'development') {
            return callback(null, true);
        }
        
        return callback(new Error('Not allowed by CORS'), false);
    },
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const { RateLimiterMemory } = require('rate-limiter-flexible');
const rateLimiter = new RateLimiterMemory({
    keyPrefix: 'email_service',
    points: parseInt(process.env.EMAIL_RATE_LIMIT) || 100, // Number of emails
    duration: 3600, // Per hour
});

// Create SMTP transporter for privateemail.com
const createTransporter = () => {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'mail.privateemail.com',
        port: parseInt(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        },
        tls: {
            rejectUnauthorized: false,
            minVersion: 'TLSv1.2'
        },
        pool: true, // Enable connection pooling
        maxConnections: 1, // Use single connection for stability
        maxMessages: 10,   // Reduced for better stability
        // Add timeout settings to prevent hanging
        connectionTimeout: 60000, // 60 seconds
        greetingTimeout: 30000,   // 30 seconds
        socketTimeout: 60000     // 60 seconds
    });
};

let transporter;

// Function to initialize transporter with retry logic
const initializeTransporter = async () => {
    try {
        transporter = createTransporter();
        console.log('📧 SMTP transporter initialized successfully');
        return true;
    } catch (error) {
        console.error('❌ Failed to initialize SMTP transporter:', error);
        return false;
    }
};

// Initialize transporter on startup
const startupInit = async () => {
    const initialized = await initializeTransporter();
    if (!initialized) {
        console.error('❌ Failed to initialize email service');
        // Don't exit, allow service to run without email functionality
        return;
    }

    // Verify SMTP connection on startup with error handling
    try {
        await transporter.verify();
        console.log('✅ SMTP server is ready to send emails');
    } catch (error) {
        console.error('❌ SMTP connection verification failed:', error.message);
        console.log('📧 Email service will continue but emails may not be sent properly');
        // Don't exit, continue running for other functionality
    }
};

// Start initialization
startupInit();

// Helper function to ensure transporter is available
const ensureTransporter = async () => {
    if (!transporter) {
        const initialized = await initializeTransporter();
        if (!initialized) {
            throw new Error('Email service not available - SMTP transporter could not be initialized');
        }
    }
    return transporter;
};

// Delivery log for tracking sent emails
const deliveryLog = [];

// Template rendering helper
const Handlebars = require('handlebars');

// Helper for conditional rendering
Handlebars.registerHelper('if', function(conditional, options) {
    if (conditional) {
        return options.fn(this);
    } else {
        return options.inverse(this);
    }
});

// Helper for string comparison
Handlebars.registerHelper('equals', function(a, b, options) {
    if (a === b) {
        return options.fn(this);
    } else {
        return options.inverse(this);
    }
});

// Email templates
const templates = {
    approvalNotification: {
        subject: 'Access Request Approval Required - {{referenceNumber}}',
        html: `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin: 0; padding: 0; background-color: #f4f4f4; font-family: Arial, sans-serif;">
                <div style="max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header -->
                    <div style="background: linear-gradient(135deg, #2c3e50, #34495e); color: white; padding: 30px 20px; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px; font-weight: 600;">Access Request Approval Required</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">Dreamex Datalab HSE System</p>
                    </div>
                    
                    <!-- Content -->
                    <div style="padding: 30px 20px; background: #f8f9fa;">
                        <p style="color: #2c3e50; font-size: 16px; margin: 0 0 20px 0;">Dear {{approverName}},</p>
                        <p style="color: #555; margin: 0 0 25px 0;">A {{#if isUpdate}}updated{{else}}new{{/if}} access request requires your approval:</p>
                        
                        <!-- Request Details Card -->
                        <div style="background: white; border-radius: 8px; padding: 25px; margin: 25px 0; border-left: 4px solid #3498db;">
                            <h3 style="color: #2c3e50; margin: 0 0 15px 0; font-size: 18px;">Request Details</h3>
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600; width: 30%;">Reference Number:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{referenceNumber}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Requester:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{requesterName}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Purpose:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{purpose}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Department:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{department}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Company:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{company}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Access Period:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{startDate}} to {{endDate}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Priority:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{priority}}</td>
                                </tr>
                            </table>
                        </div>
                        
                        <!-- Action Button -->
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="{{approvalLink}}" 
                               style="background: linear-gradient(135deg, #27ae60, #2ecc71); 
                                      color: white; 
                                      padding: 15px 30px; 
                                      text-decoration: none; 
                                      border-radius: 6px; 
                                      display: inline-block; 
                                      font-weight: 600;
                                      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);">
                                📋 Review and Approve Request
                            </a>
                        </div>
                        
                        <!-- Footer -->
                        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
                            <p style="color: #666; font-size: 12px; text-align: center; margin: 0;">
                                This is an automated notification from the Dreamex Datalab HSE System.<br>
                                Please do not reply to this email. For support, contact <a href="mailto:info@dreamexdatalab.com" style="color: #3498db;">info@dreamexdatalab.com</a>
                            </p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `
    },

    interviewReport: {
        subject: 'Interview Report - {{candidateName}} ({{position}})',        html: `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin: 0; padding: 0; background-color: #f4f4f4; font-family: Arial, sans-serif;">
                <div style="max-width: 700px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <div style="background: linear-gradient(135deg, #2c3e50, #34495e); color: white; padding: 30px 20px; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px; font-weight: 600;">Interview Report</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">Dreamex Datalab Recruitment System</p>
                    </div>
                    <div style="padding: 30px 20px;">
                        <div style="margin: 20px 0; padding: 15px; background: #f8f9fa; border-radius: 5px;">
                            <h3 style="color: #2c3e50; margin: 0 0 15px 0; font-size: 18px;">📋 Candidate Information</h3>
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600; width: 30%;">Name:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{candidateName}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Position Applied:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{position}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Interview Date:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{interviewDate}}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Interviewer:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">{{interviewer}}</td>
                                </tr>
                            </table>
                        </div>
                        <div style="margin: 20px 0; padding: 15px; background: #f8f9fa; border-radius: 5px;">
                            <h3 style="color: #2c3e50; margin: 0 0 15px 0; font-size: 18px;">⭐ Overall Assessment</h3>
                            <div style="text-align: center; margin: 20px 0;">
                                <div style="display: inline-block; padding: 15px 25px; background: {{overallScoreColor}}; color: white; border-radius: 50px; font-size: 18px; font-weight: bold;">
                                    {{overallScore}}/10
                                </div>
                                <p style="margin: 10px 0; color: #666;">{{overallRecommendation}}</p>
                            </div>
                        </div>
                        {{#if interviewNotes}}
                        <div style="margin: 20px 0; padding: 15px; background: #f8f9fa; border-radius: 5px;">
                            <h3 style="color: #2c3e50; margin: 0 0 15px 0; font-size: 18px;">📝 Interview Notes</h3>
                            <div style="background: white; padding: 15px; border-radius: 5px; white-space: pre-line;">{{interviewNotes}}</div>
                        </div>
                        {{/if}}
                        <div style="margin: 20px 0; padding: 15px; background: {{recommendationColor}}; color: {{recommendationTextColor}}; border-radius: 5px;">
                            <h3 style="margin: 0 0 15px 0; font-size: 18px;">🎯 Final Recommendation</h3>
                            <p style="margin: 0; font-size: 16px; font-weight: 600;">{{finalRecommendation}}</p>
                            {{#if recommendationReason}}
                            <p style="margin: 10px 0 0 0; opacity: 0.9;">{{recommendationReason}}</p>
                            {{/if}}
                        </div>
                        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; text-align: center;">
                            <p style="color: #666; font-size: 12px; margin: 0;">
                                This report was generated on {{generatedDate}}<br>
                                Dreamex Datalab Recruitment System - Confidential Document
                            </p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `
    }
};

// API key validation middleware
const validateApiKey = (req, res, next) => {
    const apiKey = req.headers['x-api-key'] || req.body.apiKey;
    if (!apiKey || apiKey !== process.env.API_KEY) {
        return res.status(401).json({ error: 'Unauthorized: Invalid API key' });
    }
    next();
};

// Rate limiting middleware
const rateLimitMiddleware = async (req, res, next) => {
    try {
        const clientId = req.ip || 'default';
        await rateLimiter.consume(clientId);
        next();
    } catch (rejRes) {
        const msBeforeNext = rejRes.msBeforeNext || 3600000;
        res.set('Retry-After', Math.round(msBeforeNext / 1000));
        res.status(429).json({ 
            error: 'Too many email requests',
            retryAfter: Math.round(msBeforeNext / 1000)
        });
    }
};

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        service: 'email-notification-service',
        timestamp: new Date().toISOString(),
        smtpReady: !!transporter
    });
});

// SMTP health check endpoint
app.get('/health/smtp', validateApiKey, async (req, res) => {
    try {
        if (!transporter) {
            const initialized = await initializeTransporter();
            if (!initialized) {
                throw new Error('Failed to initialize SMTP transporter');
            }
        }
        
        await transporter.verify();
        res.json({ status: 'healthy', message: 'SMTP server is connected and ready' });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            message: 'SMTP server connection failed',
            error: error.message
        });
    }
});

// Send approval notification email
app.post('/send/approval-notification', rateLimitMiddleware, validateApiKey, async (req, res) => {
    try {
        const {
            to,
            approverName,
            requesterName,
            referenceNumber,
            purpose,
            department,
            company,
            startDate,
            endDate,
            priority,
            approvalLink,
            isUpdate = false
        } = req.body;

        // Validate required fields
        if (!to || !approverName || !requesterName || !referenceNumber || !purpose) {
            return res.status(400).json({ 
                error: 'Missing required fields',
                required: ['to', 'approverName', 'requesterName', 'referenceNumber', 'purpose']
            });
        }

        // Compile template
        const subjectTemplate = Handlebars.compile(templates.approvalNotification.subject);
        const htmlTemplate = Handlebars.compile(templates.approvalNotification.html);

        const templateData = {
            approverName,
            requesterName,
            referenceNumber,
            purpose,
            department: department || 'N/A',
            company: company || 'N/A',
            startDate: startDate || 'N/A',
            endDate: endDate || 'N/A',
            priority: priority || 'Normal',
            approvalLink: approvalLink || '#',
            isUpdate
        };

        const subject = subjectTemplate(templateData);
        const html = htmlTemplate(templateData);

        // Ensure transporter is available
        await ensureTransporter();

        // Email options
        const mailOptions = {
            from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
            to: to,
            subject: subject,
            html: html,
            replyTo: process.env.REPLY_TO
        };

        // Send email
        const info = await transporter.sendMail(mailOptions);

        console.log(`✅ Email sent successfully to ${to}:`, info.messageId);

        res.json({
            success: true,
            messageId: info.messageId,
            to: to,
            subject: subject,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ Error sending email:', error);
        res.status(500).json({
            error: 'Failed to send email',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Send completion notification email
app.post('/send/completion-notification', rateLimitMiddleware, validateApiKey, async (req, res) => {
    try {
        const {
            to,
            requesterName,
            referenceNumber,
            finalStatus,
            comments,
            requestLink
        } = req.body;

        // Validate required fields
        if (!to || !requesterName || !referenceNumber || !finalStatus) {
            return res.status(400).json({ 
                error: 'Missing required fields',
                required: ['to', 'requesterName', 'referenceNumber', 'finalStatus']
            });
        }

        const statusMessage = finalStatus === 'approved' ? 'approved' : 'rejected';
        const statusColor = finalStatus === 'approved' ? '#27ae60' : '#e74c3c';

        const subject = `Access Request ${finalStatus.toUpperCase()} - ${referenceNumber}`;
        
        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin: 0; padding: 0; background-color: #f4f4f4; font-family: Arial, sans-serif;">
                <div style="max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <div style="background: ${statusColor}; color: white; padding: 30px 20px; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px; font-weight: 600;">Access Request ${finalStatus.toUpperCase()}</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">Dreamex Datalab HSE System</p>
                    </div>
                    
                    <div style="padding: 30px 20px; background: #f8f9fa;">
                        <p style="color: #2c3e50; font-size: 16px; margin: 0 0 20px 0;">Dear ${requesterName},</p>
                        <p style="color: #555; margin: 0 0 25px 0;">Your access request has been <strong>${statusMessage}</strong>:</p>
                        
                        <div style="background: white; border-radius: 8px; padding: 25px; margin: 25px 0; border-left: 4px solid ${statusColor};">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600; width: 30%;">Reference Number:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">${referenceNumber}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Status:</td>
                                    <td style="padding: 8px 0; color: ${statusColor}; font-weight: 600; text-transform: uppercase;">${finalStatus}</td>
                                </tr>
                                ${comments ? `
                                <tr>
                                    <td style="padding: 8px 0; color: #666; font-weight: 600;">Comments:</td>
                                    <td style="padding: 8px 0; color: #2c3e50;">${comments}</td>
                                </tr>
                                ` : ''}
                            </table>
                        </div>
                        
                        ${requestLink ? `
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="${requestLink}" 
                               style="background: linear-gradient(135deg, #3498db, #2980b9); 
                                      color: white; 
                                      padding: 15px 30px; 
                                      text-decoration: none; 
                                      border-radius: 6px; 
                                      display: inline-block; 
                                      font-weight: 600;
                                      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);">
                                📄 View Request Details
                            </a>
                        </div>
                        ` : ''}
                        
                        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
                            <p style="color: #666; font-size: 12px; text-align: center; margin: 0;">
                                This is an automated notification from the Dreamex Datalab HSE System.<br>
                                For support, contact <a href="mailto:info@dreamexdatalab.com" style="color: #3498db;">info@dreamexdatalab.com</a>
                            </p>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;

        // Ensure transporter is available
        await ensureTransporter();

        // Email options
        const mailOptions = {
            from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
            to: to,
            subject: subject,
            html: html,
            replyTo: process.env.REPLY_TO
        };

        // Send email
        const info = await transporter.sendMail(mailOptions);

        console.log(`✅ Completion email sent successfully to ${to}:`, info.messageId);

        res.json({
            success: true,
            messageId: info.messageId,
            to: to,
            subject: subject,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ Error sending completion email:', error);        res.status(500).json({
            error: 'Failed to send completion email',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Send recruitment notification email (job closure, etc.)
app.post('/send/recruitment-notification', rateLimitMiddleware, validateApiKey, async (req, res) => {
    try {
        const {
            to,
            subject,
            body,
            type,
            metadata
        } = req.body;

        // Validate required fields
        if (!to || !subject || !body) {
            return res.status(400).json({ 
                error: 'Missing required fields: to, subject, body' 
            });
        }

        // Email options
        const mailOptions = {
            from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
            to: to,
            subject: subject,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
                    <!-- Header -->
                    <div style="background: linear-gradient(135deg, #2c3e50, #34495e); color: white; padding: 30px 20px; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px; font-weight: 600;">Recruitment Notification</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.9;">Dreamex Datalab HSE System</p>
                    </div>
                    
                    <!-- Content -->
                    <div style="padding: 30px 20px; background: #f8f9fa;">
                        <div style="background: white; border-radius: 8px; padding: 25px; margin: 25px 0; border-left: 4px solid #e74c3c;">
                            ${body.split('\n').map(line => `<p style="margin: 10px 0; color: #2c3e50;">${line}</p>`).join('')}
                        </div>
                        
                        ${metadata && metadata.jobId ? `
                        <div style="background: white; border-radius: 8px; padding: 20px; margin: 20px 0;">
                            <h3 style="color: #2c3e50; margin: 0 0 15px 0;">Reference Information</h3>
                            <p style="margin: 5px 0; color: #666;"><strong>Job ID:</strong> ${metadata.jobId}</p>
                            ${metadata.jobTitle ? `<p style="margin: 5px 0; color: #666;"><strong>Job Title:</strong> ${metadata.jobTitle}</p>` : ''}
                            ${metadata.closureReason ? `<p style="margin: 5px 0; color: #666;"><strong>Closure Reason:</strong> ${metadata.closureReason}</p>` : ''}
                            <p style="margin: 5px 0; color: #666;"><strong>Timestamp:</strong> ${metadata.timestamp}</p>
                        </div>
                        ` : ''}
                    </div>
                    
                    <!-- Footer -->
                    <div style="background: #ecf0f1; padding: 20px; text-align: center; color: #7f8c8d; font-size: 12px;">
                        <p style="margin: 0;">This is an automated notification from Dreamex Datalab HSE System</p>
                        <p style="margin: 5px 0 0 0;">Please do not reply to this email</p>
                    </div>
                </div>
            `,
            text: body, // Plain text fallback
            replyTo: process.env.REPLY_TO
        };

        // Ensure transporter is available
        await ensureTransporter();

        // Send email with retry logic
        let lastError;
        const maxRetries = 3;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                console.log(`📧 Attempt ${attempt}/${maxRetries} - Sending recruitment notification to ${to}`);
                
                const info = await transporter.sendMail(mailOptions);
                console.log(`✅ Recruitment notification sent successfully to ${to}:`, info.messageId);

                return res.json({
                    success: true,
                    messageId: info.messageId,
                    to: to,
                    subject: subject,
                    type: type || 'recruitment-notification',
                    attempt: attempt,
                    timestamp: new Date().toISOString()
                });
                
            } catch (error) {
                lastError = error;
                console.warn(`⚠️ Attempt ${attempt}/${maxRetries} failed:`, error.message);
                
                if (attempt < maxRetries) {
                    // Wait before retry (exponential backoff)
                    const delay = Math.pow(2, attempt) * 1000;
                    console.log(`⏱️ Waiting ${delay}ms before retry...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    
                    // Recreate transporter for next attempt
                    try {
                        await initializeTransporter();
                    } catch (reinitError) {
                        console.warn('⚠️ Failed to reinitialize transporter:', reinitError.message);
                    }
                }
            }
        }
        
        // If all retries failed, throw the last error
        throw lastError;

    } catch (error) {
        console.error('❌ Error sending recruitment notification:', error);
        res.status(500).json({
            error: 'Failed to send recruitment notification',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Send interview report email
app.post('/send/interview-report', rateLimitMiddleware, validateApiKey, async (req, res) => {
    try {
        const {
            to,
            candidateName,
            position,
            interviewDate,
            interviewer,
            duration,
            overallScore,
            overallRecommendation,
            interviewNotes,
            finalRecommendation,
            recommendationReason
        } = req.body;

        // Validate required fields
        if (!to || !candidateName || !position || !interviewer || !finalRecommendation) {
            return res.status(400).json({ 
                error: 'Missing required fields',
                required: ['to', 'candidateName', 'position', 'interviewer', 'finalRecommendation']
            });
        }

        // Determine score color based on overall score
        const score = parseInt(overallScore) || 0;
        let overallScoreColor = '#dc3545'; // red for poor
        if (score >= 8) overallScoreColor = '#28a745'; // green for excellent
        else if (score >= 6) overallScoreColor = '#17a2b8'; // blue for good
        else if (score >= 4) overallScoreColor = '#ffc107'; // yellow for average

        // Determine recommendation colors
        let recommendationColor = '#f8f9fa';
        let recommendationTextColor = '#2c3e50';
        
        if (finalRecommendation.toLowerCase().includes('hire') || finalRecommendation.toLowerCase().includes('recommend')) {
            recommendationColor = '#d4edda';
            recommendationTextColor = '#155724';
        } else if (finalRecommendation.toLowerCase().includes('reject') || finalRecommendation.toLowerCase().includes('not recommend')) {
            recommendationColor = '#f8d7da';
            recommendationTextColor = '#721c24';
        }

        // Compile template
        const subjectTemplate = Handlebars.compile(templates.interviewReport.subject);
        const htmlTemplate = Handlebars.compile(templates.interviewReport.html);

        const templateData = {
            candidateName,
            position,
            interviewDate: interviewDate || new Date().toLocaleDateString(),
            interviewer,
            duration: duration || 'N/A',
            overallScore: score,
            overallScoreColor,
            overallRecommendation: overallRecommendation || 'Assessment completed',
            interviewNotes: interviewNotes || 'No additional notes provided',
            finalRecommendation,
            recommendationReason: recommendationReason || '',
            recommendationColor,
            recommendationTextColor,
            generatedDate: new Date().toLocaleString()
        };

        const subject = subjectTemplate(templateData);
        const html = htmlTemplate(templateData);

        // Ensure transporter is available
        await ensureTransporter();

        // Email options
        const mailOptions = {
            from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
            to: to,
            subject: subject,
            html: html,
            replyTo: process.env.REPLY_TO
        };

        // Send email
        const info = await transporter.sendMail(mailOptions);

        console.log(`✅ Interview report sent successfully to ${to}:`, info.messageId);

        res.json({
            success: true,
            messageId: info.messageId,
            to: to,
            subject: subject,
            candidateName: candidateName,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ Error sending interview report:', error);
        res.status(500).json({
            error: 'Failed to send interview report',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Send KPI assignment notification email
app.post('/send/kpi-assignment', rateLimitMiddleware, validateApiKey, async (req, res) => {
    try {
        const {
            to,
            toName,
            subject,
            htmlContent,
            textContent,
            templateType,
            priority
        } = req.body;

        // Validate required fields
        if (!to || !toName || !subject) {
            return res.status(400).json({ 
                error: 'Missing required fields',
                required: ['to', 'toName', 'subject']
            });
        }

        // Validate email address
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(to)) {
            return res.status(400).json({ error: 'Invalid email address' });
        }

        // Convert text content to HTML if needed
        const htmlBody = htmlContent || textContent?.replace(/\n/g, '<br>') || '';

        const mailOptions = {
            from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
            to: to,
            subject: subject,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
                    <div style="background: white; border-radius: 8px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                        <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: linear-gradient(135deg, #2c3e50, #34495e); color: white; border-radius: 8px;">
                            <h1 style="margin: 0; font-size: 24px;">🎯 KPI Assignment Notification</h1>
                            <p style="margin: 10px 0 0 0; opacity: 0.9;">Dreamex Datalab HSE System</p>
                        </div>
                        
                        <div style="color: #2c3e50; line-height: 1.6;">
                            ${htmlBody}
                        </div>
                        
                        <div style="margin-top: 30px; padding: 20px; background: #e7f3ff; border-left: 4px solid #3498db; border-radius: 4px;">
                            <p style="margin: 0; color: #2c3e50; font-weight: 600;">
                                📧 This is an automated notification from the Dreamex Datalab HSE Performance Management System
                            </p>
                        </div>
                    </div>
                    
                    <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
                        <p>© ${new Date().getFullYear()} Dreamex Datalab. All rights reserved.</p>
                        <p>Please do not reply to this automated email.</p>
                    </div>
                </div>
            `,
            text: textContent || htmlContent?.replace(/<[^>]*>/g, '') || '',
            replyTo: process.env.REPLY_TO,
            priority: priority || 'normal'
        };

        // Ensure transporter is available
        await ensureTransporter();

        const info = await transporter.sendMail(mailOptions);

        console.log(`✅ KPI assignment notification sent successfully to ${toName} (${to}):`, info.messageId);

        // Store in delivery log
        deliveryLog.push({
            timestamp: new Date().toISOString(),
            to,
            toName,
            subject,
            templateType: templateType || 'kpi-assignment-notification',
            messageId: info.messageId,
            status: 'sent',
            priority: priority || 'normal'
        });

        // Keep only last 1000 delivery records
        if (deliveryLog.length > 1000) {
            deliveryLog.splice(0, deliveryLog.length - 1000);
        }

        res.json({
            success: true,
            messageId: info.messageId,
            to,
            toName,
            message: 'KPI assignment notification sent successfully',
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ Error sending KPI assignment notification:', error);
        res.status(500).json({
            error: 'Failed to send KPI assignment notification',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Test email endpoint
app.post('/test/email', rateLimitMiddleware, validateApiKey, async (req, res) => {
    try {
        const { to } = req.body;

        if (!to) {
            return res.status(400).json({ error: 'Email address is required' });
        }

        const mailOptions = {
            from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
            to: to,
            subject: 'Email Service Test - Dreamex Datalab HSE',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <h1 style="color: #2c3e50;">Email Service Test</h1>
                    <p>This is a test email from the Dreamex Datalab HSE email notification service.</p>
                    <p><strong>Service Status:</strong> ✅ Working correctly</p>
                    <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
                    <hr>
                    <p style="font-size: 12px; color: #666;">
                        If you received this email, the email service is configured correctly.
                    </p>
                </div>
            `,
            replyTo: process.env.REPLY_TO
        };

        // Ensure transporter is available
        await ensureTransporter();

        const info = await transporter.sendMail(mailOptions);

        console.log(`✅ Test email sent successfully to ${to}:`, info.messageId);

        res.json({
            success: true,
            messageId: info.messageId,
            to: to,
            message: 'Test email sent successfully',
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('❌ Error sending test email:', error);
        res.status(500).json({
            error: 'Failed to send test email',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('❌ Unhandled error:', error);
    res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
        timestamp: new Date().toISOString()
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Email notification service running on port ${PORT}`);
    console.log(`📧 SMTP Host: ${process.env.SMTP_HOST}`);
    console.log(`📨 From Email: ${process.env.FROM_EMAIL}`);
    console.log(`🔒 Environment: ${process.env.NODE_ENV}`);
});

module.exports = app;
