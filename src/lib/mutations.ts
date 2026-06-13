import {
  addDoc,
  deleteDoc,
  doc,
  runTransaction,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

import { getFirebaseDb } from "./firebase";
import { cols, ts } from "./queries";
import type {
  AppConfig,
  Archive,
  AuditLog,
  Category,
  Customer,
  Department,
  DepartmentId,
  Notification,
  OrderDoc,
  OrderEvent,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  Role,
  RoleId,
  UserProfile,
} from "./types";

/* ─── Customers ──────────────────────────────────────────── */

export async function upsertCustomer(c: Partial<Customer> & { customerId?: string }) {
  const db = getFirebaseDb();
  if (c.customerId) {
    const { customerId, ...rest } = c;
    await updateDoc(doc(db, "customers", customerId), { ...rest, updatedAt: ts() });
    return customerId;
  }
  const ref = await addDoc(cols.customers(), {
    name: c.name ?? "",
    phone: c.phone ?? "",
    email: c.email ?? "",
    address: c.address ?? "",
    notes: c.notes ?? "",
    isActive: c.isActive ?? true,
    totalOrders: 0,
    totalSpent: 0,
    createdAt: ts(),
    updatedAt: ts(),
  });
  return ref.id;
}

export async function deleteCustomer(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "customers", id));
}

/* ─── Categories ─────────────────────────────────────────── */

export async function upsertCategory(c: Partial<Category> & { categoryId?: string }) {
  const db = getFirebaseDb();
  if (c.categoryId) {
    await updateDoc(doc(db, "categories", c.categoryId), { ...c, updatedAt: ts() });
    return c.categoryId;
  }
  const ref = await addDoc(cols.categories(), {
    ...c,
    isActive: c.isActive ?? true,
    createdAt: ts(),
    updatedAt: ts(),
  });
  return ref.id;
}

export async function deleteCategory(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "categories", id));
}

/* ─── Products ───────────────────────────────────────────── */

export async function upsertProduct(p: Partial<Product> & { productId?: string }) {
  const db = getFirebaseDb();
  if (p.productId) {
    await updateDoc(doc(db, "products", p.productId), { ...p, updatedAt: ts() });
    return p.productId;
  }
  const ref = await addDoc(cols.products(), {
    ...p,
    isActive: p.isActive ?? true,
    isAvailable: p.isAvailable ?? true,
    createdAt: ts(),
    updatedAt: ts(),
  });
  return ref.id;
}

export async function deleteProduct(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "products", id));
}

/* ─── App Config ─────────────────────────────────────────── */

export async function updateAppConfig(patch: Partial<AppConfig>) {
  const writes: Promise<unknown>[] = [];
  if (patch.branding)
    writes.push(setDoc(cols.appConfigSection("branding"), { ...patch.branding, updatedAt: ts() }, { merge: true }));
  if (patch.general)
    writes.push(setDoc(cols.appConfigSection("general"), { ...patch.general, updatedAt: ts() }, { merge: true }));
  if (patch.orderFlow)
    writes.push(setDoc(cols.appConfigSection("orderFlow"), { ...patch.orderFlow, updatedAt: ts() }, { merge: true }));
  await Promise.all(writes);
}

/* ─── Orders ─────────────────────────────────────────────── */

interface CreateOrderInput {
  customer: { name: string; phone: string; notes?: string };
  items: Array<Omit<OrderItem, "itemId" | "totalPrice">>;
  orderTime: Date;
  deliveryTime: Date;
  paidAmount: number;
  discount?: number;
  tax?: number;
  paymentMethod: PaymentMethod;
  paymentNotes?: string;
  showOrderBeforeDeliveryHours: number;
  createdBy: string;
  createdByRole: RoleId;
  createdByDepartment: DepartmentId | null;
  isUrgent?: boolean;
}

export async function createOrder(input: CreateOrderInput): Promise<string> {
  const db = getFirebaseDb();
  const counterRef = doc(db, "_counters", "orders");

  const orderRef = doc(cols.orders());

  return await runTransaction(db, async (tx) => {
    const counterSnap = await tx.get(counterRef);
    const lastSerial = (counterSnap.data()?.lastSerial as number | undefined) ?? 0;
    const serialNumber = lastSerial + 1;
    const orderNumber = `ORD-${String(serialNumber).padStart(6, "0")}`;
    const invoiceNumber = `INV-${String(serialNumber).padStart(6, "0")}`;

    const items: OrderItem[] = input.items.map((it, i) => ({
      ...it,
      itemId: `item_${Date.now()}_${i}`,
      totalPrice: Number((it.unitPrice * it.quantity).toFixed(2)),
    }));

    const subTotal = items.reduce((s, it) => s + it.totalPrice, 0);
    const discount = input.discount ?? 0;
    const tax = input.tax ?? 0;
    const totalAmount = Number((subTotal - discount + tax).toFixed(2));
    const paidAmount = Number(input.paidAmount.toFixed(2));
    const remainingAmount = Number(Math.max(0, totalAmount - paidAmount).toFixed(2));
    const paymentStatus =
      paidAmount >= totalAmount ? "paid" : paidAmount > 0 ? "partial" : "unpaid";

    const showInKitchenAt = new Date(
      input.deliveryTime.getTime() - input.showOrderBeforeDeliveryHours * 3600 * 1000,
    );

    const orderData: Omit<OrderDoc, "orderId"> = {
      serialNumber,
      customer: {
        name: input.customer.name.trim(),
        phone: input.customer.phone.trim(),
        notes: input.customer.notes?.trim() ?? "",
      },
      timing: {
        orderTime: Timestamp.fromDate(input.orderTime),
        deliveryTime: Timestamp.fromDate(input.deliveryTime),
        showInKitchenAt: Timestamp.fromDate(showInKitchenAt),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      },
      status: {
        currentStatus: "pending",
        currentDepartment: "kitchen",
        previousDepartment: "",
        isArchived: false,
        archivedAt: null,
      },
      payment: {
        subTotal,
        discount,
        tax,
        totalAmount,
        paidAmount,
        remainingAmount,
        paymentStatus,
        paymentMethod: input.paymentMethod,
        paymentNotes: input.paymentNotes ?? "",
      },
      delivery: {
        deliveryType: "in_store",
        deliveryStatus: "waiting",
        driverName: "",
        driverPhone: "",
      },
      source: {
        createdBy: input.createdBy,
        createdByRole: input.createdByRole,
        createdByDepartment: input.createdByDepartment,
      },
      flags: {
        isUrgent: !!input.isUrgent,
        isPrinted: false,
        isWhatsAppShared: false,
        hasInvoice: false,
      },
      items,
      invoice: {
        invoiceNumber,
        invoicePdfUrl: "",
        printedAt: null,
        sharedToWhatsAppAt: null,
      },
      visibility: {
        kitchenVisible: showInKitchenAt.getTime() <= Date.now(),
        preparationVisible: false,
        archivedVisible: false,
      },
    };

    // Spread orderId as the literal id for convenience inside the doc body.
    tx.set(orderRef, { ...orderData, orderId: orderNumber });
    tx.set(counterRef, { lastSerial: serialNumber, updatedAt: ts() }, { merge: true });

    const eventRef = doc(cols.orderEvents());
    tx.set(eventRef, {
      orderId: orderRef.id,
      orderNumber,
      fromStatus: "",
      toStatus: "pending",
      departmentId: "kitchen",
      changedBy: input.createdBy,
      changedAt: Timestamp.now(),
      note: "Order created",
    });

    const auditRef = doc(cols.auditLogs());
    tx.set(auditRef, {
      action: "create_order",
      entityType: "order",
      entityId: orderRef.id,
      performedBy: input.createdBy,
      performedAt: Timestamp.now(),
      details: `Created order ${orderNumber} (${totalAmount})`,
    });

    return orderRef.id;
  });
}

/* ─── Order transitions ──────────────────────────────────── */

const NEXT_TRANSITIONS: Record<OrderStatus, { next: OrderStatus; department: DepartmentId | "" }[]> = {
  pending: [{ next: "in_kitchen", department: "kitchen" }],
  in_kitchen: [{ next: "sent_to_preparation", department: "preparation" }],
  sent_to_preparation: [{ next: "in_preparation", department: "preparation" }],
  in_preparation: [{ next: "ready", department: "preparation" }],
  ready: [{ next: "delivered", department: "preparation" }],
  delivered: [],
  cancelled: [],
};

export async function transitionOrder(opts: {
  orderId: string;
  toStatus: OrderStatus;
  performedBy: string;
  performedByName: string;
  note?: string;
  autoArchive?: boolean;
}) {
  const db = getFirebaseDb();
  const orderRef = doc(db, "orders", opts.orderId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) throw new Error("Order not found");
    const order = snap.data() as OrderDoc;

    const from = order.status.currentStatus;
    const allowed = NEXT_TRANSITIONS[from] ?? [];
    const target = allowed.find((t) => t.next === opts.toStatus);
    if (!target && !["cancelled", "delivered"].includes(opts.toStatus)) {
      throw new Error(`Invalid transition ${from} → ${opts.toStatus}`);
    }

    const newDept = target?.department ?? order.status.currentDepartment;
    const isArchived = opts.toStatus === "delivered" && !!opts.autoArchive;

    tx.update(orderRef, {
      "status.currentStatus": opts.toStatus,
      "status.previousDepartment": order.status.currentDepartment,
      "status.currentDepartment": newDept,
      "status.isArchived": isArchived,
      "status.archivedAt": isArchived ? Timestamp.now() : null,
      "visibility.kitchenVisible": newDept === "kitchen" && !isArchived,
      "visibility.preparationVisible": newDept === "preparation" && !isArchived,
      "visibility.archivedVisible": isArchived,
      "timing.updatedAt": Timestamp.now(),
    });

    tx.set(doc(cols.orderEvents()), {
      orderId: opts.orderId,
      orderNumber: order.orderId,
      fromStatus: from,
      toStatus: opts.toStatus,
      departmentId: newDept,
      changedBy: opts.performedBy,
      changedByName: opts.performedByName,
      changedAt: Timestamp.now(),
      note: opts.note ?? "",
    });

    if (isArchived) {
      tx.set(doc(cols.archives()), {
        orderId: opts.orderId,
        orderSerialNumber: order.serialNumber,
        customerName: order.customer.name,
        customerPhone: order.customer.phone,
        finalStatus: opts.toStatus,
        departmentId: newDept,
        archivedAt: Timestamp.now(),
        totalAmount: order.payment.totalAmount,
      });
    }

    tx.set(doc(cols.auditLogs()), {
      action: "change_order_status",
      entityType: "order",
      entityId: opts.orderId,
      performedBy: opts.performedBy,
      performedByName: opts.performedByName,
      performedAt: Timestamp.now(),
      details: `${from} → ${opts.toStatus}`,
    });
  });
}

export async function markOrderInvoice(orderId: string, invoicePdfUrl: string) {
  await updateDoc(doc(getFirebaseDb(), "orders", orderId), {
    "invoice.invoicePdfUrl": invoicePdfUrl,
    "flags.hasInvoice": true,
    "timing.updatedAt": Timestamp.now(),
  });
}

export async function markOrderPrinted(orderId: string) {
  await updateDoc(doc(getFirebaseDb(), "orders", orderId), {
    "invoice.printedAt": Timestamp.now(),
    "flags.isPrinted": true,
  });
}

export async function markOrderShared(orderId: string) {
  await updateDoc(doc(getFirebaseDb(), "orders", orderId), {
    "invoice.sharedToWhatsAppAt": Timestamp.now(),
    "flags.isWhatsAppShared": true,
  });
}

/* ─── Departments ─────────────────────────────────────────── */

export async function upsertDepartment(d: Partial<Department> & { departmentId?: string }) {
  const db = getFirebaseDb();
  if (d.departmentId) {
    await updateDoc(doc(db, "departments", d.departmentId), { ...d, updatedAt: ts() });
    return d.departmentId;
  }
  const ref = await addDoc(cols.departments(), {
    ...d,
    isActive: d.isActive ?? true,
    createdAt: ts(),
    updatedAt: ts(),
  });
  return ref.id;
}

export async function deleteDepartment(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "departments", id));
}

/* ─── Roles ───────────────────────────────────────────────── */

export async function upsertRole(r: Partial<Role> & { roleId?: string }) {
  const db = getFirebaseDb();
  if (r.roleId) {
    await updateDoc(doc(db, "roles", r.roleId), { ...r, updatedAt: ts() });
    return r.roleId;
  }
  const ref = await addDoc(cols.roles(), {
    ...r,
    permissions: r.permissions ?? [],
    createdAt: ts(),
    updatedAt: ts(),
  });
  return ref.id;
}

export async function deleteRole(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "roles", id));
}

/* ─── Users / Staff ────────────────────────────────────────── */

export async function upsertUser(u: Partial<UserProfile> & { userId?: string }) {
  const db = getFirebaseDb();
  if (u.userId) {
    await updateDoc(doc(db, "users", u.userId), { ...u, updatedAt: ts() });
    return u.userId;
  }
  const ref = await addDoc(cols.users(), {
    ...u,
    isActive: u.isActive ?? true,
    createdAt: ts(),
    updatedAt: ts(),
  });
  return ref.id;
}

export async function deleteUser(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "users", id));
}

/* ─── Order Events ────────────────────────────────────────── */

export async function createOrderEvent(event: Omit<OrderEvent, "eventId" | "changedAt">) {
  const ref = await addDoc(cols.orderEvents(), {
    ...event,
    changedAt: Timestamp.now(),
  });
  return ref.id;
}

export async function deleteOrderEvent(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "orderEvents", id));
}

/* ─── Notifications ────────────────────────────────────────── */

export async function createNotification(notification: Omit<Notification, "notificationId" | "createdAt">) {
  const ref = await addDoc(cols.notifications(), {
    ...notification,
    createdAt: Timestamp.now(),
  });
  return ref.id;
}

export async function markNotificationAsRead(id: string) {
  await updateDoc(doc(getFirebaseDb(), "notifications", id), { isRead: true });
}

export async function deleteNotification(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "notifications", id));
}

/* ─── Archives ─────────────────────────────────────────────── */

export async function createArchive(archive: Omit<Archive, "archiveId" | "archivedAt">) {
  const ref = await addDoc(cols.archives(), {
    ...archive,
    archivedAt: Timestamp.now(),
  });
  return ref.id;
}

export async function deleteArchive(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "archives", id));
}

/* ─── App Sessions ─────────────────────────────────────────── */

export async function createOrUpdateSession(session: any) {
  const db = getFirebaseDb();
  if (session.sessionId) {
    await updateDoc(doc(db, "appSessions", session.sessionId), {
      ...session,
      lastSeenAt: Timestamp.now(),
    });
    return session.sessionId;
  }
  const ref = await addDoc(cols.appSessions(), {
    ...session,
    startedAt: Timestamp.now(),
    lastSeenAt: Timestamp.now(),
  });
  return ref.id;
}

export async function deleteSession(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "appSessions", id));
}

/* ─── Audit Logs ───────────────────────────────────────────── */

export async function createAuditLog(log: Omit<AuditLog, "logId" | "performedAt">) {
  const ref = await addDoc(cols.auditLogs(), {
    ...log,
    performedAt: Timestamp.now(),
  });
  return ref.id;
}

export async function deleteAuditLog(id: string) {
  await deleteDoc(doc(getFirebaseDb(), "auditLogs", id));
}
