import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type QueryConstraint,
} from "firebase/firestore";

import { getFirebaseDb } from "./firebase";
import { cols } from "./queries";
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

/**
 * Subscribe a react-query cache entry to a Firestore listener.
 * Returns the same shape as useQuery so callers can drop-in replace.
 */
function useFirestoreCollection<T>(
  key: QueryKey,
  build: () => ReturnType<typeof query> | ReturnType<typeof collection>,
  map: (id: string, data: Record<string, unknown>) => T,
  options?: { staleTime?: number },
) {
  const qc = useQueryClient();
  const result = useQuery<T[]>({
    queryKey: key,
    queryFn: () => (qc.getQueryData<T[]>(key) ?? []),
    staleTime: options?.staleTime ?? Infinity,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const ref = build() as ReturnType<typeof query>;
    const unsub = onSnapshot(
      ref,
      (snap) => {
        const next = snap.docs.map((d) => map(d.id, d.data() as Record<string, unknown>));
        qc.setQueryData(key, next);
      },
      (err) => console.error("[firestore]", key, err),
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(key)]);

  return result;
}

function useFirestoreDoc<T>(
  key: QueryKey,
  ref: ReturnType<typeof doc>,
  map: (id: string, data: Record<string, unknown>) => T,
) {
  const qc = useQueryClient();
  const result = useQuery<T | null>({
    queryKey: key,
    queryFn: () => (qc.getQueryData<T | null>(key) ?? null),
    staleTime: Infinity,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const unsub = onSnapshot(
      ref,
      (snap) => {
        qc.setQueryData(key, snap.exists() ? map(snap.id, snap.data() as Record<string, unknown>) : null);
      },
      (err) => console.error("[firestore]", key, err),
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(key), ref.path]);

  return result;
}

/* ─── Orders ─────────────────────────────────────────────── */

export interface RealtimeOrderFilters {
  status?: string[];
  department?: string;
  archived?: boolean;
  pageSize?: number;
}

export function useRealtimeOrders(filters: RealtimeOrderFilters = {}) {
  return useFirestoreCollection<OrderDoc>(
    ["orders", filters],
    () => {
      const cs: QueryConstraint[] = [];
      if (filters.archived !== undefined)
        cs.push(where("status.isArchived", "==", filters.archived));
      if (filters.department)
        cs.push(where("status.currentDepartment", "==", filters.department));
      if (filters.status?.length)
        cs.push(where("status.currentStatus", "in", filters.status.slice(0, 10)));
      cs.push(orderBy("timing.createdAt", "desc"));
      cs.push(limit(filters.pageSize ?? 100));
      return query(cols.orders(), ...cs);
    },
    (id, data) => ({ orderId: id, ...(data as Omit<OrderDoc, "orderId">), docId: id }),
  );
}

export function useRealtimeOrder(id: string) {
  const qc = useQueryClient();
  const key: QueryKey = ["order", id];

  const result = useQuery<OrderDoc | null>({
    queryKey: key,
    queryFn: async () => {
      const { getDoc } = await import("firebase/firestore");
      const snap = await getDoc(doc(getFirebaseDb(), "orders", id));
      if (!snap.exists()) return null;
      return { orderId: snap.id, ...(snap.data() as Omit<OrderDoc, "orderId">), docId: snap.id } as OrderDoc;
    },
    staleTime: Infinity,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const ref = doc(getFirebaseDb(), "orders", id);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        qc.setQueryData(
          key,
          snap.exists()
            ? ({ orderId: snap.id, ...(snap.data() as Omit<OrderDoc, "orderId">), docId: snap.id } as OrderDoc)
            : null,
        );
      },
      (err) => console.error("[firestore]", key, err),
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return result;
}

/* ─── Catalog ────────────────────────────────────────────── */

export function useRealtimeCategories() {
  return useFirestoreCollection<Category>(
    ["categories"],
    () => query(cols.categories(), orderBy("name")),
    (id, data) => ({ categoryId: id, ...(data as Omit<Category, "categoryId">) }),
  );
}

export function useRealtimeProducts() {
  return useFirestoreCollection<Product>(
    ["products"],
    () => query(cols.products(), orderBy("name")),
    (id, data) => ({ productId: id, ...(data as Omit<Product, "productId">) }),
  );
}

export function useRealtimeCustomers() {
  return useFirestoreCollection<Customer>(
    ["customers"],
    () => query(cols.customers(), orderBy("createdAt", "desc"), limit(500)),
    (id, data) => ({ customerId: id, ...(data as Omit<Customer, "customerId">) }),
  );
}

export function useRealtimeUsers() {
  return useFirestoreCollection<UserProfile>(
    ["users"],
    () => cols.users(),
    (id, data) => ({ userId: id, ...(data as Omit<UserProfile, "userId">) }),
  );
}

/* ─── App config (subdocs: branding / general / orderFlow) ── */

export function useRealtimeAppConfig() {
  const qc = useQueryClient();
  const key: QueryKey = ["appConfig"];
  const result = useQuery<AppConfig | undefined>({
    queryKey: key,
    queryFn: () => qc.getQueryData<AppConfig>(key),
    staleTime: Infinity,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const db = getFirebaseDb();
    const unsubs = (["branding", "general", "orderFlow"] as const).map((section) =>
      onSnapshot(
        doc(db, "appConfig", section),
        (snap) => {
          const current = (qc.getQueryData<AppConfig>(key) ?? {}) as AppConfig;
          const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
          qc.setQueryData(key, { ...current, [section]: { ...(current?.[section] ?? {}), ...data } });
        },
        (err) => console.error("[firestore] appConfig", section, err),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [qc]);

  return result;
}

/* ─── Departments ─────────────────────────────────────────── */

export function useRealtimeDepartments() {
  return useFirestoreCollection<Department>(
    ["departments"],
    () => cols.departments(),
    (id, data) => ({ departmentId: id, ...(data as Omit<Department, "departmentId">) }),
  );
}

/* ─── Roles ───────────────────────────────────────────────── */

export function useRealtimeRoles() {
  return useFirestoreCollection<Role>(
    ["roles"],
    () => cols.roles(),
    (id, data) => ({ roleId: id, ...(data as Omit<Role, "roleId">) }),
  );
}

/* ─── Order Events ───────────────────────────────────────── */

export function useRealtimeOrderEvents(orderId?: string) {
  return useFirestoreCollection<OrderEvent>(
    ["orderEvents", orderId],
    () => {
      const cs: QueryConstraint[] = [];
      if (orderId) cs.push(where("orderId", "==", orderId));
      cs.push(orderBy("changedAt", "desc"));
      cs.push(limit(100));
      return query(cols.orderEvents(), ...cs);
    },
    (id, data) => ({ eventId: id, ...(data as Omit<OrderEvent, "eventId">) }),
  );
}

/* ─── Notifications ───────────────────────────────────────── */

export function useRealtimeNotifications(userId?: string, departmentId?: string) {
  return useFirestoreCollection<Notification>(
    ["notifications", userId, departmentId],
    () => {
      const cs: QueryConstraint[] = [];
      if (userId) cs.push(where("targetUserId", "==", userId));
      if (departmentId) cs.push(where("targetDepartmentId", "==", departmentId));
      cs.push(orderBy("createdAt", "desc"));
      cs.push(limit(50));
      return query(cols.notifications(), ...cs);
    },
    (id, data) => ({ notificationId: id, ...(data as Omit<Notification, "notificationId">) }),
  );
}

/* ─── Archives ───────────────────────────────────────────── */

export function useRealtimeArchives() {
  return useFirestoreCollection<Archive>(
    ["archives"],
    () => query(cols.archives(), orderBy("archivedAt", "desc"), limit(100)),
    (id, data) => ({ archiveId: id, ...(data as Omit<Archive, "archiveId">) }),
  );
}

/* ─── Audit Logs ─────────────────────────────────────────── */

export function useRealtimeAuditLogs(entityType?: string, entityId?: string) {
  return useFirestoreCollection<AuditLog>(
    ["auditLogs", entityType, entityId],
    () => {
      const cs: QueryConstraint[] = [];
      if (entityType) cs.push(where("entityType", "==", entityType));
      if (entityId) cs.push(where("entityId", "==", entityId));
      cs.push(orderBy("performedAt", "desc"));
      cs.push(limit(100));
      return query(cols.auditLogs(), ...cs);
    },
    (id, data) => ({ logId: id, ...(data as Omit<AuditLog, "logId">) }),
  );
}
