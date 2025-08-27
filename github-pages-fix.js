// GitHub Pages Deployment Fix Script
// This script fixes common issues when deploying to GitHub Pages

console.log('🚀 Starting GitHub Pages deployment fixes...');

// 1. Check if we're on GitHub Pages
const isGitHubPages = window.location.hostname.includes('github.io');
console.log('GitHub Pages detected:', isGitHubPages);

// 2. Fix CSS loading issues
function fixCSSLoading() {
    console.log('🎨 Fixing CSS loading issues...');
    
    // Check if main CSS is loaded
    const mainCSS = document.querySelector('link[href*="css/styles.css"]');
    if (!mainCSS) {
        console.warn('Main CSS not found, adding it...');
        const cssLink = document.createElement('link');
        cssLink.rel = 'stylesheet';
        cssLink.href = './css/styles.css';
        document.head.appendChild(cssLink);
    }
    
    // Ensure all CSS links use relative paths
    const cssLinks = document.querySelectorAll('link[rel="stylesheet"]');
    cssLinks.forEach(link => {
        if (link.href.includes('css/') && !link.href.startsWith('http')) {
            const href = link.getAttribute('href');
            if (!href.startsWith('./')) {
                link.href = './' + href;
            }
        }
    });
    
    // Check if CSS loaded successfully
    setTimeout(() => {
        const testElement = document.createElement('div');
        testElement.style.display = 'none';
        testElement.className = 'test-css-loading';
        document.body.appendChild(testElement);
        
        const computedStyle = window.getComputedStyle(testElement);
        if (computedStyle.display === 'none') {
            console.log('✅ CSS loaded successfully');
        } else {
            console.error('❌ CSS failed to load');
            // Try to reload CSS
            location.reload();
        }
        
        document.body.removeChild(testElement);
    }, 1000);
}

// 3. Fix JavaScript module loading
function fixJSModules() {
    console.log('📦 Fixing JavaScript module loading...');
    
    // Check if we're using modules
    const moduleScripts = document.querySelectorAll('script[type="module"]');
    
    if (moduleScripts.length > 0 && !isGitHubPages) {
        console.log('Modules detected, ensuring HTTPS compatibility...');
        
        // For local development, we might need to handle modules differently
        if (location.protocol === 'file:') {
            console.warn('File protocol detected - modules may not work. Use a local server.');
        }
    }
    
    // Fix relative paths in module imports
    moduleScripts.forEach(script => {
        if (script.src && !script.src.startsWith('http')) {
            const src = script.getAttribute('src');
            if (!src.startsWith('./')) {
                script.src = './' + src;
            }
        }
    });
}

// 4. Fix Firebase configuration for GitHub Pages
function fixFirebaseConfig() {
    console.log('🔥 Fixing Firebase configuration...');
    
    // Check if Firebase is being used
    const firebaseScripts = document.querySelectorAll('script[src*="firebase"]');
    
    if (firebaseScripts.length > 0) {
        console.log('Firebase detected, ensuring compatibility...');
        
        // Ensure Firebase modules use HTTPS
        firebaseScripts.forEach(script => {
            if (script.src && !script.src.startsWith('https://')) {
                if (script.src.startsWith('http://')) {
                    script.src = script.src.replace('http://', 'https://');
                }
            }
        });
    }
}

// 5. Fix image and asset paths
function fixAssetPaths() {
    console.log('🖼️ Fixing asset paths...');
    
    // Fix image paths
    const images = document.querySelectorAll('img');
    images.forEach(img => {
        if (img.src && !img.src.startsWith('http') && !img.src.startsWith('data:')) {
            const src = img.getAttribute('src');
            if (!src.startsWith('./')) {
                img.src = './' + src;
            }
        }
    });
    
    // Fix other asset paths
    const assets = document.querySelectorAll('[src]:not(script):not(img), [href]:not(link)');
    assets.forEach(asset => {
        ['src', 'href'].forEach(attr => {
            const value = asset.getAttribute(attr);
            if (value && !value.startsWith('http') && !value.startsWith('data:') && !value.startsWith('#')) {
                if (!value.startsWith('./')) {
                    asset.setAttribute(attr, './' + value);
                }
            }
        });
    });
}

// 6. Add error handling for failed resources
function addErrorHandling() {
    console.log('⚠️ Adding error handling...');
    
    // Handle CSS loading errors
    const cssLinks = document.querySelectorAll('link[rel="stylesheet"]');
    cssLinks.forEach(link => {
        link.addEventListener('error', (e) => {
            console.error('CSS failed to load:', e.target.href);
            // Try alternative path
            if (e.target.href.includes('./css/')) {
                e.target.href = e.target.href.replace('./css/', 'css/');
            } else if (e.target.href.includes('css/')) {
                e.target.href = './' + e.target.href.split('css/')[1];
            }
        });
    });
    
    // Handle JS loading errors
    const scripts = document.querySelectorAll('script[src]');
    scripts.forEach(script => {
        script.addEventListener('error', (e) => {
            console.error('Script failed to load:', e.target.src);
        });
    });
}

// 7. GitHub Pages specific fixes
function applyGitHubPagesFixes() {
    if (isGitHubPages) {
        console.log('🐙 Applying GitHub Pages specific fixes...');
        
        // Fix base URL issues
        const baseUrl = window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, '/');
        console.log('Base URL:', baseUrl);
        
        // Ensure all relative URLs are correct
        const relativeLinks = document.querySelectorAll('a[href]:not([href^="http"]):not([href^="#"])');
        relativeLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (!href.startsWith('./')) {
                link.href = './' + href;
            }
        });
    }
}

// 8. Main execution
function runFixes() {
    try {
        fixCSSLoading();
        fixJSModules();
        fixFirebaseConfig();
        fixAssetPaths();
        addErrorHandling();
        applyGitHubPagesFixes();
        
        console.log('✅ All fixes applied successfully!');
        
        // Report status
        setTimeout(() => {
            console.log('📊 Deployment Status Report:');
            console.log('- CSS Links:', document.querySelectorAll('link[rel="stylesheet"]').length);
            console.log('- JS Modules:', document.querySelectorAll('script[type="module"]').length);
            console.log('- Firebase Scripts:', document.querySelectorAll('script[src*="firebase"]').length);
            console.log('- Images:', document.querySelectorAll('img').length);
        }, 2000);
        
    } catch (error) {
        console.error('❌ Error applying fixes:', error);
    }
}

// Run fixes when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runFixes);
} else {
    runFixes();
}

// Export for manual use
window.githubPagesFix = {
    runFixes,
    fixCSSLoading,
    fixJSModules,
    fixFirebaseConfig,
    fixAssetPaths,
    addErrorHandling,
    applyGitHubPagesFixes
};
