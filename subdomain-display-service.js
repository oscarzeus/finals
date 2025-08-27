/**
 * Subdomain Display Service
 * Handles displaying company subdomain URLs across all pages
 * Usage: Include this script in any page that needs to show company branding
 */

class SubdomainDisplayService {
    constructor() {
        this.currentCompany = null;
        this.currentSubdomain = null;
        this.baseUrl = 'dreamexdatalab.com';
        this.initialized = false;
    }

    // Initialize the subdomain display system
    async initialize() {
        if (this.initialized) {
            console.log('Subdomain display service already initialized');
            return;
        }

        try {
            // Wait for Firebase to be ready
            if (typeof firebase === 'undefined') {
                console.warn('Firebase not available for subdomain display service');
                return;
            }

            // Check if user is authenticated
            const currentUser = firebase.auth().currentUser;
            if (!currentUser) {
                // Try to wait for auth state change
                await this.waitForAuth();
            }

            // Load company data to get subdomain
            await this.loadCompanySubdomain();
            
            // Update page title and URLs if subdomain exists
            if (this.currentSubdomain) {
                this.updatePageBranding();
                this.updateNavigationLinks();
                console.log(`✅ Subdomain display initialized: ${this.currentSubdomain}.${this.baseUrl}`);
            } else {
                console.log('No subdomain found for current user');
            }

            this.initialized = true;
        } catch (error) {
            console.warn('Error initializing subdomain display service:', error);
        }
    }

    // Wait for Firebase auth to be ready
    async waitForAuth() {
        return new Promise((resolve) => {
            const unsubscribe = firebase.auth().onAuthStateChanged((user) => {
                unsubscribe();
                resolve(user);
            });
        });
    }

    // Load company subdomain from Firebase
    async loadCompanySubdomain() {
        const currentUser = firebase.auth().currentUser;
        if (!currentUser) {
            console.log('No authenticated user found for subdomain loading');
            return;
        }

        return new Promise((resolve) => {
            const companiesRef = firebase.database().ref('companies');
            companiesRef.once('value', (snapshot) => {
                const companies = snapshot.val();
                if (!companies) {
                    console.log('No companies found');
                    resolve();
                    return;
                }

                // Find company where user is a member
                for (const [companyId, companyData] of Object.entries(companies)) {
                    // Check if user is in company users
                    if (companyData.users && companyData.users[currentUser.uid]) {
                        this.currentCompany = { id: companyId, ...companyData };
                        this.currentSubdomain = companyData.subdomain;
                        console.log(`Found company subdomain: ${this.currentSubdomain}`);
                        resolve();
                        return;
                    }
                    
                    // Also check admin field for legacy compatibility
                    if (companyData.admin && companyData.admin.userId === currentUser.uid) {
                        this.currentCompany = { id: companyId, ...companyData };
                        this.currentSubdomain = companyData.subdomain;
                        console.log(`Found company subdomain via admin: ${this.currentSubdomain}`);
                        resolve();
                        return;
                    }

                    // Check if user is the creator of the company
                    if (companyData.userId === currentUser.uid) {
                        this.currentCompany = { id: companyId, ...companyData };
                        this.currentSubdomain = companyData.subdomain;
                        console.log(`Found company subdomain via creator: ${this.currentSubdomain}`);
                        resolve();
                        return;
                    }
                }
                
                console.log('User not found in any company or no subdomain configured');
                resolve();
            });
        });
    }

    // Update page title to include company subdomain
    updatePageBranding() {
        if (!this.currentSubdomain) return;

        // Update page title
        const currentTitle = document.title;
        if (currentTitle.includes('Dreamex Datalab HSE')) {
            const newTitle = currentTitle.replace(
                'Dreamex Datalab HSE', 
                `${this.currentSubdomain}.${this.baseUrl}`
            );
            document.title = newTitle;
        } else if (currentTitle.includes('Dreamex DataLab')) {
            const newTitle = currentTitle.replace(
                'Dreamex DataLab', 
                `${this.currentSubdomain}.${this.baseUrl}`
            );
            document.title = newTitle;
        } else if (currentTitle.includes('Dreamex Datalab')) {
            const newTitle = currentTitle.replace(
                'Dreamex Datalab', 
                `${this.currentSubdomain}.${this.baseUrl}`
            );
            document.title = newTitle;
        }

        // Update any logo or branding elements
        this.updateLogoText();
        
        // Show subdomain in header if needed
        this.displaySubdomainInHeader();
    }

    // Update logo text to show subdomain
    updateLogoText() {
        const logoElements = document.querySelectorAll('.logo h2, .company-name-header, .header-company-name');
        logoElements.forEach(element => {
            if (element && this.currentSubdomain) {
                const companyName = this.currentCompany?.companyName || this.currentSubdomain;
                element.innerHTML = `${companyName}<br><small style="color: #666; font-size: 0.7em; font-weight: normal;">${this.currentSubdomain}.${this.baseUrl}</small>`;
            }
        });

        // Also update any "Dreamex Datalab" text in headers
        const headerElements = document.querySelectorAll('h1, h2, .brand-name, .site-title');
        headerElements.forEach(element => {
            if (element && (element.textContent.includes('Dreamex Datalab') || element.textContent.includes('Dreamex DataLab'))) {
                const companyName = this.currentCompany?.companyName || this.currentSubdomain;
                element.innerHTML = `${companyName}<br><small style="color: #666; font-size: 0.6em; font-weight: normal;">${this.currentSubdomain}.${this.baseUrl}</small>`;
            }
        });
    }

    // Display subdomain in page header (less intrusive approach)
    displaySubdomainInHeader() {
        if (!this.currentSubdomain) return;

        // Only add if not already present
        if (document.getElementById('subdomainDisplay')) return;

        // Create subtle subdomain display element
        const subdomainDisplay = document.createElement('div');
        subdomainDisplay.id = 'subdomainDisplay';
        subdomainDisplay.className = 'subdomain-display';
        subdomainDisplay.innerHTML = `
            <div style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.1) 0%, rgba(3, 105, 161, 0.05) 100%); 
                        border: 1px solid rgba(14, 165, 233, 0.2); 
                        border-radius: 8px; 
                        padding: 0.75rem 1rem; 
                        margin: 0.5rem 0; 
                        text-align: center;
                        backdrop-filter: blur(10px);
                        box-shadow: 0 2px 8px rgba(14, 165, 233, 0.1);">
                <div style="display: flex; align-items: center; justify-content: center; gap: 0.75rem;">
                    <i class="fas fa-globe" style="color: #0ea5e9; font-size: 1.1em;"></i>
                    <div>
                        <span style="font-weight: 600; color: #0369a1; font-size: 0.9em;">Your Company Portal: </span>
                        <span style="font-family: 'Courier New', monospace; color: #0ea5e9; font-weight: bold; font-size: 1.1em;">
                            https://${this.currentSubdomain}.${this.baseUrl}
                        </span>
                    </div>
                    <button onclick="window.subdomainDisplayService.copyUrl()" 
                            style="background: rgba(14, 165, 233, 0.1); border: 1px solid rgba(14, 165, 233, 0.3); border-radius: 4px; padding: 0.25rem 0.5rem; color: #0ea5e9; cursor: pointer; font-size: 0.8em;"
                            title="Copy URL to clipboard">
                        <i class="fas fa-copy"></i>
                    </button>
                </div>
            </div>
        `;

        // Try to insert in appropriate location
        this.insertSubdomainDisplay(subdomainDisplay);
    }

    // Smart insertion of subdomain display
    insertSubdomainDisplay(element) {
        // Priority order for insertion
        const selectors = [
            '.page-header',
            '.company-info-bar', 
            '.top-nav',
            '.header',
            '.main-content',
            '.content',
            '.container',
            'body'
        ];

        for (const selector of selectors) {
            const target = document.querySelector(selector);
            if (target) {
                // Insert at the beginning of the container
                if (target.firstChild) {
                    target.insertBefore(element, target.firstChild);
                } else {
                    target.appendChild(element);
                }
                break;
            }
        }
    }

    // Copy URL to clipboard
    copyUrl() {
        const url = this.getCompanyUrl();
        if (url) {
            navigator.clipboard.writeText(url).then(() => {
                // Show brief success message
                this.showCopySuccess();
            }).catch(err => {
                console.error('Failed to copy URL:', err);
                // Fallback for older browsers
                this.fallbackCopyUrl(url);
            });
        }
    }

    // Show copy success message
    showCopySuccess() {
        const button = document.querySelector('#subdomainDisplay button');
        if (button) {
            const originalHTML = button.innerHTML;
            button.innerHTML = '<i class="fas fa-check" style="color: #10b981;"></i>';
            button.style.background = 'rgba(16, 185, 129, 0.1)';
            button.style.borderColor = 'rgba(16, 185, 129, 0.3)';
            
            setTimeout(() => {
                button.innerHTML = originalHTML;
                button.style.background = 'rgba(14, 165, 233, 0.1)';
                button.style.borderColor = 'rgba(14, 165, 233, 0.3)';
            }, 1500);
        }
    }

    // Fallback copy method for older browsers
    fallbackCopyUrl(url) {
        const textArea = document.createElement('textarea');
        textArea.value = url;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            this.showCopySuccess();
        } catch (err) {
            console.error('Fallback copy failed:', err);
        }
        document.body.removeChild(textArea);
    }

    // Update navigation links to include subdomain context
    updateNavigationLinks() {
        if (!this.currentSubdomain) return;

        // Add data attribute to body for CSS/JS targeting
        document.body.setAttribute('data-company-subdomain', this.currentSubdomain);
        document.body.setAttribute('data-company-name', this.currentCompany?.companyName || '');
        
        // Update any company name placeholders
        const placeholders = document.querySelectorAll('[data-company-placeholder]');
        placeholders.forEach(element => {
            const placeholder = element.getAttribute('data-company-placeholder');
            if (placeholder === 'name' && this.currentCompany?.companyName) {
                element.textContent = this.currentCompany.companyName;
            } else if (placeholder === 'subdomain') {
                element.textContent = this.currentSubdomain;
            } else if (placeholder === 'url') {
                element.textContent = `${this.currentSubdomain}.${this.baseUrl}`;
            }
        });
    }

    // Public methods for external access
    getCurrentSubdomain() {
        return this.currentSubdomain;
    }

    getCompanyUrl() {
        return this.currentSubdomain ? `https://${this.currentSubdomain}.${this.baseUrl}` : null;
    }

    getCompanyData() {
        return this.currentCompany;
    }

    isInitialized() {
        return this.initialized;
    }

    // Method to reinitialize (useful for testing or after auth changes)
    async reinitialize() {
        this.initialized = false;
        this.currentCompany = null;
        this.currentSubdomain = null;
        
        // Remove existing display
        const existingDisplay = document.getElementById('subdomainDisplay');
        if (existingDisplay) {
            existingDisplay.remove();
        }
        
        await this.initialize();
    }
}

// Auto-initialize when DOM is ready (if Firebase is available)
document.addEventListener('DOMContentLoaded', () => {
    // Only initialize if Firebase is available
    if (typeof firebase !== 'undefined') {
        window.subdomainDisplayService = new SubdomainDisplayService();
        
        // Initialize after a short delay to ensure Firebase is ready
        setTimeout(() => {
            if (window.subdomainDisplayService) {
                window.subdomainDisplayService.initialize()
                    .then(() => console.log('🌐 Subdomain display service initialized'))
                    .catch(error => console.warn('⚠️ Subdomain display service initialization failed:', error));
            }
        }, 1000);
    } else {
        console.log('Firebase not available - subdomain display service not initialized');
    }
});

// Make service available globally
window.SubdomainDisplayService = SubdomainDisplayService;
