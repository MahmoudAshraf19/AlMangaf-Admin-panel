import type { Timestamp } from "firebase/firestore";

export type OrderStatus =
  | "pending"
  | "in_kitchen"
  | "sent_to_preparation"
  | "in_preparation"
  | "ready"
  | "delivered"
  | "cancelled";

export type DepartmentId = "kitchen" | "preparation";
export type RoleId = "admin" | "kitchenStaff" | "preparationStaff";
export type PaymentStatus = "paid" | "partial" | "unpaid";
export type PaymentMethod = "cash" | "card" | "transfer";

/* ─── Department ───────────────────────────────────────────── */

export interface Department {
  departmentId: string;
  name: string;
  displayName?: string;
  isActive: boolean;
  accessCode: string;
  allowedStatuses: OrderStatus[];
  nextStatus: OrderStatus;
  image?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/* ─── Role ─────────────────────────────────────────────────── */

export interface Role {
  roleId: string;
  name: string;
  permissions: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/* ─── Order Event ─────────────────────────────────────────── */

export interface OrderEvent {
  eventId: string;
  orderId: string;
  orderNumber?: string;
  fromStatus: OrderStatus;
  toStatus: OrderStatus;
  departmentId: DepartmentId;
  changedBy: string;
  changedByName?: string;
  changedAt: Timestamp;
  note?: string;
}

/* ─── Notification ─────────────────────────────────────────── */

export interface Notification {
  notificationId: string;
  title: string;
  body: string;
  type: "order_created" | "order_updated" | "system";
  orderId?: string;
  targetDepartmentId?: DepartmentId;
  targetUserId?: string;
  isRead: boolean;
  createdAt: Timestamp;
}

/* ─── Archive ──────────────────────────────────────────────── */

export interface Archive {
  archiveId: string;
  orderId: string;
  orderSerialNumber: number;
  customerName: string;
  customerPhone: string;
  finalStatus: OrderStatus;
  departmentId: DepartmentId;
  archivedAt: Timestamp;
  totalAmount: number;
}

/* ─── App Session ──────────────────────────────────────────── */

export interface AppSession {
  sessionId: string;
  userId: string;
  departmentId?: DepartmentId;
  roleId?: RoleId;
  deviceId?: string;
  startedAt: Timestamp;
  lastSeenAt: Timestamp;
  isActive: boolean;
}

/* ─── Audit Log ───────────────────────────────────────────── */

export interface AuditLog {
  logId: string;
  action: string;
  entityType: string;
  entityId: string;
  performedBy: string;
  performedByName?: string;
  performedAt: Timestamp;
  details?: string;
}

export interface UserProfile {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  roleId: RoleId;
  departmentId: DepartmentId | null;
  isActive: boolean;
  photoUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  customerId: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  totalOrders?: number;
  totalSpent?: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  categoryId: string;
  name: string;
  nameAr: string;
  icon?: string;
  color?: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  productId: string;
  name: string;
  nameAr: string;
  categoryId: string;
  departmentId: DepartmentId;
  type: string;
  description?: string;
  descriptionAr?: string;
  price: number;
  salePrice?: number;
  costPrice?: number;
  sku?: string;
  imageUrl?: string;
  isActive: boolean;
  isAvailable: boolean;
  preparationTimeMinutes?: number;
  taxRate?: number;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderItem {
  itemId: string;
  productId: string;
  productName: string;
  productNameAr: string;
  categoryId: string;
  type: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
  imageUrl?: string;
}

export interface OrderDoc {
  orderId: string;
  docId?: string;
  serialNumber: number;
  customer: { name: string; phone: string; notes?: string };
  timing: {
    orderTime: Timestamp;
    deliveryTime: Timestamp;
    showInKitchenAt: Timestamp;
    createdAt: Timestamp;
    updatedAt: Timestamp;
  };
  status: {
    currentStatus: OrderStatus;
    currentDepartment: DepartmentId | "";
    previousDepartment: DepartmentId | "";
    isArchived: boolean;
    archivedAt: Timestamp | null;
  };
  payment: {
    subTotal: number;
    discount: number;
    tax: number;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    paymentNotes?: string;
  };
  delivery: {
    deliveryType: "in_store" | "delivery" | "pickup";
    deliveryStatus: "waiting" | "out" | "delivered";
    driverName?: string;
    driverPhone?: string;
  };
  source: {
    createdBy: string;
    createdByRole: RoleId;
    createdByDepartment: DepartmentId | null;
  };
  flags: {
    isUrgent: boolean;
    isPrinted: boolean;
    isWhatsAppShared: boolean;
    hasInvoice: boolean;
  };
  items: OrderItem[];
  invoice: {
    invoiceNumber: string;
    invoicePdfUrl: string;
    printedAt: Timestamp | null;
    sharedToWhatsAppAt: Timestamp | null;
  };
  visibility: {
    kitchenVisible: boolean;
    preparationVisible: boolean;
    archivedVisible: boolean;
  };
}

export interface AppConfig {
  branding: {
    appName: string;
    appNameAr: string;
    logoUrl: string;
    primaryColor?: string;
    secondaryColor?: string;
    backgroundColor?: string;
    textColor?: string;
    accentColor?: string;
  };
  general: {
    language: "en" | "ar";
    currency: string;
    timezone: string;
    dateFormat: string;
    timeFormat: string;
    enableNotifications: boolean;
    enableWhatsAppSharing: boolean;
    enablePdfInvoices: boolean;
    enablePrinting: boolean;
  };
  orderFlow: {
    showOrderBeforeDeliveryHours: number;
    defaultOrderStatus: OrderStatus;
    autoMoveToPreparation: boolean;
    autoArchiveDeliveredOrders: boolean;
    archiveAfterHours: number;
  };
}
