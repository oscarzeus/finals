// login.js - Login functionality for dreamexdatalab.com
// This script provides the handleLogin function for the domain login system

(function() {
    'use strict';
    
    // Firebase configuration - Updated to match your live system
    const firebaseConfig = {
        apiKey: "AIzaSyCUTmTn0rRBb0M-UkQJxnUMrWqXYU_BgIc",
        authDomain: "users-8be65.firebaseapp.com",
        databaseURL: "https://users-8be65-default-rtdb.firebaseio.com",
        projectId: "users-8be65",
        storageBucket: "users-8be65.firebasestorage.app",
        messagingSenderId: "829083030831",
        appId: "1:829083030831:web:36a370e62691e560bc3dda"
    };
    
    // Function to dynamically load Firebase SDK if not already loaded
    function loadFirebaseSDK() {
        return new Promise((resolve, reject) => {
            // Check if Firebase is already loaded
            if (typeof window.firebase !== 'undefined') {
                console.log('✅ Firebase SDK already loaded');
                resolve();
                return;
            }
            
            console.log('🔥 Loading Firebase SDK...');
            
            // Load Firebase App
            const firebaseAppScript = document.createElement('script');
            firebaseAppScript.src = 'https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js';
            firebaseAppScript.onload = () => {
                console.log('✅ Firebase App loaded');
                
                // Load Firebase Auth
                const firebaseAuthScript = document.createElement('script');
                firebaseAuthScript.src = 'https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js';
                firebaseAuthScript.onload = () => {
                    console.log('✅ Firebase Auth loaded');
                    
                    // Load Firebase Database
                    const firebaseDatabaseScript = document.createElement('script');
                    firebaseDatabaseScript.src = 'https://www.gstatic.com/firebasejs/8.10.1/firebase-database.js';
                    firebaseDatabaseScript.onload = () => {
                        console.log('✅ Firebase Database loaded');
                        
                        // Wait a bit for Firebase to be fully available
                        setTimeout(() => {
                            if (typeof window.firebase !== 'undefined') {
                                console.log('✅ Firebase SDK fully loaded and available');
                                resolve();
                            } else {
                                console.error('❌ Firebase SDK failed to load properly');
                                reject(new Error('Firebase SDK failed to load'));
                            }
                        }, 100);
                    };
                    firebaseDatabaseScript.onerror = () => {
                        console.error('❌ Failed to load Firebase Database');
                        reject(new Error('Failed to load Firebase Database'));
                    };
                    document.head.appendChild(firebaseDatabaseScript);
                };
                firebaseAuthScript.onerror = () => {
                    console.error('❌ Failed to load Firebase Auth');
                    reject(new Error('Failed to load Firebase Auth'));
                };
                document.head.appendChild(firebaseAuthScript);
            };
            firebaseAppScript.onerror = () => {
                console.error('❌ Failed to load Firebase App');
                reject(new Error('Failed to load Firebase App'));
            };
            document.head.appendChild(firebaseAppScript);
        });
    }
    
    // Enhanced Firebase initialization with dynamic loading
    function initializeFirebase() {
        return new Promise(async (resolve, reject) => {
            try {
                // First, make sure Firebase SDK is loaded
                await loadFirebaseSDK();
                
                // Check if Firebase is available
                if (typeof window.firebase === 'undefined') {
                    console.error('❌ Firebase SDK not available after loading');
                    reject(new Error('Firebase SDK not available'));
                    return;
                }
                
                // Initialize Firebase if not already initialized
                if (!window.firebase.apps || window.firebase.apps.length === 0) {
                    console.log('🔥 Initializing Firebase...');
                    window.firebase.initializeApp(firebaseConfig);
                    console.log('✅ Firebase initialized successfully');
                } else {
                    console.log('✅ Firebase already initialized');
                }
                
                // Verify Firebase services are available
                if (!window.firebase.auth || !window.firebase.database) {
                    console.error('❌ Firebase services not available');
                    reject(new Error('Firebase services not available'));
                    return;
                }
                
                console.log('✅ Firebase fully ready');
                resolve();
                
            } catch (error) {
                console.error('❌ Firebase initialization error:', error);
                reject(error);
            }
        });
    }
    
    // Global handleLogin function for domain compatibility
    // This will override any existing handleLogin function
    window.handleLogin = async function(email, password) {
        try {
            console.log('🔍 Main login.js handleLogin called with:', { email, password: password ? '***' : 'empty' });
            
            // Validate inputs
            if (!email || !password) {
                throw new Error('Email and password are required');
            }
            
            console.log('🔥 Initializing Firebase for login...');
            
            // Initialize Firebase (this will load the SDK if needed)
            await initializeFirebase();
            
            // Double-check Firebase is available
            if (typeof window.firebase === 'undefined') {
                throw new Error('Login system not available. Please refresh the page and try again.');
            }
            
            // Get Firebase auth instance
            const auth = window.firebase.auth();
            const database = window.firebase.database();
            
            if (!auth || !database) {
                throw new Error('Login system not available. Please refresh the page and try again.');
            }
            
            // Show loading state
            const loginBtn = document.getElementById('loginBtn');
            const spinner = document.querySelector('.spinner');
            const errorMessage = document.getElementById('errorMessage');
            
            if (loginBtn) loginBtn.disabled = true;
            if (spinner) spinner.style.display = 'block';
            if (errorMessage) errorMessage.style.display = 'none';
            
            // Sign in with Firebase
            console.log('🔥 Attempting Firebase sign in...');
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            const userData = userCredential.user;
            
            console.log('✅ Firebase sign in successful:', userData.uid);
            
            // Get user profile from database - check both standard users and company scope
            const userRef = database.ref(`users/${userData.uid}`);
            const userSnapshot = await userRef.once('value');
            const standardUserData = userSnapshot.val();
            
            let userInfo = null;
            let companyData = null;
            
            if (standardUserData) {
                // User found in standard users collection
                userInfo = {
                    uid: userData.uid,
                    email: userData.email,
                    name: standardUserData.name || userData.email.split('@')[0],
                    role: standardUserData.role || 'standard',
                    department: standardUserData.department || 'Unknown',
                    companyId: standardUserData.companyId || null,
                    isFirstLogin: standardUserData.isFirstLogin || false,
                    requiresPasswordChange: standardUserData.requiresPasswordChange || false
                };
                
                console.log('✅ User found in standard users collection');
                
                // If user has a company ID, get company data
                if (standardUserData.companyId) {
                    const companyRef = database.ref(`companies/${standardUserData.companyId}`);
                    const companySnapshot = await companyRef.once('value');
                    companyData = companySnapshot.val();
                    
                    if (companyData) {
                        userInfo.companyName = companyData.companyName || 'Unknown Company';
                        console.log('✅ Company data found:', companyData.companyName);
                    }
                }
            } else {
                // User not found in standard collection, check company scope
                console.log('🔍 User not found in standard collection, checking company scope...');
                
                const companiesRef = database.ref('companies');
                const companiesSnapshot = await companiesRef.once('value');
                const companies = companiesSnapshot.val() || {};
                
                let foundUser = null;
                let foundCompanyId = null;
                
                // Search through all companies for this user
                for (const [companyId, company] of Object.entries(companies)) {
                    if (company.users) {
                        for (const [userId, companyUser] of Object.entries(company.users)) {
                            if (companyUser.authUid === userData.uid || userId === userData.uid || companyUser.email === userData.email) {
                                foundUser = companyUser;
                                foundCompanyId = companyId;
                                companyData = company;
                                break;
                            }
                        }
                    }
                    
                    // Also check in admin section for company admins
                    if (!foundUser && company.admin) {
                        if (company.admin.authUid === userData.uid || company.admin.userId === userData.uid || company.admin.email === userData.email) {
                            foundUser = company.admin;
                            foundCompanyId = companyId;
                            companyData = company;
                            foundUser.isCompanyAdmin = true;
                        }
                    }
                    
                    if (foundUser) break;
                }
                
                if (foundUser) {
                    // Create userInfo from company user data
                    userInfo = {
                        uid: userData.uid,
                        email: foundUser.email || userData.email,
                        name: foundUser.name || foundUser.adminName || userData.email.split('@')[0],
                        role: foundUser.role || 'standard',
                        department: foundUser.department || 'Unknown',
                        companyId: foundCompanyId,
                        companyName: companyData.companyName || 'Unknown Company',
                        requiresPasswordChange: foundUser.requiresPasswordChange || false,
                        isFirstLogin: foundUser.isFirstLogin || false,
                        isCompanyAdmin: foundUser.isCompanyAdmin || false
                    };
                    
                    console.log('✅ User found in company scope:', foundCompanyId);
                } else {
                    throw new Error('Your account is not associated with any company. Please contact your administrator.');
                }
            }
            
            // Verify company is active if user has company data
            if (companyData && companyData.status !== 'active') {
                throw new Error('Your company account is inactive. Please contact support.');
            }
            
            // Check if this is the user's first login and requires password change
            if (userInfo.requiresPasswordChange || userInfo.isFirstLogin) {
                throw new Error('First login detected. Please use the main login page to complete account setup.');
            }
            
            // Store user info in both keys for compatibility
            const userDataToStore = {
                uid: userInfo.uid,
                email: userInfo.email,
                name: userInfo.name,
                role: userInfo.role,
                companyId: userInfo.companyId,
                companyName: userInfo.companyName,
                department: userInfo.department,
                lastLogin: new Date().toISOString(),
                isCompanyAdmin: userInfo.isCompanyAdmin || false
            };
            
            localStorage.setItem('user', JSON.stringify(userDataToStore));
            localStorage.setItem('currentUser', JSON.stringify(userDataToStore));
            
            console.log('✅ User data stored:', userDataToStore);
            
            // Update user display immediately
            if (window.updateAllUserDisplayElements) {
                window.updateAllUserDisplayElements();
            }
            
            // Close modal if it exists
            const modal = document.getElementById('loginModal');
            if (modal) {
                modal.style.display = 'none';
            }
            
            // Show success message
            if (window.showSuccessMessage) {
                window.showSuccessMessage('Welcome back, ' + userInfo.name + '!');
            } else {
                console.log('Welcome back, ' + userInfo.name + '!');
            }
            
            // Redirect to dashboard page
            setTimeout(() => {
                // Check if we're in the scripts directory by looking at the current path
                const currentPath = window.location.pathname;
                const redirectPath = currentPath.includes('/scripts/') ? '../dashboard.html' : 'dashboard.html';
                window.location.href = redirectPath;
            }, 1500);
            
        } catch (error) {
            console.error('Login error:', error);
            
            // Show error message
            const errorMessage = document.getElementById('errorMessage');
            if (errorMessage) {
                errorMessage.textContent = getErrorMessage(error.message || error.code);
                errorMessage.style.display = 'block';
            }
            
            // Hide loading state
            const loginBtn = document.getElementById('loginBtn');
            const spinner = document.querySelector('.spinner');
            if (loginBtn) loginBtn.disabled = false;
            if (spinner) spinner.style.display = 'none';
        }
    };
    
    // Helper function to get user-friendly error messages
    function getErrorMessage(errorCode) {
        const errorMessages = {
            'auth/invalid-email': 'Invalid email address format.',
            'auth/user-disabled': 'This account has been disabled.',
            'auth/user-not-found': 'No account found with this email address.',
            'auth/wrong-password': 'Incorrect password.',
            'auth/invalid-credential': 'Invalid email or password.',
            'auth/too-many-requests': 'Too many failed login attempts. Please try again later.',
            'auth/network-request-failed': 'Network error. Please check your connection and try again.',
            'auth/email-already-in-use': 'This email is already registered.',
            'auth/weak-password': 'Password should be at least 6 characters.',
            'Login system not available. Please refresh the page and try again.': 'Login system not available. Please refresh the page and try again.',
            'Firebase SDK not available': 'Login system not available. Please refresh the page and try again.',
            'Firebase services not available': 'Login system not available. Please refresh the page and try again.',
            'Email and password are required': 'Please enter both email and password.',
            'Your account is not associated with any company. Please contact your administrator.': 'Your account is not associated with any company. Please contact your administrator.',
            'Your company account is inactive. Please contact support.': 'Your company account is inactive. Please contact support.',
            'First login detected. Please use the main login page to complete account setup.': 'First login detected. Please use the main login page to complete account setup.'
        };
        
        return errorMessages[errorCode] || errorCode || 'An error occurred during login. Please try again.';
    }
    
    // Also expose as part of window object for backward compatibility
    window.loginFunctions = {
        handleLogin: window.handleLogin,
        getErrorMessage: getErrorMessage,
        initializeFirebase: initializeFirebase,
        loadFirebaseSDK: loadFirebaseSDK
    };
    
    console.log('✅ Main login.js loaded successfully - handleLogin is now available');
    console.log('🔍 window.handleLogin type:', typeof window.handleLogin);
    console.log('🔍 window.firebase available:', typeof window.firebase !== 'undefined');
    
    // Add a global flag to indicate this script is loaded
    window.mainLoginLoaded = true;
    
    // Try to initialize Firebase immediately (non-blocking)
    initializeFirebase().then(() => {
        console.log('✅ Firebase pre-initialized successfully');
    }).catch(error => {
        console.log('ℹ️ Firebase will be initialized when needed:', error.message);
    });
})();
