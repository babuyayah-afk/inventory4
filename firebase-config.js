// Firebase configuration for ABC Technologies ICT Inventory System
// COMPLETE WORKING CONFIGURATION - DO NOT MODIFY UNLESS UPDATING CREDENTIALS

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged, 
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    updateProfile,
    GoogleAuthProvider,
    OAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    getDoc,
    deleteDoc, 
    doc, 
    updateDoc, 
    query, 
    where,
    orderBy, 
    limit, 
    startAfter,
    Timestamp,
    writeBatch,
    onSnapshot,
    setDoc           // ← ADD THIS - it was missing!
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { 
    getStorage, 
    ref, 
    uploadBytes, 
    getDownloadURL, 
    deleteObject 
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-storage.js";

// ============================================
// FIREBASE CONFIGURATION
// ============================================
const firebaseConfig = {
    apiKey: "AIzaSyBFd--yRf50TNASo0RMQGKU1-toVxIdMR0",
    authDomain: "abc-technologies-ict-inventory.firebaseapp.com",
    projectId: "abc-technologies-ict-inventory",
    storageBucket: "abc-technologies-ict-inventory.firebasestorage.app",
    messagingSenderId: "1084679914399",
    appId: "1:1084679914399:web:967609dd526581109673aa"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

// ============================================
// AUTH PROVIDERS
// ============================================
// Google Provider
const googleProvider = new GoogleAuthProvider();

// Microsoft Provider
const microsoftProvider = new OAuthProvider('microsoft.com');
microsoftProvider.setCustomParameters({
    tenant: 'common'  // Allows both work and personal Microsoft accounts
});

// ============================================
// DATABASE COLLECTION REFERENCES
// ============================================
const COLLECTIONS = {
    INVENTORY: 'inventory',
    EMPLOYEES: 'employees',
    ASSIGNMENTS: 'assignments',
    MAINTENANCE: 'maintenance',
    AUDIT_LOGS: 'audit_logs',
    USERS: 'users',
    VENDORS: 'vendors'
};

// ============================================
// HELPER FUNCTIONS
// ============================================

// Generate unique ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Format date for storage
function formatDate(date = new Date()) {
    return date.toISOString().split('T')[0];
}

// Create timestamp for audit logs
function getCurrentTimestamp() {
    return Timestamp.now();
}

// ============================================
// INVENTORY CRUD OPERATIONS
// ============================================

// Get all inventory items
async function getAllInventory() {
    try {
        const inventoryRef = collection(db, COLLECTIONS.INVENTORY);
        const q = query(inventoryRef, orderBy('assetTag'));
        const querySnapshot = await getDocs(q);
        const items = [];
        querySnapshot.forEach((doc) => {
            items.push({ id: doc.id, ...doc.data() });
        });
        return items;
    } catch (error) {
        console.error("Error getting inventory:", error);
        throw error;
    }
}

// Get inventory by ID
async function getInventoryById(id) {
    try {
        const docRef = doc(db, COLLECTIONS.INVENTORY, id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() };
        }
        return null;
    } catch (error) {
        console.error("Error getting inventory item:", error);
        throw error;
    }
}

// Add inventory item
async function addInventoryItem(itemData) {
    try {
        const inventoryRef = collection(db, COLLECTIONS.INVENTORY);
        const newItem = {
            ...itemData,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: itemData.status || 'available',
            assignedTo: itemData.assignedTo || null
        };
        const docRef = await addDoc(inventoryRef, newItem);
        
        // Log audit
        await addAuditLog({
            action: 'create',
            entity: 'inventory',
            entityId: docRef.id,
            changes: itemData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return { id: docRef.id, ...newItem };
    } catch (error) {
        console.error("Error adding inventory item:", error);
        throw error;
    }
}

// Update inventory item
async function updateInventoryItem(id, itemData) {
    try {
        const docRef = doc(db, COLLECTIONS.INVENTORY, id);
        const updatedData = {
            ...itemData,
            updatedAt: getCurrentTimestamp()
        };
        await updateDoc(docRef, updatedData);
        
        // Log audit
        await addAuditLog({
            action: 'update',
            entity: 'inventory',
            entityId: id,
            changes: itemData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return { id, ...updatedData };
    } catch (error) {
        console.error("Error updating inventory item:", error);
        throw error;
    }
}

// Delete inventory item
async function deleteInventoryItem(id) {
    try {
        const docRef = doc(db, COLLECTIONS.INVENTORY, id);
        
        // Check if item is assigned
        const item = await getInventoryById(id);
        if (item && item.status === 'assigned') {
            throw new Error('Cannot delete assigned item. Please return it first.');
        }
        
        await deleteDoc(docRef);
        
        // Log audit
        await addAuditLog({
            action: 'delete',
            entity: 'inventory',
            entityId: id,
            changes: { deleted: true },
            user: getCurrentUser()?.email || 'system'
        });
        
        return true;
    } catch (error) {
        console.error("Error deleting inventory item:", error);
        throw error;
    }
}

// ============================================
// EMPLOYEES CRUD OPERATIONS
// ============================================

// Get all employees
async function getAllEmployees() {
    try {
        const employeesRef = collection(db, COLLECTIONS.EMPLOYEES);
        const q = query(employeesRef, orderBy('employeeCode'));
        const querySnapshot = await getDocs(q);
        const employees = [];
        querySnapshot.forEach((doc) => {
            employees.push({ id: doc.id, ...doc.data() });
        });
        return employees;
    } catch (error) {
        console.error("Error getting employees:", error);
        throw error;
    }
}

// Get employee by ID
async function getEmployeeById(id) {
    try {
        const docRef = doc(db, COLLECTIONS.EMPLOYEES, id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() };
        }
        return null;
    } catch (error) {
        console.error("Error getting employee:", error);
        throw error;
    }
}

// Add employee
async function addEmployee(employeeData) {
    try {
        const employeesRef = collection(db, COLLECTIONS.EMPLOYEES);
        const newEmployee = {
            ...employeeData,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: employeeData.status || 'active'
        };
        const docRef = await addDoc(employeesRef, newEmployee);
        
        // Create user account for employee
        if (employeeData.email) {
            try {
                await createUserAccount(employeeData.email, 'password123', {
                    displayName: `${employeeData.firstName} ${employeeData.lastName}`,
                    role: 'employee',
                    employeeId: docRef.id
                });
            } catch (userError) {
                console.warn('Could not create user account:', userError);
            }
        }
        
        // Log audit
        await addAuditLog({
            action: 'create',
            entity: 'employees',
            entityId: docRef.id,
            changes: employeeData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return { id: docRef.id, ...newEmployee };
    } catch (error) {
        console.error("Error adding employee:", error);
        throw error;
    }
}

// Update employee
async function updateEmployee(id, employeeData) {
    try {
        const docRef = doc(db, COLLECTIONS.EMPLOYEES, id);
        const updatedData = {
            ...employeeData,
            updatedAt: getCurrentTimestamp()
        };
        await updateDoc(docRef, updatedData);
        
        // Log audit
        await addAuditLog({
            action: 'update',
            entity: 'employees',
            entityId: id,
            changes: employeeData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return { id, ...updatedData };
    } catch (error) {
        console.error("Error updating employee:", error);
        throw error;
    }
}

// Delete employee
async function deleteEmployee(id) {
    try {
        const docRef = doc(db, COLLECTIONS.EMPLOYEES, id);
        
        // Check if employee has active assignments
        const assignments = await getEmployeeActiveAssignments(id);
        if (assignments.length > 0) {
            throw new Error(`Cannot delete employee with ${assignments.length} active assignment(s). Please return all assets first.`);
        }
        
        await deleteDoc(docRef);
        
        // Log audit
        await addAuditLog({
            action: 'delete',
            entity: 'employees',
            entityId: id,
            changes: { deleted: true },
            user: getCurrentUser()?.email || 'system'
        });
        
        return true;
    } catch (error) {
        console.error("Error deleting employee:", error);
        throw error;
    }
}

// ============================================
// ASSIGNMENTS CRUD OPERATIONS
// ============================================

// Get all assignments
async function getAllAssignments() {
    try {
        const assignmentsRef = collection(db, COLLECTIONS.ASSIGNMENTS);
        const q = query(assignmentsRef, orderBy('assignedDate', 'desc'));
        const querySnapshot = await getDocs(q);
        const assignments = [];
        querySnapshot.forEach((doc) => {
            assignments.push({ id: doc.id, ...doc.data() });
        });
        return assignments;
    } catch (error) {
        console.error("Error getting assignments:", error);
        throw error;
    }
}

// Get assignment by ID
async function getAssignmentById(id) {
    try {
        const docRef = doc(db, COLLECTIONS.ASSIGNMENTS, id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() };
        }
        return null;
    } catch (error) {
        console.error("Error getting assignment:", error);
        throw error;
    }
}

// Get employee active assignments
async function getEmployeeActiveAssignments(employeeId) {
    try {
        const assignmentsRef = collection(db, COLLECTIONS.ASSIGNMENTS);
        const q = query(
            assignmentsRef,
            where('employeeId', '==', employeeId),
            where('status', '==', 'active')
        );
        const querySnapshot = await getDocs(q);
        const assignments = [];
        querySnapshot.forEach((doc) => {
            assignments.push({ id: doc.id, ...doc.data() });
        });
        return assignments;
    } catch (error) {
        console.error("Error getting employee assignments:", error);
        throw error;
    }
}

// Add assignment
async function addAssignment(assignmentData) {
    try {
        // Start a batch for transaction
        const batch = writeBatch(db);
        
        // Add assignment
        const assignmentRef = doc(collection(db, COLLECTIONS.ASSIGNMENTS));
        const newAssignment = {
            ...assignmentData,
            id: assignmentRef.id,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: 'active'
        };
        batch.set(assignmentRef, newAssignment);
        
        // Update inventory item status
        const inventoryRef = doc(db, COLLECTIONS.INVENTORY, assignmentData.itemId);
        batch.update(inventoryRef, {
            status: 'assigned',
            assignedTo: assignmentData.employeeName,
            assignedDate: assignmentData.assignedDate,
            updatedAt: getCurrentTimestamp()
        });
        
        await batch.commit();
        
        // Log audit
        await addAuditLog({
            action: 'assign',
            entity: 'assignments',
            entityId: assignmentRef.id,
            changes: assignmentData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return newAssignment;
    } catch (error) {
        console.error("Error adding assignment:", error);
        throw error;
    }
}

// Return assignment
async function returnAssignment(assignmentId, returnData) {
    try {
        const batch = writeBatch(db);
        
        // Get assignment
        const assignment = await getAssignmentById(assignmentId);
        if (!assignment) throw new Error('Assignment not found');
        
        // Update assignment
        const assignmentRef = doc(db, COLLECTIONS.ASSIGNMENTS, assignmentId);
        batch.update(assignmentRef, {
            status: 'returned',
            returnDate: returnData.returnDate,
            returnCondition: returnData.returnCondition,
            returnNotes: returnData.returnNotes,
            updatedAt: getCurrentTimestamp()
        });
        
        // Update inventory item
        const inventoryRef = doc(db, COLLECTIONS.INVENTORY, assignment.itemId);
        batch.update(inventoryRef, {
            status: 'available',
            assignedTo: null,
            assignedDate: null,
            updatedAt: getCurrentTimestamp()
        });
        
        await batch.commit();
        
        // Log audit
        await addAuditLog({
            action: 'return',
            entity: 'assignments',
            entityId: assignmentId,
            changes: returnData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return true;
    } catch (error) {
        console.error("Error returning assignment:", error);
        throw error;
    }
}

// ============================================
// MAINTENANCE CRUD OPERATIONS
// ============================================

// Get all maintenance records
async function getAllMaintenance() {
    try {
        const maintenanceRef = collection(db, COLLECTIONS.MAINTENANCE);
        const q = query(maintenanceRef, orderBy('scheduledDate', 'desc'));
        const querySnapshot = await getDocs(q);
        const records = [];
        querySnapshot.forEach((doc) => {
            records.push({ id: doc.id, ...doc.data() });
        });
        return records;
    } catch (error) {
        console.error("Error getting maintenance records:", error);
        throw error;
    }
}

// Add maintenance record
async function addMaintenanceRecord(recordData) {
    try {
        const maintenanceRef = collection(db, COLLECTIONS.MAINTENANCE);
        const newRecord = {
            ...recordData,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            status: recordData.status || 'scheduled'
        };
        const docRef = await addDoc(maintenanceRef, newRecord);
        
        // Log audit
        await addAuditLog({
            action: 'create',
            entity: 'maintenance',
            entityId: docRef.id,
            changes: recordData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return { id: docRef.id, ...newRecord };
    } catch (error) {
        console.error("Error adding maintenance record:", error);
        throw error;
    }
}

// Complete maintenance
async function completeMaintenance(id, completionData) {
    try {
        const docRef = doc(db, COLLECTIONS.MAINTENANCE, id);
        const updatedData = {
            ...completionData,
            status: 'completed',
            completedAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp()
        };
        await updateDoc(docRef, updatedData);
        
        // Log audit
        await addAuditLog({
            action: 'complete',
            entity: 'maintenance',
            entityId: id,
            changes: completionData,
            user: getCurrentUser()?.email || 'system'
        });
        
        return { id, ...updatedData };
    } catch (error) {
        console.error("Error completing maintenance:", error);
        throw error;
    }
}

// ============================================
// AUDIT LOGS
// ============================================

// Add audit log
async function addAuditLog(logData) {
    try {
        const auditRef = collection(db, COLLECTIONS.AUDIT_LOGS);
        const newLog = {
            ...logData,
            timestamp: getCurrentTimestamp(),
            ipAddress: await getClientIP()
        };
        await addDoc(auditRef, newLog);
    } catch (error) {
        console.error("Error adding audit log:", error);
    }
}

// Get audit logs
async function getAuditLogs(filters = {}) {
    try {
        let q = collection(db, COLLECTIONS.AUDIT_LOGS);
        let constraints = [orderBy('timestamp', 'desc')];
        
        if (filters.action) {
            constraints.push(where('action', '==', filters.action));
        }
        if (filters.entity) {
            constraints.push(where('entity', '==', filters.entity));
        }
        if (filters.user) {
            constraints.push(where('user', '==', filters.user));
        }
        
        const queryRef = query(q, ...constraints, limit(100));
        const querySnapshot = await getDocs(queryRef);
        const logs = [];
        querySnapshot.forEach((doc) => {
            logs.push({ id: doc.id, ...doc.data() });
        });
        return logs;
    } catch (error) {
        console.error("Error getting audit logs:", error);
        throw error;
    }
}

// ============================================
// AUTHENTICATION FUNCTIONS
// ============================================

// Current user
let currentUser = null;

// Get current user
function getCurrentUser() {
    return currentUser;
}

// Login user
async function loginUser(email, password) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        currentUser = userCredential.user;
        
        // Update user last login
        const userRef = doc(db, COLLECTIONS.USERS, currentUser.uid);
        await updateDoc(userRef, {
            lastLogin: getCurrentTimestamp(),
            lastLoginIP: await getClientIP()
        }).catch(() => {
            // User document might not exist yet
        });
        
        // Log audit
        await addAuditLog({
            action: 'login',
            entity: 'auth',
            entityId: currentUser.uid,
            changes: { email: currentUser.email },
            user: currentUser.email
        });
        
        return currentUser;
    } catch (error) {
        console.error("Error logging in:", error);
        throw error;
    }
}

// Logout user
async function logoutUser() {
    try {
        if (currentUser) {
            await addAuditLog({
                action: 'logout',
                entity: 'auth',
                entityId: currentUser.uid,
                changes: { email: currentUser.email },
                user: currentUser.email
            });
        }
        await signOut(auth);
        currentUser = null;
    } catch (error) {
        console.error("Error logging out:", error);
        throw error;
    }
}

// Create user account
async function createUserAccount(email, password, userData = {}) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Update profile
        if (userData.displayName) {
            await updateProfile(user, { displayName: userData.displayName });
        }
        
        // Store user data in Firestore
        const userRef = doc(db, COLLECTIONS.USERS, user.uid);
        await setDoc(userRef, {
            email: user.email,
            displayName: userData.displayName || email.split('@')[0],
            role: userData.role || 'employee',
            employeeId: userData.employeeId || null,
            createdAt: getCurrentTimestamp(),
            updatedAt: getCurrentTimestamp(),
            ...userData
        });
        
        return user;
    } catch (error) {
        console.error("Error creating user:", error);
        throw error;
    }
}

// Check if user is authenticated
function isAuthenticated() {
    return currentUser !== null;
}

// Get user role
async function getUserRole() {
    if (!currentUser) return null;
    try {
        const userRef = doc(db, COLLECTIONS.USERS, currentUser.uid);
        const userDoc = await getDoc(userRef);
        if (userDoc.exists()) {
            return userDoc.data().role;
        }
        return null;
    } catch (error) {
        console.error("Error getting user role:", error);
        return null;
    }
}

// ============================================
// GOOGLE & MICROSOFT SIGN-IN FUNCTIONS
// ============================================

// Sign in with Google
async function signInWithGoogle() {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        
        // Check if user document exists in Firestore
        const userRef = doc(db, COLLECTIONS.USERS, user.uid);
        const userDoc = await getDoc(userRef);
        
        if (!userDoc.exists()) {
            // Create new user document
            await setDoc(userRef, {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName,
                photoURL: user.photoURL,
                role: 'user',
                createdAt: getCurrentTimestamp(),
                lastLogin: getCurrentTimestamp()
            });
        } else {
            // Update last login
            await updateDoc(userRef, {
                lastLogin: getCurrentTimestamp()
            });
        }
        
        // Log audit
        await addAuditLog({
            action: 'google_login',
            entity: 'auth',
            entityId: user.uid,
            changes: { email: user.email },
            user: user.email
        });
        
        return { success: true, user };
    } catch (error) {
        console.error("Error signing in with Google:", error);
        return { success: false, error: error.message };
    }
}

// Sign in with Microsoft
async function signInWithMicrosoft() {
    try {
        const result = await signInWithPopup(auth, microsoftProvider);
        const user = result.user;
        
        // Check if user document exists in Firestore
        const userRef = doc(db, COLLECTIONS.USERS, user.uid);
        const userDoc = await getDoc(userRef);
        
        if (!userDoc.exists()) {
            // Create new user document
            await setDoc(userRef, {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName,
                photoURL: user.photoURL,
                role: 'user',
                createdAt: getCurrentTimestamp(),
                lastLogin: getCurrentTimestamp()
            });
        } else {
            // Update last login
            await updateDoc(userRef, {
                lastLogin: getCurrentTimestamp()
            });
        }
        
        // Log audit
        await addAuditLog({
            action: 'microsoft_login',
            entity: 'auth',
            entityId: user.uid,
            changes: { email: user.email },
            user: user.email
        });
        
        return { success: true, user };
    } catch (error) {
        console.error("Error signing in with Microsoft:", error);
        return { success: false, error: error.message };
    }
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

// Get client IP (for audit logs)
async function getClientIP() {
    try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        return data.ip;
    } catch (error) {
        return 'unknown';
    }
}

// Real-time listener setup
function setupRealtimeListeners(callbacks) {
    // Inventory listener
    if (callbacks.onInventoryUpdate) {
        const inventoryRef = collection(db, COLLECTIONS.INVENTORY);
        onSnapshot(inventoryRef, (snapshot) => {
            const items = [];
            snapshot.docChanges().forEach((change) => {
                const item = { id: change.doc.id, ...change.doc.data() };
                if (change.type === 'added') items.push(item);
                if (change.type === 'modified') items.push(item);
                if (change.type === 'removed') items.push(item);
            });
            callbacks.onInventoryUpdate(items);
        });
    }
    
    // Employees listener
    if (callbacks.onEmployeesUpdate) {
        const employeesRef = collection(db, COLLECTIONS.EMPLOYEES);
        onSnapshot(employeesRef, (snapshot) => {
            const employees = [];
            snapshot.docChanges().forEach((change) => {
                const employee = { id: change.doc.id, ...change.doc.data() };
                employees.push(employee);
            });
            callbacks.onEmployeesUpdate(employees);
        });
    }
    
    // Assignments listener
    if (callbacks.onAssignmentsUpdate) {
        const assignmentsRef = collection(db, COLLECTIONS.ASSIGNMENTS);
        onSnapshot(assignmentsRef, (snapshot) => {
            const assignments = [];
            snapshot.docChanges().forEach((change) => {
                const assignment = { id: change.doc.id, ...change.doc.data() };
                assignments.push(assignment);
            });
            callbacks.onAssignmentsUpdate(assignments);
        });
    }
}

// Initialize default data (for first-time setup)
async function initializeDefaultData() {
    try {
        // Check if data exists
        const inventory = await getAllInventory();
        if (inventory.length === 0) {
            console.log('Initializing default inventory data...');
            
            // Add default inventory items
            const defaultItems = [
                {
                    assetTag: 'ABC-LT-001',
                    category: 'laptop',
                    brand: 'Dell',
                    model: 'Latitude 5420',
                    serialNumber: 'SN123456789',
                    status: 'available',
                    purchaseCost: 1200,
                    purchaseDate: '2022-03-01',
                    warrantyExpiry: '2025-03-01',
                    location: 'Office A',
                    specifications: 'Intel i7, 16GB RAM, 512GB SSD'
                },
                {
                    assetTag: 'ABC-LT-002',
                    category: 'laptop',
                    brand: 'HP',
                    model: 'EliteBook 840',
                    serialNumber: 'SN987654321',
                    status: 'available',
                    purchaseCost: 1100,
                    purchaseDate: '2021-06-15',
                    warrantyExpiry: '2024-06-15',
                    location: 'Marketing Dept',
                    specifications: 'Intel i5, 8GB RAM, 256GB SSD'
                },
                {
                    assetTag: 'ABC-DT-001',
                    category: 'desktop',
                    brand: 'Dell',
                    model: 'OptiPlex 7080',
                    serialNumber: 'SN456789123',
                    status: 'available',
                    purchaseCost: 900,
                    purchaseDate: '2023-01-10',
                    warrantyExpiry: '2026-01-10',
                    location: 'IT Room',
                    specifications: 'Intel i7, 32GB RAM, 1TB HDD'
                }
            ];
            
            for (const item of defaultItems) {
                await addInventoryItem(item);
            }
        }
        
        // Check if employees exist
        const employees = await getAllEmployees();
        if (employees.length === 0) {
            console.log('Initializing default employees...');
            const defaultEmployees = [
                {
                    employeeCode: 'EMP001',
                    firstName: 'John',
                    lastName: 'Smith',
                    department: 'IT',
                    designation: 'System Administrator',
                    email: 'john.smith@abctech.com',
                    phone: '+254700000001',
                    status: 'active',
                    type: 'full-time',
                    joinDate: '2022-01-15'
                },
                {
                    employeeCode: 'EMP002',
                    firstName: 'Sarah',
                    lastName: 'Johnson',
                    department: 'Marketing',
                    designation: 'Marketing Manager',
                    email: 'sarah.johnson@abctech.com',
                    phone: '+254700000002',
                    status: 'active',
                    type: 'full-time',
                    joinDate: '2021-06-01'
                }
            ];
            
            for (const emp of defaultEmployees) {
                await addEmployee(emp);
            }
        }
        
        // Create admin user if doesn't exist
        try {
            const adminEmail = 'admin@abctech.com';
            await createUserAccount(adminEmail, 'admin123', {
                displayName: 'System Administrator',
                role: 'admin'
            });
        } catch (adminError) {
            // User might already exist, that's fine
            console.log('Admin user may already exist');
        }
        
    } catch (error) {
        console.error('Error initializing default data:', error);
    }
}

// ============================================
// EXPORTS
// ============================================

export {
    // Firebase instances
    db,
    auth,
    storage,
    
    // Collections
    COLLECTIONS,
    
    // Helper functions
    generateId,
    formatDate,
    getCurrentTimestamp,
    
    // Inventory functions
    getAllInventory,
    getInventoryById,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    
    // Employee functions
    getAllEmployees,
    getEmployeeById,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    
    // Assignment functions
    getAllAssignments,
    getAssignmentById,
    getEmployeeActiveAssignments,
    addAssignment,
    returnAssignment,
    
    // Maintenance functions
    getAllMaintenance,
    addMaintenanceRecord,
    completeMaintenance,
    
    // Audit functions
    addAuditLog,
    getAuditLogs,
    
    // Auth functions
    loginUser,
    logoutUser,
    createUserAccount,
    getCurrentUser,
    isAuthenticated,
    getUserRole,
    onAuthStateChanged,
    sendPasswordResetEmail,
    
    // Google & Microsoft sign-in functions
    signInWithGoogle,
    signInWithMicrosoft,
    
    // Utility functions
    setupRealtimeListeners,
    initializeDefaultData
};