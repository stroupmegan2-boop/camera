import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, X, Shield, Info, AlertTriangle } from 'lucide-react';
import { cn } from '../utils';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'critical';
  timestamp: Date;
}

interface NotificationCenterProps {
  notifications: Notification[];
  onDismiss: (id: string) => void;
}

export function NotificationCenter({ notifications, onDismiss }: NotificationCenterProps) {
  return (
    <div className="fixed top-6 right-6 z-[100] flex flex-col gap-3 w-80 pointer-events-none">
      <AnimatePresence initial={false}>
        {notifications.map((notification) => (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className={cn(
              "pointer-events-auto p-4 rounded-2xl border shadow-2xl backdrop-blur-xl flex gap-4",
              notification.type === 'critical' ? "bg-red-500/10 border-red-500/20" : 
              notification.type === 'warning' ? "bg-amber-500/10 border-amber-500/20" : 
              "bg-zinc-900/90 border-white/10"
            )}
          >
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
              notification.type === 'critical' ? "bg-red-500 text-white" : 
              notification.type === 'warning' ? "bg-amber-500 text-white" : 
              "bg-emerald-500 text-white"
            )}>
              {notification.type === 'critical' ? <Shield className="w-5 h-5" /> : 
               notification.type === 'warning' ? <AlertTriangle className="w-5 h-5" /> : 
               <Bell className="w-5 h-5" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm font-bold text-zinc-100 truncate">{notification.title}</h4>
                <button 
                  onClick={() => onDismiss(notification.id)}
                  className="text-zinc-500 hover:text-zinc-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{notification.message}</p>
              <p className="text-[10px] text-zinc-500 mt-2 font-medium uppercase tracking-wider">
                {notification.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
