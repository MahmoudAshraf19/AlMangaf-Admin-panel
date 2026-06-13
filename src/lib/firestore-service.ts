/**
 * Unified Firestore Service
 * 
 * This file provides a centralized service for all Firestore operations.
 * It combines queries, mutations, and realtime hooks for easy access.
 * 
 * Usage:
 * import { firestoreService } from '@/lib/firestore-service';
 * 
 * // Queries
 * const products = await firestoreService.products.getAll();
 * const product = await firestoreService.products.get('prod_001');
 * 
 * // Mutations
 * const productId = await firestoreService.products.create({ name: 'New Product', ... });
 * await firestoreService.products.update('prod_001', { name: 'Updated' });
 * await firestoreService.products.delete('prod_001');
 * 
 * // Realtime (in React components)
 * const { data: products } = firestoreService.products.useRealtime();
 */

import {
  // Queries
  fetchAppConfig,
  fetchCategories,
  fetchProducts,
  fetchOrders,
  fetchOrder,
  fetchUsers,
  fetchCustomers,
  fetchDepartments,
  fetchRoles,
  fetchOrderEvents,
  fetchNotifications,
  fetchArchives,
  fetchAppSessions,
  fetchAuditLogs,
  appConfigQuery,
  categoriesQuery,
  productsQuery,
  ordersQuery,
  orderQuery,
  usersQuery,
  customersQuery,
  departmentsQuery,
  rolesQuery,
  orderEventsQuery,
  notificationsQuery,
  archivesQuery,
  appSessionsQuery,
  auditLogsQuery,
} from './queries';

import {
  // Mutations
  upsertCustomer,
  deleteCustomer,
  upsertCategory,
  deleteCategory,
  upsertProduct,
  deleteProduct,
  updateAppConfig,
  createOrder,
  transitionOrder,
  markOrderInvoice,
  markOrderPrinted,
  markOrderShared,
  upsertDepartment,
  deleteDepartment,
  upsertRole,
  deleteRole,
  upsertUser,
  deleteUser,
  createOrderEvent,
  deleteOrderEvent,
  createNotification,
  markNotificationAsRead,
  deleteNotification,
  createArchive,
  deleteArchive,
  createOrUpdateSession,
  deleteSession,
  createAuditLog,
  deleteAuditLog,
} from './mutations';

import {
  // Realtime
  useRealtimeOrders,
  useRealtimeOrder,
  useRealtimeCategories,
  useRealtimeProducts,
  useRealtimeCustomers,
  useRealtimeUsers,
  useRealtimeAppConfig,
  useRealtimeDepartments,
  useRealtimeRoles,
  useRealtimeOrderEvents,
  useRealtimeNotifications,
  useRealtimeArchives,
  useRealtimeAuditLogs,
} from './realtime';

import type {
  AppConfig,
  Archive,
  AuditLog,
  Category,
  Customer,
  Department,
  Notification,
  OrderDoc,
  OrderEvent,
  Product,
  Role,
  UserProfile,
} from './types';

/* ─── App Config Service ───────────────────────────────────── */

export const appConfigService = {
  // Queries
  getAll: fetchAppConfig,
  query: appConfigQuery,
  
  // Mutations
  update: updateAppConfig,
  
  // Realtime
  useRealtime: useRealtimeAppConfig,
};

/* ─── Categories Service ───────────────────────────────────── */

export const categoriesService = {
  // Queries
  getAll: fetchCategories,
  query: categoriesQuery,
  
  // Mutations
  create: (data: Omit<Category, 'categoryId'>) => upsertCategory(data),
  update: (id: string, data: Partial<Category>) => upsertCategory({ categoryId: id, ...data }),
  delete: deleteCategory,
  
  // Realtime
  useRealtime: useRealtimeCategories,
};

/* ─── Products Service ─────────────────────────────────────── */

export const productsService = {
  // Queries
  getAll: fetchProducts,
  query: productsQuery,
  
  // Mutations
  create: (data: Omit<Product, 'productId'>) => upsertProduct(data),
  update: (id: string, data: Partial<Product>) => upsertProduct({ productId: id, ...data }),
  delete: deleteProduct,
  
  // Realtime
  useRealtime: useRealtimeProducts,
};

/* ─── Orders Service ───────────────────────────────────────── */

export const ordersService = {
  // Queries
  getAll: fetchOrders,
  get: fetchOrder,
  query: ordersQuery,
  getQuery: orderQuery,
  
  // Mutations
  create: createOrder,
  transition: transitionOrder,
  markInvoice: markOrderInvoice,
  markPrinted: markOrderPrinted,
  markShared: markOrderShared,
  
  // Realtime
  useRealtime: useRealtimeOrders,
  useRealtimeOne: useRealtimeOrder,
};

/* ─── Users Service ──────────────────────────────────────────── */

export const usersService = {
  // Queries
  getAll: fetchUsers,
  query: usersQuery,
  
  // Mutations
  create: (data: Omit<UserProfile, 'userId'>) => upsertUser(data),
  update: (id: string, data: Partial<UserProfile>) => upsertUser({ userId: id, ...data }),
  delete: deleteUser,
  
  // Realtime
  useRealtime: useRealtimeUsers,
};

/* ─── Customers Service ───────────────────────────────────── */

export const customersService = {
  // Queries
  getAll: fetchCustomers,
  query: customersQuery,
  
  // Mutations
  create: (data: Omit<Customer, 'customerId'>) => upsertCustomer(data),
  update: (id: string, data: Partial<Customer>) => upsertCustomer({ customerId: id, ...data }),
  delete: deleteCustomer,
  
  // Realtime
  useRealtime: useRealtimeCustomers,
};

/* ─── Departments Service ─────────────────────────────────── */

export const departmentsService = {
  // Queries
  getAll: fetchDepartments,
  query: departmentsQuery,
  
  // Mutations
  create: (data: Omit<Department, 'departmentId'>) => upsertDepartment(data),
  update: (id: string, data: Partial<Department>) => upsertDepartment({ departmentId: id, ...data }),
  delete: deleteDepartment,
  
  // Realtime
  useRealtime: useRealtimeDepartments,
};

/* ─── Roles Service ─────────────────────────────────────────── */

export const rolesService = {
  // Queries
  getAll: fetchRoles,
  query: rolesQuery,
  
  // Mutations
  create: (data: Omit<Role, 'roleId'>) => upsertRole(data),
  update: (id: string, data: Partial<Role>) => upsertRole({ roleId: id, ...data }),
  delete: deleteRole,
  
  // Realtime
  useRealtime: useRealtimeRoles,
};

/* ─── Order Events Service ────────────────────────────────── */

export const orderEventsService = {
  // Queries
  getAll: fetchOrderEvents,
  query: orderEventsQuery,
  
  // Mutations
  create: (data: Omit<OrderEvent, 'eventId' | 'changedAt'>) => createOrderEvent(data),
  delete: deleteOrderEvent,
  
  // Realtime
  useRealtime: useRealtimeOrderEvents,
};

/* ─── Notifications Service ────────────────────────────────── */

export const notificationsService = {
  // Queries
  getAll: fetchNotifications,
  query: notificationsQuery,
  
  // Mutations
  create: (data: Omit<Notification, 'notificationId' | 'createdAt'>) => createNotification(data),
  markAsRead: markNotificationAsRead,
  delete: deleteNotification,
  
  // Realtime
  useRealtime: useRealtimeNotifications,
};

/* ─── Archives Service ─────────────────────────────────────── */

export const archivesService = {
  // Queries
  getAll: fetchArchives,
  query: archivesQuery,
  
  // Mutations
  create: (data: Omit<Archive, 'archiveId' | 'archivedAt'>) => createArchive(data),
  delete: deleteArchive,
  
  // Realtime
  useRealtime: useRealtimeArchives,
};

/* ─── App Sessions Service ─────────────────────────────────── */

export const appSessionsService = {
  // Queries
  getAll: fetchAppSessions,
  query: appSessionsQuery,
  
  // Mutations
  createOrUpdate: createOrUpdateSession,
  delete: deleteSession,
};

/* ─── Audit Logs Service ──────────────────────────────────── */

export const auditLogsService = {
  // Queries
  getAll: fetchAuditLogs,
  query: auditLogsQuery,
  
  // Mutations
  create: (data: Omit<AuditLog, 'logId' | 'performedAt'>) => createAuditLog(data),
  delete: deleteAuditLog,
  
  // Realtime
  useRealtime: useRealtimeAuditLogs,
};

/* ─── Unified Service Object ───────────────────────────────── */

export const firestoreService = {
  appConfig: appConfigService,
  categories: categoriesService,
  products: productsService,
  orders: ordersService,
  users: usersService,
  customers: customersService,
  departments: departmentsService,
  roles: rolesService,
  orderEvents: orderEventsService,
  notifications: notificationsService,
  archives: archivesService,
  appSessions: appSessionsService,
  auditLogs: auditLogsService,
};

export default firestoreService;
