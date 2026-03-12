import React, { useState } from 'react';
import { Camera as CameraType } from '../types';
import { Maximize2, MoreVertical, Wifi, WifiOff, ScanSearch, Play, Pause } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../utils';
import { CameraStream } from './CameraStream';

interface CameraCardProps {
  camera: CameraType;
  onSelect: (camera: CameraType) => void;
  onAnalyze: (camera: CameraType) => void;
}

export function CameraCard({ camera, onSelect, onAnalyze }: CameraCardProps) {
  const [isLive, setIsLive] = useState(false);

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={() => onSelect(camera)}
      className="group relative overflow-hidden rounded-2xl bg-zinc-900 border border-white/5 hover:border-emerald-500/30 transition-all duration-300 cursor-pointer"
    >
      <div className="relative aspect-video overflow-hidden bg-zinc-800">
        {isLive && camera.status === 'online' ? (
          <CameraStream camera={camera} />
        ) : (
          <img 
            src={camera.thumbnailUrl} 
            alt={camera.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />
        )}
        
        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
        
        {/* Status Badge */}
        <div className="absolute top-3 left-3 flex items-center gap-2 px-2 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 z-10">
          {camera.status === 'online' ? (
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          ) : (
            <div className="w-2 h-2 rounded-full bg-red-500" />
          )}
          <span className="text-[10px] font-medium uppercase tracking-wider">
            {camera.status}
          </span>
        </div>

        {/* Live Toggle */}
        {camera.status === 'online' && (
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setIsLive(!isLive);
            }}
            className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/40 backdrop-blur-md border border-white/10 hover:bg-white/10 transition-colors z-10"
          >
            {isLive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
        )}

        {/* Action Buttons */}
        <div className="absolute bottom-3 right-3 flex gap-2 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
          <button 
            onClick={() => onAnalyze(camera)}
            className="p-2 rounded-lg bg-white/10 backdrop-blur-md border border-white/20 hover:bg-emerald-500 hover:border-emerald-400 transition-colors"
            title="AI Analysis"
          >
            <ScanSearch className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onSelect(camera)}
            className="p-2 rounded-lg bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-zinc-100">{camera.name}</h3>
          <p className="text-xs text-zinc-500">{camera.location}</p>
        </div>
        <button className="p-2 text-zinc-500 hover:text-zinc-100 transition-colors">
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}
