import * as clientStore from '../storage/clientStore.js';
import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import * as progressStorage from '../storage/progressStorage.js';
import * as reminders from '../utils/reminders.js';
import * as backup from '../utils/backup.js';

async function getClients() {
    return clientStore.getAllClients();
}

async function getClientById(clientId) {
    return clientStore.getClientById(Number(clientId));
}

async function createClient(data) {
    return clientStore.addClient(data);
}

async function updateClient(clientId, updates) {
    return clientStore.updateClient(Number(clientId), updates);
}

async function deleteClient(clientId) {
    return clientStore.deleteClient(Number(clientId));
}

async function getClientSubscriptionStatus(client) {
    return clientStore.getClientSubscriptionStatus(client);
}

async function getScheduledWorkouts() {
    return scheduledWorkoutStore.getAllScheduledWorkouts();
}

async function getScheduledWorkoutById(id) {
    return scheduledWorkoutStore.getScheduledWorkoutById(Number(id));
}

async function createScheduledWorkout(data) {
    return scheduledWorkoutStore.addScheduledWorkout(data);
}

async function updateScheduledWorkout(id, updates) {
    return scheduledWorkoutStore.updateScheduledWorkout(Number(id), updates);
}

async function deleteScheduledWorkout(id, options = {}) {
    return scheduledWorkoutStore.deleteScheduledWorkout(Number(id), options);
}

async function getProgressMeasurements() {
    return progressStorage.getProgressMeasurements();
}

async function getClientProgressMeasurements(clientId) {
    return progressStorage.getClientProgressMeasurements(Number(clientId));
}

async function createProgressMeasurement(data) {
    return progressStorage.addProgressMeasurement(data);
}

async function updateProgressMeasurement(id, updates) {
    return progressStorage.updateProgressMeasurement(Number(id), updates);
}

async function deleteProgressMeasurement(id) {
    return progressStorage.deleteProgressMeasurement(Number(id));
}

async function getReminders() {
    return reminders.getReminders();
}

async function getUnreadRemindersCount() {
    return reminders.getUnreadRemindersCount();
}

async function markReminderAsRead(id) {
    return reminders.markReminderAsRead(id);
}

async function markAllRemindersAsRead() {
    return reminders.markAllRemindersAsRead();
}

async function exportBackup() {
    return backup.exportBackup();
}

async function importBackup(file) {
    return backup.importBackup(file);
}

export const crmApi = {
    getClients,
    getClientById,
    createClient,
    updateClient,
    deleteClient,
    getClientSubscriptionStatus,
    getScheduledWorkouts,
    getScheduledWorkoutById,
    createScheduledWorkout,
    updateScheduledWorkout,
    deleteScheduledWorkout,
    getProgressMeasurements,
    getClientProgressMeasurements,
    createProgressMeasurement,
    updateProgressMeasurement,
    deleteProgressMeasurement,
    getReminders,
    getUnreadRemindersCount,
    markReminderAsRead,
    markAllRemindersAsRead,
    exportBackup,
    importBackup
};

export default crmApi;
