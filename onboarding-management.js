// Employee Onboarding Management System
import { db, auth } from './firebase-config.js';
import { 
    collection, 
    doc, 
    addDoc, 
    getDocs, 
    updateDoc, 
    deleteDoc, 
    query, 
    where, 
    orderBy,
    onSnapshot,
    serverTimestamp,
    getDoc
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// Global variables
let currentUser = null;
let onboardingData = [];
let employeeData = [];
let templateData = [];
let analyticsData = {};

// Initialize the page
document.addEventListener('DOMContentLoaded', function() {
    initializeOnboardingManagement();
});

// Authentication state listener
auth.onAuthStateChanged((user) => {
    if (user) {
        currentUser = user;
        loadOnboardingData();
        loadEmployeeData();
        loadTemplateData();
        calculateAnalytics();
    } else {
        window.location.href = 'login.html';
    }
});

async function initializeOnboardingManagement() {
    try {
        // Initialize event listeners
        setupEventListeners();
        
        // Initialize search functionality
        initializeSearch();
        
        // Initialize tab functionality
        initializeTabs();
        
        // Load initial data
        await Promise.all([
            loadOnboardingData(),
            loadEmployeeData(),
            loadTemplateData()
        ]);
        
        // Update dashboard
        updateDashboard();
        
        console.log('Onboarding Management initialized successfully');
    } catch (error) {
        console.error('Error initializing Onboarding Management:', error);
        showNotification('Error initializing Onboarding Management', 'error');
    }
}

function setupEventListeners() {
    // Search functionality
    const searchInput = document.getElementById('searchOnboarding');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(filterOnboarding, 300));
    }

    // Filter functionality
    const departmentFilter = document.getElementById('departmentFilter');
    const statusFilter = document.getElementById('statusFilter');
    const priorityFilter = document.getElementById('priorityFilter');

    if (departmentFilter) departmentFilter.addEventListener('change', filterOnboardingData);
    if (statusFilter) statusFilter.addEventListener('change', filterOnboardingData);
    if (priorityFilter) priorityFilter.addEventListener('change', filterOnboardingData);

    // Form submissions
    const newOnboardingForm = document.getElementById('newOnboardingForm');
    if (newOnboardingForm) {
        newOnboardingForm.addEventListener('submit', handleNewOnboarding);
    }

    const newTemplateForm = document.getElementById('newTemplateForm');
    if (newTemplateForm) {
        newTemplateForm.addEventListener('submit', handleNewTemplate);
    }

    // Modal close buttons
    setupModalListeners();

    // Tab functionality
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            showTab(tabName);
        });
    });

    // Action buttons
    document.addEventListener('click', function(e) {
        if (e.target.matches('.btn-new-onboarding')) {
            openModal('newOnboardingModal');
        }
        if (e.target.matches('.btn-new-template')) {
            openModal('newTemplateModal');
        }
        if (e.target.matches('.btn-view-details')) {
            const onboardingId = e.target.getAttribute('data-id');
            viewOnboardingDetails(onboardingId);
        }
        if (e.target.matches('.btn-edit-onboarding')) {
            const onboardingId = e.target.getAttribute('data-id');
            editOnboarding(onboardingId);
        }
        if (e.target.matches('.btn-complete-step')) {
            const stepId = e.target.getAttribute('data-step-id');
            const onboardingId = e.target.getAttribute('data-onboarding-id');
            completeOnboardingStep(onboardingId, stepId);
        }
        if (e.target.matches('.btn-send-reminder')) {
            const onboardingId = e.target.getAttribute('data-id');
            sendOnboardingReminder(onboardingId);
        }
    });
}

function initializeTabs() {
    // Show active tab by default
    showTab('active');
}

function showTab(tabName) {
    // Hide all tab contents
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => {
        content.style.display = 'none';
    });

    // Remove active class from all tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab content
    const selectedTab = document.getElementById(`${tabName}Tab`);
    if (selectedTab) {
        selectedTab.style.display = 'block';
    }

    // Add active class to selected tab button
    const selectedBtn = document.querySelector(`[data-tab="${tabName}"]`);
    if (selectedBtn) {
        selectedBtn.classList.add('active');
    }    // Load appropriate data for the tab
    switch(tabName) {
        case 'active':
            renderActiveOnboarding();
            break;
        case 'completed':
            renderCompletedOnboarding();
            break;
        case 'templates':
            renderTemplates();
            break;
        case 'analytics':
            renderAnalytics();
            break;
    }
}

// Load onboarding data from Firestore
async function loadOnboardingData() {
    try {
        const onboardingCollection = collection(db, 'onboarding');
        const onboardingSnapshot = await getDocs(onboardingCollection);
        
        onboardingData = [];
        onboardingSnapshot.forEach((doc) => {
            const data = doc.data();
            data.id = doc.id;
            onboardingData.push(data);
        });

        console.log('Loaded onboarding data:', onboardingData.length, 'records');
        renderActiveOnboarding();
        renderCompletedOnboarding();
        updateDashboard();
    } catch (error) {
        console.error('Error loading onboarding data:', error);
        showNotification('Error loading onboarding data', 'error');
    }
}

// Load employee data
async function loadEmployeeData() {
    try {
        const employeeCollection = collection(db, 'employees');
        const employeeSnapshot = await getDocs(employeeCollection);
        
        employeeData = [];
        employeeSnapshot.forEach((doc) => {
            const data = doc.data();
            data.id = doc.id;
            employeeData.push(data);
        });

        console.log('Loaded employee data:', employeeData.length, 'records');
        populateEmployeeDropdowns();
    } catch (error) {
        console.error('Error loading employee data:', error);
        showNotification('Error loading employee data', 'error');
    }
}

// Load template data
async function loadTemplateData() {
    try {
        const templateCollection = collection(db, 'onboarding_templates');
        const templateSnapshot = await getDocs(templateCollection);
        
        templateData = [];
        templateSnapshot.forEach((doc) => {
            const data = doc.data();
            data.id = doc.id;
            templateData.push(data);
        });

        console.log('Loaded template data:', templateData.length, 'records');
        renderTemplates();
        populateTemplateDropdowns();
    } catch (error) {
        console.error('Error loading template data:', error);
        showNotification('Error loading template data', 'error');
    }
}

function populateEmployeeDropdowns() {
    const employeeSelects = document.querySelectorAll('.employee-select');
    employeeSelects.forEach(select => {
        select.innerHTML = '<option value="">Select Employee</option>';
        employeeData.forEach(employee => {
            const option = document.createElement('option');
            option.value = employee.id;
            option.textContent = `${employee.firstName} ${employee.lastName}`;
            select.appendChild(option);
        });
    });
}

function populateTemplateDropdowns() {
    const templateSelects = document.querySelectorAll('.template-select');
    templateSelects.forEach(select => {
        select.innerHTML = '<option value="">Select Template</option>';
        templateData.forEach(template => {
            const option = document.createElement('option');
            option.value = template.id;
            option.textContent = template.name;
            select.appendChild(option);
        });
    });
}

// Update dashboard cards
function updateDashboard() {
    const activeOnboarding = onboardingData.filter(item => item.status === 'active' || item.status === 'in_progress');
    const completedOnboarding = onboardingData.filter(item => item.status === 'completed');
    const overdueOnboarding = onboardingData.filter(item => {
        const dueDate = new Date(item.dueDate);
        return item.status !== 'completed' && dueDate < new Date();
    });

    // Update dashboard cards
    updateDashboardCard('activeCount', activeOnboarding.length);
    updateDashboardCard('completedCount', completedOnboarding.length);
    updateDashboardCard('overdueCount', overdueOnboarding.length);
    updateDashboardCard('templateCount', templateData.length);

    // Calculate completion rate
    const totalOnboarding = onboardingData.length;
    const completionRate = totalOnboarding > 0 ? Math.round((completedOnboarding.length / totalOnboarding) * 100) : 0;
    updateDashboardCard('completionRate', `${completionRate}%`);

    // Calculate average completion time
    const avgCompletionTime = calculateAverageCompletionTime();
    updateDashboardCard('avgCompletionTime', avgCompletionTime);
}

function updateDashboardCard(cardId, value) {
    const card = document.getElementById(cardId);
    if (card) {
        card.textContent = value;
    }
}

function calculateAverageCompletionTime() {
    const completedItems = onboardingData.filter(item => 
        item.status === 'completed' && item.startDate && item.completedDate
    );

    if (completedItems.length === 0) return '0 days';

    const totalDays = completedItems.reduce((sum, item) => {
        const start = new Date(item.startDate);
        const end = new Date(item.completedDate);
        const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
        return sum + diffDays;
    }, 0);

    const avgDays = Math.round(totalDays / completedItems.length);
    return `${avgDays} days`;
}

// Render active onboarding
function renderActiveOnboarding() {
    const tableBody = document.getElementById('activeOnboardingTableBody');
    if (!tableBody) return;

    const activeItems = onboardingData.filter(item => 
        item.status === 'active' || item.status === 'in_progress'
    );

    if (activeItems.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center">No active onboarding processes found</td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = activeItems.map(item => {
        const employee = employeeData.find(emp => emp.id === item.employeeId);
        const employeeName = employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown Employee';
        
        const progress = calculateProgress(item);
        const statusClass = getStatusClass(item.status);
        const priorityClass = getPriorityClass(item.priority);

        return `
            <tr>
                <td>${employeeName}</td>
                <td>${item.department}</td>
                <td>${item.position}</td>
                <td>${formatDate(item.startDate)}</td>
                <td>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                        <span class="progress-text">${progress}%</span>
                    </div>
                </td>
                <td><span class="badge ${statusClass}">${formatStatus(item.status)}</span></td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary btn-view-details" data-id="${item.id}">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-warning btn-edit-onboarding" data-id="${item.id}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-info btn-send-reminder" data-id="${item.id}">
                            <i class="fas fa-bell"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Render completed onboarding
function renderCompletedOnboarding() {
    const tableBody = document.getElementById('completedOnboardingTableBody');
    if (!tableBody) return;

    const completedItems = onboardingData.filter(item => item.status === 'completed');

    if (completedItems.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center">No completed onboarding processes found</td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = completedItems.map(item => {
        const employee = employeeData.find(emp => emp.id === item.employeeId);
        const employeeName = employee ? `${employee.firstName} ${employee.lastName}` : 'Unknown Employee';
        
        const completionTime = calculateCompletionDays(item);

        return `
            <tr>
                <td>${employeeName}</td>
                <td>${item.department}</td>
                <td>${item.position}</td>
                <td>${formatDate(item.startDate)}</td>
                <td>${formatDate(item.completedDate)}</td>
                <td>${completionTime} days</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary btn-view-details" data-id="${item.id}">
                            <i class="fas fa-eye"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Render templates
function renderTemplates() {
    const tableBody = document.getElementById('templatesTableBody');
    if (!tableBody) return;

    if (templateData.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center">No onboarding templates found</td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = templateData.map(template => {
        const stepsCount = template.steps ? template.steps.length : 0;
        const durationDays = template.estimatedDuration || 'N/A';

        return `
            <tr>
                <td>${template.name}</td>
                <td>${template.department}</td>
                <td>${template.position}</td>
                <td>${stepsCount}</td>
                <td>${durationDays} days</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary btn-view-template" data-id="${template.id}">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-warning btn-edit-template" data-id="${template.id}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-success btn-use-template" data-id="${template.id}">
                            <i class="fas fa-play"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Calculate progress percentage
function calculateProgress(onboardingItem) {
    if (!onboardingItem.steps || onboardingItem.steps.length === 0) {
        return 0;
    }

    const completedSteps = onboardingItem.steps.filter(step => step.completed).length;
    const totalSteps = onboardingItem.steps.length;
    
    return Math.round((completedSteps / totalSteps) * 100);
}

function calculateCompletionDays(item) {
    if (!item.startDate || !item.completedDate) return 'N/A';
    
    const start = new Date(item.startDate);
    const end = new Date(item.completedDate);
    const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    
    return diffDays;
}

// Handle new onboarding form submission
async function handleNewOnboarding(e) {
    e.preventDefault();
    
    try {
        const formData = new FormData(e.target);
        const templateId = formData.get('templateId');
        
        let steps = [];
        if (templateId) {
            const template = templateData.find(t => t.id === templateId);
            if (template && template.steps) {
                steps = template.steps.map(step => ({
                    ...step,
                    completed: false,
                    completedDate: null,
                    assignedTo: null
                }));
            }
        }

        const onboardingData = {
            employeeId: formData.get('employeeId'),
            department: formData.get('department'),
            position: formData.get('position'),
            startDate: formData.get('startDate'),
            dueDate: formData.get('dueDate'),
            priority: formData.get('priority') || 'medium',
            status: 'active',
            templateId: templateId || null,
            steps: steps,
            notes: formData.get('notes') || '',
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };

        const docRef = await addDoc(collection(db, 'onboarding'), onboardingData);
        console.log('New onboarding created with ID:', docRef.id);

        showNotification('New onboarding process created successfully', 'success');
        closeModal('newOnboardingModal');
        e.target.reset();
        
        // Reload data
        await loadOnboardingData();

    } catch (error) {
        console.error('Error creating new onboarding:', error);
        showNotification('Error creating new onboarding process', 'error');
    }
}

// Handle new template form submission
async function handleNewTemplate(e) {
    e.preventDefault();
    
    try {
        const formData = new FormData(e.target);
        
        // Parse steps from textarea
        const stepsText = formData.get('steps');
        const steps = stepsText.split('\n').filter(step => step.trim()).map((step, index) => ({
            id: `step_${index + 1}`,
            title: step.trim(),
            description: '',
            estimatedDays: 1,
            required: true,
            completed: false
        }));

        const templateData = {
            name: formData.get('templateName'),
            department: formData.get('department'),
            position: formData.get('position'),
            description: formData.get('description') || '',
            estimatedDuration: parseInt(formData.get('estimatedDuration')) || 30,
            steps: steps,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        };

        const docRef = await addDoc(collection(db, 'onboarding_templates'), templateData);
        console.log('New template created with ID:', docRef.id);

        showNotification('New onboarding template created successfully', 'success');
        closeModal('newTemplateModal');
        e.target.reset();
        
        // Reload template data
        await loadTemplateData();

    } catch (error) {
        console.error('Error creating new template:', error);
        showNotification('Error creating new template', 'error');
    }
}

// Complete onboarding step
async function completeOnboardingStep(onboardingId, stepId) {
    try {
        const onboardingRef = doc(db, 'onboarding', onboardingId);
        const onboardingDoc = await getDoc(onboardingRef);
        
        if (!onboardingDoc.exists()) {
            throw new Error('Onboarding record not found');
        }

        const data = onboardingDoc.data();
        const steps = data.steps || [];
        
        // Update the specific step
        const stepIndex = steps.findIndex(step => step.id === stepId);
        if (stepIndex !== -1) {
            steps[stepIndex].completed = true;
            steps[stepIndex].completedDate = new Date().toISOString();
            steps[stepIndex].completedBy = currentUser.uid;
        }

        // Check if all steps are completed
        const allCompleted = steps.every(step => step.completed);
        const updateData = {
            steps: steps,
            updatedAt: serverTimestamp()
        };

        if (allCompleted) {
            updateData.status = 'completed';
            updateData.completedDate = new Date().toISOString();
        }

        await updateDoc(onboardingRef, updateData);
        
        showNotification('Onboarding step completed successfully', 'success');
        await loadOnboardingData();

    } catch (error) {
        console.error('Error completing onboarding step:', error);
        showNotification('Error completing onboarding step', 'error');
    }
}

// Send onboarding reminder
async function sendOnboardingReminder(onboardingId) {
    try {
        // Here you would implement the reminder logic
        // For now, we'll just show a notification
        showNotification('Reminder sent successfully', 'success');
        
        // You could also log this action in the database
        console.log('Reminder sent for onboarding:', onboardingId);
        
    } catch (error) {
        console.error('Error sending reminder:', error);
        showNotification('Error sending reminder', 'error');
    }
}

// Utility functions
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatStatus(status) {
    const statusMap = {
        'active': 'Active',
        'in_progress': 'In Progress',
        'completed': 'Completed',
        'overdue': 'Overdue',
        'cancelled': 'Cancelled'
    };
    return statusMap[status] || status;
}

function getStatusClass(status) {
    const classMap = {
        'active': 'badge-primary',
        'in_progress': 'badge-warning',
        'completed': 'badge-success',
        'overdue': 'badge-danger',
        'cancelled': 'badge-secondary'
    };
    return classMap[status] || 'badge-secondary';
}

function getPriorityClass(priority) {
    const classMap = {
        'high': 'badge-danger',
        'medium': 'badge-warning',
        'low': 'badge-success'
    };
    return classMap[priority] || 'badge-secondary';
}

// Modal functions
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('show');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
    }
}

function setupModalListeners() {
    // Close button listeners
    document.addEventListener('click', function(e) {
        if (e.target.matches('.close-modal')) {
            const modal = e.target.closest('.modal');
            if (modal) {
                modal.classList.remove('show');
            }
        }
    });

    // Click outside modal to close
    document.addEventListener('click', function(e) {
        if (e.target.matches('.modal')) {
            e.target.classList.remove('show');
        }
    });
}

// Search and filter functions
function initializeSearch() {
    const searchInput = document.getElementById('searchOnboarding');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(filterOnboarding, 300));
    }
}

function filterOnboarding() {
    const searchTerm = document.getElementById('searchOnboarding')?.value.toLowerCase() || '';
    const departmentFilter = document.getElementById('departmentFilter')?.value || '';
    const statusFilter = document.getElementById('statusFilter')?.value || '';
    
    // Apply filters and re-render tables
    renderActiveOnboarding();
    renderCompletedOnboarding();
}

function filterOnboardingData() {
    filterOnboarding();
}

// Debounce function for search
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Notification function
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas ${getNotificationIcon(type)}"></i>
        <span>${message}</span>
        <button class="close-notification">&times;</button>
    `;

    // Add to notification container
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        document.body.appendChild(container);
    }

    container.appendChild(notification);

    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 5000);

    // Close button listener
    notification.querySelector('.close-notification').addEventListener('click', () => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    });
}

function getNotificationIcon(type) {
    const iconMap = {
        'success': 'fa-check-circle',
        'error': 'fa-exclamation-circle',
        'warning': 'fa-exclamation-triangle',
        'info': 'fa-info-circle'
    };
    return iconMap[type] || 'fa-info-circle';
}

// Analytics functions
function calculateAnalytics() {
    analyticsData = {
        totalOnboarding: onboardingData.length,
        activeOnboarding: onboardingData.filter(item => item.status === 'active' || item.status === 'in_progress').length,
        completedOnboarding: onboardingData.filter(item => item.status === 'completed').length,
        overdueOnboarding: onboardingData.filter(item => {
            const dueDate = new Date(item.dueDate);
            return item.status !== 'completed' && dueDate < new Date();
        }).length,
        completionRate: 0,
        averageCompletionTime: 0,
        departmentBreakdown: {},
        monthlyTrends: {}
    };

    // Calculate completion rate
    if (analyticsData.totalOnboarding > 0) {
        analyticsData.completionRate = Math.round((analyticsData.completedOnboarding / analyticsData.totalOnboarding) * 100);
    }

    // Calculate average completion time
    const completedItems = onboardingData.filter(item => 
        item.status === 'completed' && item.startDate && item.completedDate
    );

    if (completedItems.length > 0) {
        const totalDays = completedItems.reduce((sum, item) => {
            const start = new Date(item.startDate);
            const end = new Date(item.completedDate);
            const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
            return sum + diffDays;
        }, 0);
        analyticsData.averageCompletionTime = Math.round(totalDays / completedItems.length);
    }

    // Department breakdown
    onboardingData.forEach(item => {
        const dept = item.department || 'Unknown';
        if (!analyticsData.departmentBreakdown[dept]) {
            analyticsData.departmentBreakdown[dept] = {
                total: 0,
                completed: 0,
                active: 0
            };
        }
        analyticsData.departmentBreakdown[dept].total++;
        
        if (item.status === 'completed') {
            analyticsData.departmentBreakdown[dept].completed++;
        } else if (item.status === 'active' || item.status === 'in_progress') {
            analyticsData.departmentBreakdown[dept].active++;
        }
    });
}

function renderAnalytics() {
    const analyticsContainer = document.getElementById('analyticsContent');
    if (!analyticsContainer) return;

    calculateAnalytics();

    analyticsContainer.innerHTML = `
        <div class="analytics-grid">
            <div class="analytics-card">
                <h3>Overall Statistics</h3>
                <div class="stat-item">
                    <span class="stat-label">Total Onboarding Processes:</span>
                    <span class="stat-value">${analyticsData.totalOnboarding}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Completion Rate:</span>
                    <span class="stat-value">${analyticsData.completionRate}%</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Average Completion Time:</span>
                    <span class="stat-value">${analyticsData.averageCompletionTime} days</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">Overdue Processes:</span>
                    <span class="stat-value text-danger">${analyticsData.overdueOnboarding}</span>
                </div>
            </div>

            <div class="analytics-card">
                <h3>Department Breakdown</h3>
                <div class="department-stats">
                    ${Object.entries(analyticsData.departmentBreakdown).map(([dept, stats]) => `
                        <div class="dept-stat">
                            <strong>${dept}</strong>
                            <div class="dept-numbers">
                                <span>Total: ${stats.total}</span>
                                <span>Completed: ${stats.completed}</span>
                                <span>Active: ${stats.active}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

// Export functions for use in HTML
window.onboardingManagement = {
    openModal,
    closeModal,
    showTab,
    completeOnboardingStep,
    sendOnboardingReminder
};
