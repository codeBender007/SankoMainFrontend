import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { loadFromStorage, saveToStorage } from '../utils/storage';

const NotificationContext = createContext(null);

const NOTIFICATIONS_STORAGE_KEY = 'sanko_global_notifications_v1';
const MAX_HISTORY_ITEMS = 120;
const TOAST_DURATION_MS = 4000;

// eslint-disable-next-line react-refresh/only-export-components
export const normalizeNotificationRole = (roleValue) => {
  const raw = String(roleValue || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw === 'admin' || raw === 'administrator') return 'Admin';
  if (raw === 'engineer') return 'Engineer';
  if (raw === 'technician') return 'Technician';
  if (raw === 'production engineer' || raw === 'production_engineer') {
    return 'Production Engineer';
  }
  if (raw === 'all') return 'All';
  return String(roleValue).trim();
};

const normalizeRoleList = (roles, fallbackRole) => {
  const list = Array.isArray(roles)
    ? roles
    : roles
      ? [roles]
      : fallbackRole
        ? [fallbackRole]
        : ['All'];

  const normalized = Array.from(
    new Set(list.map((r) => normalizeNotificationRole(r)).filter(Boolean))
  );
  return normalized.length > 0 ? normalized : ['All'];
};

const normalizeType = (type) => {
  const t = String(type || 'info').toLowerCase();
  if (t === 'success' || t === 'error' || t === 'warning' || t === 'info') {
    return t;
  }
  return 'info';
};

const loadInitialHistory = () => {
  const saved = loadFromStorage(NOTIFICATIONS_STORAGE_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.message === 'string'
  );
};

export const NotificationProvider = ({ children }) => {
  const { activeRole, user } = useAuth();
  const currentRole = normalizeNotificationRole(activeRole || user?.role || '');

  const [history, setHistory] = useState(loadInitialHistory);
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  useEffect(() => {
    saveToStorage(NOTIFICATIONS_STORAGE_KEY, history);
  }, [history]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((toastId) => {
    const timerId = timersRef.current.get(toastId);
    if (timerId) {
      clearTimeout(timerId);
      timersRef.current.delete(toastId);
    }
    setToasts((prev) => prev.filter((t) => t.id !== toastId));
  }, []);

  const pushToast = useCallback(
    (toastItem) => {
      setToasts((prev) => [toastItem, ...prev].slice(0, 4));
      const timerId = setTimeout(() => {
        timersRef.current.delete(toastItem.id);
        setToasts((prev) => prev.filter((t) => t.id !== toastItem.id));
      }, TOAST_DURATION_MS);
      timersRef.current.set(toastItem.id, timerId);
    },
    []
  );

  const notify = useCallback(
    ({
      title,
      message,
      type = 'info',
      role,
      roles,
      route = null,
      eventKey = null,
      showToast = true,
      persist = true,
    }) => {
      if (!message && !title) return null;

      const normalizedType = normalizeType(type);
      const targetRoles = normalizeRoleList(
        roles || role,
        currentRole || 'All'
      );
      const primaryRole = targetRoles[0] || 'All';
      const nowIso = new Date().toISOString();
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const resolvedTitle =
        title ||
        (normalizedType === 'success'
          ? 'Success'
          : normalizedType === 'error'
            ? 'Error'
            : normalizedType === 'warning'
              ? 'Warning'
              : 'Information');

      const record = {
        id,
        title: resolvedTitle,
        message: String(message || resolvedTitle),
        type: normalizedType,
        timestamp: nowIso,
        read: false,
        role: primaryRole,
        roles: targetRoles,
        route: route || null,
        eventKey: eventKey || null,
      };

      if (persist) {
        setHistory((prev) => {
          if (
            eventKey &&
            prev.some((existing) => existing.eventKey === eventKey)
          ) {
            return prev;
          }
          return [record, ...prev].slice(0, MAX_HISTORY_ITEMS);
        });
      }

      if (showToast) {
        pushToast({
          id,
          title: record.title,
          message: record.message,
          type: record.type,
          route: record.route,
        });
      }

      return record;
    },
    [currentRole, pushToast]
  );

  const isVisibleForRole = useCallback(
    (item) => {
      if (!item) return false;
      const itemRoles = Array.isArray(item.roles)
        ? item.roles.map(normalizeNotificationRole)
        : [normalizeNotificationRole(item.role || 'All')];

      if (itemRoles.includes('All')) return true;
      if (!currentRole) return false;
      return itemRoles.includes(currentRole);
    },
    [currentRole]
  );

  const notifications = useMemo(
    () => history.filter(isVisibleForRole),
    [history, isVisibleForRole]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markAsRead = useCallback((id) => {
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setHistory((prev) =>
      prev.map((item) =>
        isVisibleForRole(item) ? { ...item, read: true } : item
      )
    );
  }, [isVisibleForRole]);

  const clearHistory = useCallback(() => {
    setHistory((prev) => prev.filter((item) => !isVisibleForRole(item)));
  }, [isVisibleForRole]);

  const value = useMemo(
    () => ({
      toasts,
      notifications,
      unreadCount,
      currentRole,
      notify,
      dismissToast,
      markAsRead,
      markAllAsRead,
      clearHistory,
    }),
    [
      toasts,
      notifications,
      unreadCount,
      currentRole,
      notify,
      dismissToast,
      markAsRead,
      markAllAsRead,
      clearHistory,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      'useNotifications must be used within a NotificationProvider'
    );
  }
  return context;
};
