import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  type QueryConstraint,
} from "firebase/firestore";

import { getFirebaseDb } from "./firebase";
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
} from "./types";

/* ─── Collections ────────────────────────────────────────── */

export const cols = {
  appConfigSection: (section: "branding" | "general" | "orderFlow") =>
    doc(getFirebaseDb(), "appConfig", section),
  users: () => collection(getFirebaseDb(), "users"),
  user: (uid: string) => doc(getFirebaseDb(), "users", uid),
  categories: () => collection(getFirebaseDb(), "categories"),
  category: (id: string) => doc(getFirebaseDb(), "categories", id),
  products: () => collection(getFirebaseDb(), "products"),
  product: (id: string) => doc(getFirebaseDb(), "products", id),
  orders: () => collection(getFirebaseDb(), "orders"),
  order: (id: string) => doc(getFirebaseDb(), "orders", id),
  orderEvents: () => collection(getFirebaseDb(), "orderEvents"),
  orderEvent: (id: string) => doc(getFirebaseDb(), "orderEvents", id),
  archives: () => collection(getFirebaseDb(), "archives"),
  archive: (id: string) => doc(getFirebaseDb(), "archives", id),
  notifications: () => collection(getFirebaseDb(), "notifications"),
  notification: (id: string) => doc(getFirebaseDb(), "notifications", id),
  auditLogs: () => collection(getFirebaseDb(), "auditLogs"),
  auditLog: (id: string) => doc(getFirebaseDb(), "auditLogs", id),
  customers: () => collection(getFirebaseDb(), "customers"),
  customer: (id: string) => doc(getFirebaseDb(), "customers", id),
  departments: () => collection(getFirebaseDb(), "departments"),
  department: (id: string) => doc(getFirebaseDb(), "departments", id),
  roles: () => collection(getFirebaseDb(), "roles"),
  role: (id: string) => doc(getFirebaseDb(), "roles", id),
  appSessions: () => collection(getFirebaseDb(), "appSessions"),
  appSession: (id: string) => doc(getFirebaseDb(), "appSessions", id),
};

/* ─── Helpers ────────────────────────────────────────────── */

export const ts = () => serverTimestamp();
export const nowTs = () => Timestamp.now();

/* ─── App Config ─────────────────────────────────────────── */

const DEFAULT_CONFIG: AppConfig = {
  branding: {
    appName: "Al Munjaf",
    appNameAr: "المنجف",
    logoUrl: "",
  },
  general: {
    language: "ar",
    currency: "SAR",
    timezone: "Asia/Riyadh",
    dateFormat: "dd-MM-yyyy",
    timeFormat: "hh:mm a",
    enableNotifications: true,
    enableWhatsAppSharing: true,
    enablePdfInvoices: true,
    enablePrinting: true,
  },
  orderFlow: {
    showOrderBeforeDeliveryHours: 12,
    defaultOrderStatus: "pending",
    autoMoveToPreparation: false,
    autoArchiveDeliveredOrders: true,
    archiveAfterHours: 24,
  },
};

export async function fetchAppConfig(): Promise<AppConfig> {
  const [b, g, o] = await Promise.all([
    getDoc(cols.appConfigSection("branding")),
    getDoc(cols.appConfigSection("general")),
    getDoc(cols.appConfigSection("orderFlow")),
  ]);
  return {
    branding: { ...DEFAULT_CONFIG.branding, ...(b.exists() ? (b.data() as object) : {}) },
    general: { ...DEFAULT_CONFIG.general, ...(g.exists() ? (g.data() as object) : {}) },
    orderFlow: { ...DEFAULT_CONFIG.orderFlow, ...(o.exists() ? (o.data() as object) : {}) },
  } as AppConfig;
}

export const appConfigQuery = () => ({
  queryKey: ["appConfig"] as const,
  queryFn: fetchAppConfig,
  staleTime: 5 * 60_000,
});

/* ─── Categories ─────────────────────────────────────────── */

export async function fetchCategories(): Promise<Category[]> {
  const snap = await getDocs(query(cols.categories(), orderBy("name")));
  return snap.docs.map((d) => ({ categoryId: d.id, ...(d.data() as Omit<Category, "categoryId">) }));
}
export const categoriesQuery = () => ({
  queryKey: ["categories"] as const,
  queryFn: fetchCategories,
  staleTime: 5 * 60_000,
});

/* ─── Products ───────────────────────────────────────────── */

export async function fetchProducts(): Promise<Product[]> {
  const snap = await getDocs(query(cols.products(), orderBy("name")));
  return snap.docs.map((d) => ({ productId: d.id, ...(d.data() as Omit<Product, "productId">) }));
}
export const productsQuery = () => ({
  queryKey: ["products"] as const,
  queryFn: fetchProducts,
  staleTime: 2 * 60_000,
});

/* ─── Orders ─────────────────────────────────────────────── */

export interface OrderFilters {
  status?: string[];
  department?: string;
  archived?: boolean;
  pageSize?: number;
}

export async function fetchOrders(filters: OrderFilters = {}): Promise<OrderDoc[]> {
  const cs: QueryConstraint[] = [];
  if (filters.archived !== undefined) cs.push(where("status.isArchived", "==", filters.archived));
  if (filters.department) cs.push(where("status.currentDepartment", "==", filters.department));
  if (filters.status?.length) cs.push(where("status.currentStatus", "in", filters.status.slice(0, 10)));
  cs.push(orderBy("timing.createdAt", "desc"));
  cs.push(limit(filters.pageSize ?? 50));
  const snap = await getDocs(query(cols.orders(), ...cs));
  return snap.docs.map((d) => ({ orderId: d.id, ...(d.data() as Omit<OrderDoc, "orderId">), docId: d.id }));
}

export const ordersQuery = (filters: OrderFilters = {}) => ({
  queryKey: ["orders", filters] as const,
  queryFn: () => fetchOrders(filters),
  staleTime: 30_000,
});

export async function fetchOrder(id: string): Promise<OrderDoc | null> {
  const snap = await getDoc(cols.order(id));
  if (!snap.exists()) return null;
  return { orderId: snap.id, ...(snap.data() as Omit<OrderDoc, "orderId">), docId: snap.id };
}

export const orderQuery = (id: string) => ({
  queryKey: ["order", id] as const,
  queryFn: () => fetchOrder(id),
  staleTime: 15_000,
});

/* ─── Users / Staff ──────────────────────────────────────── */

export async function fetchUsers(): Promise<UserProfile[]> {
  const snap = await getDocs(cols.users());
  return snap.docs.map((d) => ({ userId: d.id, ...(d.data() as Omit<UserProfile, "userId">) }));
}
export const usersQuery = () => ({
  queryKey: ["users"] as const,
  queryFn: fetchUsers,
  staleTime: 60_000,
});

/* ─── Customers ──────────────────────────────────────────── */

export async function fetchCustomers(): Promise<Customer[]> {
  const snap = await getDocs(query(cols.customers(), orderBy("createdAt", "desc"), limit(500)));
  return snap.docs.map((d) => ({ customerId: d.id, ...(d.data() as Omit<Customer, "customerId">) }));
}
export const customersQuery = () => ({
  queryKey: ["customers"] as const,
  queryFn: fetchCustomers,
  staleTime: 60_000,
});

/* ─── Departments ─────────────────────────────────────────── */

export async function fetchDepartments(): Promise<Department[]> {
  const snap = await getDocs(cols.departments());
  return snap.docs.map((d) => ({ departmentId: d.id, ...(d.data() as Omit<Department, "departmentId">) }));
}

export const departmentsQuery = () => ({
  queryKey: ["departments"] as const,
  queryFn: fetchDepartments,
  staleTime: 60_000,
});

/* ─── Roles ───────────────────────────────────────────────── */

export async function fetchRoles(): Promise<Role[]> {
  const snap = await getDocs(cols.roles());
  return snap.docs.map((d) => ({ roleId: d.id, ...(d.data() as Omit<Role, "roleId">) }));
}

export const rolesQuery = () => ({
  queryKey: ["roles"] as const,
  queryFn: fetchRoles,
  staleTime: 60_000,
});

/* ─── Order Events ───────────────────────────────────────── */

export async function fetchOrderEvents(orderId?: string): Promise<OrderEvent[]> {
  const cs: QueryConstraint[] = [];
  if (orderId) cs.push(where("orderId", "==", orderId));
  cs.push(orderBy("changedAt", "desc"));
  cs.push(limit(100));
  const snap = await getDocs(query(cols.orderEvents(), ...cs));
  return snap.docs.map((d) => ({ eventId: d.id, ...(d.data() as Omit<OrderEvent, "eventId">) }));
}

export const orderEventsQuery = (orderId?: string) => ({
  queryKey: ["orderEvents", orderId] as const,
  queryFn: () => fetchOrderEvents(orderId),
  staleTime: 30_000,
});

/* ─── Notifications ───────────────────────────────────────── */

export async function fetchNotifications(userId?: string, departmentId?: string): Promise<Notification[]> {
  const cs: QueryConstraint[] = [];
  if (userId) cs.push(where("targetUserId", "==", userId));
  if (departmentId) cs.push(where("targetDepartmentId", "==", departmentId));
  cs.push(orderBy("createdAt", "desc"));
  cs.push(limit(50));
  const snap = await getDocs(query(cols.notifications(), ...cs));
  return snap.docs.map((d) => ({ notificationId: d.id, ...(d.data() as Omit<Notification, "notificationId">) }));
}

export const notificationsQuery = (userId?: string, departmentId?: string) => ({
  queryKey: ["notifications", userId, departmentId] as const,
  queryFn: () => fetchNotifications(userId, departmentId),
  staleTime: 30_000,
});

/* ─── Archives ────────────────────────────────────────────── */

export async function fetchArchives(): Promise<Archive[]> {
  const snap = await getDocs(query(cols.archives(), orderBy("archivedAt", "desc"), limit(100)));
  return snap.docs.map((d) => ({ archiveId: d.id, ...(d.data() as Omit<Archive, "archiveId">) }));
}

export const archivesQuery = () => ({
  queryKey: ["archives"] as const,
  queryFn: fetchArchives,
  staleTime: 60_000,
});

/* ─── App Sessions ────────────────────────────────────────── */

export async function fetchAppSessions(): Promise<any[]> {
  const snap = await getDocs(query(cols.appSessions(), orderBy("lastSeenAt", "desc"), limit(50)));
  return snap.docs.map((d) => ({ sessionId: d.id, ...(d.data() as any) }));
}

export const appSessionsQuery = () => ({
  queryKey: ["appSessions"] as const,
  queryFn: fetchAppSessions,
  staleTime: 30_000,
});

/* ─── Audit Logs ─────────────────────────────────────────── */

export async function fetchAuditLogs(entityType?: string, entityId?: string): Promise<AuditLog[]> {
  const cs: QueryConstraint[] = [];
  if (entityType) cs.push(where("entityType", "==", entityType));
  if (entityId) cs.push(where("entityId", "==", entityId));
  cs.push(orderBy("performedAt", "desc"));
  cs.push(limit(100));
  const snap = await getDocs(query(cols.auditLogs(), ...cs));
  return snap.docs.map((d) => ({ logId: d.id, ...(d.data() as Omit<AuditLog, "logId">) }));
}

export const auditLogsQuery = (entityType?: string, entityId?: string) => ({
  queryKey: ["auditLogs", entityType, entityId] as const,
  queryFn: () => fetchAuditLogs(entityType, entityId),
  staleTime: 30_000,
});
