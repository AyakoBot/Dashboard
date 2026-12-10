export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface Notification {
 id: string;
 type: NotificationType;
 title: string;
 message?: string;
 duration?: number;
 /** Times the same toast was raised again; restarts its progress bar. */
 repeats?: number;
 action?: {
  label: string;
  onClick: () => void;
 };
}

type Timer = { handle?: ReturnType<typeof setTimeout>; left: number; since: number };

class NotificationStore {
 notifications = $state<Notification[]>([]);
 // Per toast: its running timer and the time it has left, so hovering a toast can pause it.
 #timers = new Map<string, Timer>();

 #start = (id: string, ms: number) => {
  this.#timers.set(id, {
   left: ms,
   since: Date.now(),
   handle: setTimeout(() => this.removeNotification(id), ms)
  });
 };

 addNotification = (notification: Omit<Notification, 'id'>) => {
  // The same toast again refreshes the one shown instead of stacking a copy.
  const same = this.notifications.find(
   (n) =>
    n.type === notification.type &&
    n.title === notification.title &&
    n.message === notification.message
  );
  if (same) {
   same.repeats = (same.repeats ?? 0) + 1;
   const timer = this.#timers.get(same.id);
   if (timer && !timer.handle) timer.left = same.duration ?? 0;
   else if (same.duration) {
    if (timer?.handle) clearTimeout(timer.handle);
    this.#start(same.id, same.duration);
   }
   return same.id;
  }

  const id = Math.random().toString(36).substring(2, 9);
  const newNotification: Notification = {
   id,
   duration: 5000,
   ...notification
  };

  this.notifications = [...this.notifications, newNotification];
  if (newNotification.duration) this.#start(id, newNotification.duration);

  return id;
 };

 /** Hovered or focused: the toast waits. */
 pauseNotification = (id: string) => {
  const timer = this.#timers.get(id);
  if (!timer?.handle) return;
  clearTimeout(timer.handle);
  timer.handle = undefined;
  timer.left -= Date.now() - timer.since;
 };

 resumeNotification = (id: string) => {
  const timer = this.#timers.get(id);
  if (!timer || timer.handle) return;
  timer.since = Date.now();
  timer.handle = setTimeout(() => this.removeNotification(id), Math.max(timer.left, 0));
 };

 removeNotification = (id: string) => {
  const timer = this.#timers.get(id);
  if (timer?.handle) clearTimeout(timer.handle);
  this.#timers.delete(id);
  this.notifications = this.notifications.filter((n) => n.id !== id);
 };

 getNotifications = () => {
  return this.notifications;
 };
}

export const notificationStore = new NotificationStore();
export const { addNotification, removeNotification, pauseNotification, resumeNotification } =
 notificationStore;
