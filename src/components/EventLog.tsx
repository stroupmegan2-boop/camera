import React from 'react';
import { SecurityEvent } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Info, ShieldAlert, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../utils';

interface EventLogProps {
  events: SecurityEvent[];
}

export function EventLog({ events }: EventLogProps) {
  const getIcon = (type: SecurityEvent['type']) => {
    switch (type) {
      case 'motion': return <Activity className="w-4 h-4" />;
      case 'person': return <User className="w-4 h-4" />;
      case 'package': return <Package className="w-4 h-4" />;
      case 'vehicle': return <Car className="w-4 h-4" />;
      default: return <Info className="w-4 h-4" />;
    }
  };

  const getSeverityColor = (severity: SecurityEvent['severity']) => {
    switch (severity) {
      case 'high': return 'text-red-400 bg-red-400/10 border-red-400/20';
      case 'medium': return 'text-amber-400 bg-amber-400/10 border-amber-400/20';
      case 'low': return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b border-white/10 flex items-center justify-between">
        <h2 className="font-semibold text-lg">Recent Activity</h2>
        <span className="text-xs text-zinc-500 bg-white/5 px-2 py-1 rounded-full">
          {events.length} Events
        </span>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence initial={false}>
          {events.map((event) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-4 rounded-2xl bg-zinc-900/50 border border-white/5 hover:border-white/10 transition-all"
            >
              <div className="flex items-start gap-4">
                <div className={cn(
                  "mt-1 p-2 rounded-lg border",
                  getSeverityColor(event.severity)
                )}>
                  {event.severity === 'high' ? <ShieldAlert className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                      {event.cameraName}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      {format(new Date(event.timestamp), 'HH:mm')}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-100 mb-1">{event.description}</p>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] text-zinc-400 border border-white/5">
                      {event.type}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

// Helper icons for the log
import { Activity, User, Package, Car } from 'lucide-react';
