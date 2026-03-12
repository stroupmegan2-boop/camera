import React from 'react';
import { Recording } from '../types';
import { Play, Calendar, Clock, Trash2, Download, MoreVertical } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'motion/react';

interface RecordingListProps {
  recordings: Recording[];
  onPlay: (recording: Recording) => void;
  onDelete: (id: string) => void;
}

export function RecordingList({ recordings, onPlay, onDelete }: RecordingListProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold">Cloud Recordings</h2>
        <div className="flex gap-2">
          <button className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium hover:bg-white/10 transition-colors">
            Last 24 Hours
          </button>
          <button className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium hover:bg-white/10 transition-colors">
            All Devices
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {recordings.map((recording) => (
          <motion.div
            key={recording.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="group bg-zinc-900 rounded-2xl border border-white/5 overflow-hidden hover:border-emerald-500/30 transition-all"
          >
            <div className="relative aspect-video bg-zinc-800 overflow-hidden">
              <img 
                src={recording.thumbnailUrl} 
                alt={recording.cameraName}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button 
                  onClick={() => onPlay(recording)}
                  className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 hover:scale-110 transition-transform"
                >
                  <Play className="w-6 h-6 text-white fill-current" />
                </button>
              </div>
              <div className="absolute bottom-2 right-2 px-2 py-1 rounded bg-black/60 backdrop-blur-md text-[10px] font-bold text-white">
                {recording.duration}
              </div>
              <div className="absolute top-2 left-2 px-2 py-1 rounded bg-emerald-500 text-[10px] font-bold text-white uppercase tracking-wider">
                {recording.type}
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-medium text-zinc-100">{recording.cameraName}</h3>
                  <div className="flex items-center gap-3 mt-1 text-xs text-zinc-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(recording.timestamp), 'MMM d, yyyy')}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {format(new Date(recording.timestamp), 'HH:mm')}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button className="p-2 text-zinc-500 hover:text-zinc-100 transition-colors">
                    <Download className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => onDelete(recording.id)}
                    className="p-2 text-zinc-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {recordings.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
            <Play className="w-8 h-8 opacity-20" />
          </div>
          <p>No recordings found for the selected period.</p>
        </div>
      )}
    </div>
  );
}
