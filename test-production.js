const nodemailer = require('nodemailer');
const axios = require('axios').default || require('axios');
require('dotenv').config();

// Production Email Service Test Suite
class ProductionEmailTester {
    constructor() {
        this.baseUrl = process.env.TEST_BASE_URL || 'http://localhost:3001';
        this.apiKey = process.env.API_KEY;
        this.testEmail = process.env.TEST_EMAIL || 'test@dreamexdatalab.com';
        this.results = {
            passed: 0,
            failed: 0,
            tests: []
        };
    }

    log(message, type = 'info') {
        const timestamp = new Date().toISOString();
        const symbols = { info: 'ℹ️', success: '✅', error: '❌', warn: '⚠️' };
        console.log(`[${timestamp}] ${symbols[type] || symbols.info} ${message}`);
    }

    async runTest(name, testFn) {
        this.log(`Running test: ${name}`);
        try {
            const startTime = Date.now();
            await testFn();
            const duration = Date.now() - startTime;
            this.log(`✅ PASSED: ${name} (${duration}ms)`, 'success');
            this.results.passed++;
            this.results.tests.push({ name, status: 'PASSED', duration });
        } catch (error) {
            this.log(`❌ FAILED: ${name} - ${error.message}`, 'error');
            this.results.failed++;
            this.results.tests.push({ name, status: 'FAILED', error: error.message });
        }
    }

    async testHealthEndpoint() {
        const response = await axios.get(`${this.baseUrl}/health`);
        
        if (response.status !== 200) {
            throw new Error(`Health check returned status ${response.status}`);
        }
        
        const health = response.data;
        if (!health.healthy) {
            throw new Error(`Service reports unhealthy: ${JSON.stringify(health)}`);
        }

        this.log(`Service uptime: ${Math.round(health.uptime / 1000)}s`);
    }

    async testMetricsEndpoint() {
        try {
            const response = await axios.get(`${this.baseUrl}/metrics`);
            
            if (response.status === 404) {
                this.log('Metrics endpoint disabled', 'warn');
                return;
            }
            
            if (response.status !== 200) {
                throw new Error(`Metrics returned status ${response.status}`);
            }
            
            const metrics = response.data;
            this.log(`Emails sent: ${metrics.metrics.emailsSent}, Success rate: ${metrics.metrics.successRate}%`);
        } catch (error) {
            if (error.response && error.response.status === 404) {
                this.log('Metrics endpoint not enabled', 'warn');
                return;
            }
            throw error;
        }
    }

    async testDirectSMTPConnection() {
        const transporter = nodemailer.createTransporter({
            host: process.env.SMTP_HOST || 'mail.privateemail.com',
            port: parseInt(process.env.SMTP_PORT) || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            },
            tls: {
                rejectUnauthorized: process.env.NODE_ENV === 'production',
                minVersion: 'TLSv1.2'
            }
        });

        await transporter.verify();
        this.log('Direct SMTP connection verified');
    }

    async testEmailSendingWithoutAPI() {
        if (!this.apiKey) {
            try {
                const response = await axios.post(`${this.baseUrl}/send-email`, {
                    to: this.testEmail,
                    subject: 'Production Test - No API Key',
                    text: 'This should fail without API key'
                });
                throw new Error('Request should have failed without API key');
            } catch (error) {
                if (error.response && error.response.status === 401) {
                    this.log('Properly rejected request without API key');
                    return;
                }
                throw error;
            }
        } else {
            this.log('API key configured - skipping no-auth test');
        }
    }

    async testEmailSendingWithAPI() {
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (this.apiKey) {
            headers['X-API-Key'] = this.apiKey;
        }

        const response = await axios.post(`${this.baseUrl}/send-email`, {
            to: this.testEmail,
            subject: `Production Test Email - ${new Date().toISOString()}`,
            html: `
                <h2>🧪 Production Email Service Test</h2>
                <p>This is a test email sent from the production email service.</p>
                <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
                <p><strong>Environment:</strong> ${process.env.NODE_ENV || 'development'}</p>
                <p><strong>Service Version:</strong> ${require('./package.json').version}</p>
                <hr>
                <p><small>If you receive this email, the production service is working correctly!</small></p>
            `
        }, { headers });

        if (response.status !== 200) {
            throw new Error(`Email send returned status ${response.status}`);
        }

        const result = response.data;
        if (!result.success) {
            throw new Error(`Email send failed: ${JSON.stringify(result)}`);
        }

        this.log(`Test email sent successfully - Message ID: ${result.messageId}`);
    }

    async testRateLimiting() {
        if (!this.apiKey) {
            this.log('Skipping rate limiting test - no API key configured');
            return;
        }

        const headers = {
            'Content-Type': 'application/json',
            'X-API-Key': this.apiKey
        };

        // Send multiple emails quickly to test rate limiting
        const promises = [];
        for (let i = 0; i < 5; i++) {
            promises.push(
                axios.post(`${this.baseUrl}/send-email`, {
                    to: this.testEmail,
                    subject: `Rate Limit Test ${i + 1}`,
                    text: `Rate limiting test email ${i + 1}`
                }, { headers }).catch(error => error.response)
            );
        }

        const results = await Promise.all(promises);
        const successful = results.filter(r => r.status === 200).length;
        const rateLimited = results.filter(r => r.status === 429).length;

        this.log(`Rate limiting test: ${successful} successful, ${rateLimited} rate-limited`);
        
        if (successful === 0) {
            throw new Error('All requests were blocked - rate limiting too strict');
        }
    }

    async testInvalidEmailAddress() {
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (this.apiKey) {
            headers['X-API-Key'] = this.apiKey;
        }

        try {
            await axios.post(`${this.baseUrl}/send-email`, {
                to: 'invalid-email-address',
                subject: 'Should Fail',
                text: 'This should fail due to invalid email'
            }, { headers });
            
            throw new Error('Should have failed with invalid email address');
        } catch (error) {
            if (error.response && error.response.status === 400) {
                this.log('Properly rejected invalid email address');
                return;
            }
            throw error;
        }
    }

    async testMissingRequiredFields() {
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (this.apiKey) {
            headers['X-API-Key'] = this.apiKey;
        }

        try {
            await axios.post(`${this.baseUrl}/send-email`, {
                // Missing required fields
                text: 'This should fail'
            }, { headers });
            
            throw new Error('Should have failed with missing required fields');
        } catch (error) {
            if (error.response && error.response.status === 400) {
                this.log('Properly rejected request with missing fields');
                return;
            }
            throw error;
        }
    }

    printResults() {
        console.log('\n' + '='.repeat(50));
        console.log('📊 PRODUCTION EMAIL SERVICE TEST RESULTS');
        console.log('='.repeat(50));
        
        this.results.tests.forEach(test => {
            const status = test.status === 'PASSED' ? '✅' : '❌';
            const duration = test.duration ? ` (${test.duration}ms)` : '';
            console.log(`${status} ${test.name}${duration}`);
            if (test.error) {
                console.log(`   Error: ${test.error}`);
            }
        });
        
        console.log('\n' + '-'.repeat(50));
        console.log(`✅ Passed: ${this.results.passed}`);
        console.log(`❌ Failed: ${this.results.failed}`);
        console.log(`📊 Success Rate: ${((this.results.passed / (this.results.passed + this.results.failed)) * 100).toFixed(1)}%`);
        
        if (this.results.failed === 0) {
            console.log('\n🎉 ALL TESTS PASSED - Production email service is ready!');
        } else {
            console.log('\n⚠️ Some tests failed - please review configuration and try again.');
        }
        console.log('='.repeat(50));
    }

    async runAllTests() {
        this.log('🚀 Starting Production Email Service Test Suite...');
        this.log(`Testing service at: ${this.baseUrl}`);
        this.log(`Test email address: ${this.testEmail}`);
        this.log(`API Key configured: ${this.apiKey ? 'Yes' : 'No'}`);
        this.log('');

        // Wait a moment for service to be ready
        await new Promise(resolve => setTimeout(resolve, 2000));

        await this.runTest('Health Endpoint', () => this.testHealthEndpoint());
        await this.runTest('Metrics Endpoint', () => this.testMetricsEndpoint());
        await this.runTest('Direct SMTP Connection', () => this.testDirectSMTPConnection());
        await this.runTest('Authentication (No API Key)', () => this.testEmailSendingWithoutAPI());
        await this.runTest('Email Sending (With API Key)', () => this.testEmailSendingWithAPI());
        await this.runTest('Rate Limiting', () => this.testRateLimiting());
        await this.runTest('Invalid Email Rejection', () => this.testInvalidEmailAddress());
        await this.runTest('Missing Fields Rejection', () => this.testMissingRequiredFields());

        this.printResults();
        
        // Exit with appropriate code
        process.exit(this.results.failed === 0 ? 0 : 1);
    }
}

// Check if axios is available, if not provide alternative
if (typeof axios === 'undefined') {
    console.error('❌ axios is required for testing. Install with: npm install axios');
    process.exit(1);
}

// Run tests
const tester = new ProductionEmailTester();
tester.runAllTests().catch(error => {
    console.error('❌ Test suite failed to run:', error.message);
    process.exit(1);
});
