import React, { useState, useEffect } from 'react';
import { Camera } from '../types';
import { X, Camera as CameraIcon, MapPin, Link as LinkIcon, Search, Loader2, Check, Wifi, Globe } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { cn } from '../utils';

interface AddCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (camera: Camera) => void;
}

interface DiscoveredDevice {
  id: string;
  name: string;
  ip: string;
  type: string;
  streamUrl: string;
}

export function AddCameraModal({ isOpen, onClose, onAdd }: AddCameraModalProps) {
  const [activeTab, setActiveTab] = useState<'manual' | 'scan'>('manual');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState<'Interior' | 'Exterior'>('Interior');
  const [url, setUrl] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [isLocal, setIsLocal] = useState(false);
  const [streamType, setStreamType] = useState<'hls' | 'mjpeg' | 'video' | 'webrtc'>('hls');

  // Scan state
  const [scanType, setScanType] = useState<'local' | 'network' | 'bluetooth'>('local');
  const [subnet, setSubnet] = useState('192.168.1');
  const [isScanning, setIsScanning] = useState(false);
  const [discoveredDevices, setDiscoveredDevices] = useState<DiscoveredDevice[]>([]);
  const [selectedDiscoveredIds, setSelectedDiscoveredIds] = useState<string[]>([]);

  useEffect(() => {
    if (activeTab === 'scan' && discoveredDevices.length === 0 && !isScanning && scanType === 'local') {
      handleStartScan();
    }
  }, [activeTab]);

  const scanLocalDevices = async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ video: true });
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      
      return videoDevices.map((device, index) => ({
        id: device.deviceId,
        name: device.label || `Camera ${index + 1}`,
        ip: 'Local Device',
        type: 'Interior',
        streamUrl: device.deviceId
      }));
    } catch (err) {
      console.error("Error scanning local devices:", err);
      return [];
    }
  };

  const scanBluetoothDevices = async () => {
    try {
      // @ts-ignore - Web Bluetooth API might not be in standard types yet
      if (!navigator.bluetooth) {
        throw new Error("Bluetooth not supported in this browser");
      }

      // @ts-ignore
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['battery_service', 'device_information'] // Common services to try and access
      });

      return [{
        id: device.id,
        name: device.name || 'Unknown Bluetooth Device',
        ip: 'Bluetooth',
        type: 'BLE Tag/Device',
        streamUrl: 'bluetooth-placeholder'
      }];
    } catch (err) {
      console.error("Error scanning bluetooth:", err);
      return [];
    }
  };

  const scanNetworkDevices = async () => {
    const found: DiscoveredDevice[] = [];
    const batchSize = 50; // Increased batch size for speed
    
    // Helper to check a single IP
    const checkIp = async (ip: string) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1500); // 1.5s timeout

      try {
        // Try to fetch favicon or root
        // Note: This will likely fail on HTTPS deployments due to Mixed Content (HTTP) 
        // or Cert errors (HTTPS). We use no-cors to at least detect "presence" if allowed.
        await fetch(`http://${ip}/`, { 
          method: 'HEAD', 
          mode: 'no-cors', 
          signal: controller.signal 
        });
        
        // If we get here (or opaque response), something exists
        found.push({
          id: ip,
          name: `IP Camera ${ip.split('.').pop()}`,
          ip: ip,
          type: 'Network',
          streamUrl: `http://${ip}/`
        });
      } catch (err) {
        // Ignore errors (timeout, connection refused, mixed content blocked)
      } finally {
        clearTimeout(timeoutId);
      }
    };

    // Scan in batches
    for (let i = 1; i < 255; i += batchSize) {
      const batch = [];
      for (let j = 0; j < batchSize && i + j < 255; j++) {
        batch.push(checkIp(`${subnet}.${i + j}`));
      }
      await Promise.all(batch);
    }
    
    return found;
  };

  const handleStartScan = async () => {
    setIsScanning(true);
    setDiscoveredDevices([]);
    setSelectedDiscoveredIds([]);
    
    try {
      let results: DiscoveredDevice[] = [];
      
      if (scanType === 'local') {
        results = await scanLocalDevices();
      } else if (scanType === 'network') {
        results = await scanNetworkDevices();
      } else if (scanType === 'bluetooth') {
        // Bluetooth requires user gesture, so this is triggered by button click
        const btResults = await scanBluetoothDevices();
        // Append to existing results if we want to keep them, but here we replace
        results = btResults as DiscoveredDevice[];
      }

      setDiscoveredDevices(results);
      setSelectedDiscoveredIds(results.map(d => d.id));
    } catch (err) {
      console.error("Error scanning:", err);
    } finally {
      setIsScanning(false);
    }
  };

  if (!isOpen) return null;

  const toggleDeviceSelection = (id: string) => {
    setSelectedDiscoveredIds(prev => 
      prev.includes(id) ? prev.filter(dId => dId !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (activeTab === 'scan') {
      const selectedDevices = discoveredDevices.filter(d => selectedDiscoveredIds.includes(d.id));
      
      selectedDevices.forEach(device => {
        let cameraType: 'local' | 'remote' = 'local';
        let streamType: 'hls' | 'mjpeg' | 'video' | 'webrtc' = 'webrtc';
        let streamUrl = device.streamUrl;

        if (device.type === 'Network') {
          cameraType = 'remote';
          streamType = 'mjpeg'; // Use MJPEG for IP cams (proxied)
          // Guess a common MJPEG URL if it's just an IP
          if (streamUrl.match(/^\d+\.\d+\.\d+\.\d+$/)) {
             streamUrl = `http://${streamUrl}/video.cgi`;
          }
        } else if (device.type === 'BLE Tag/Device') {
          cameraType = 'remote';
          streamType = 'mjpeg'; // Placeholder for now
        }

        const newCamera: Camera = {
          id: Math.random().toString(36).substr(2, 9),
          name: device.name,
          location: `${device.type} • ${device.ip === 'Local Device' ? 'Local' : device.ip}`,
          status: 'online',
          lastActivity: new Date().toISOString(),
          thumbnailUrl: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&q=80&w=800',
          streamUrl: streamUrl,
          hasAudio: true,
          type: cameraType,
          streamType: streamType
        };
        onAdd(newCamera);
      });
    } else {
      const newCamera: Camera = {
        id: Math.random().toString(36).substr(2, 9),
        name,
        location: `${type} • ${location}`,
        status: 'online',
        lastActivity: new Date().toISOString(),
        thumbnailUrl: url || (isLocal ? 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&q=80&w=800' : 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&q=80&w=800'),
        streamUrl: isLocal ? 'local' : streamUrl,
        hasAudio: true,
        type: isLocal ? 'local' : 'remote',
        streamType: isLocal ? 'webrtc' : streamType as any
      };
      onAdd(newCamera);
    }
    
    onClose();
    // Reset form
    setName('');
    setLocation('');
    setUrl('');
    setStreamUrl('');
    setIsLocal(false);
    setActiveTab('manual');
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
    >
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="w-full max-w-md bg-zinc-900 rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
      >
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-bold text-xl">Add New Camera</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4 flex gap-2">
          <button 
            onClick={() => setActiveTab('manual')}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-medium transition-all",
              activeTab === 'manual' ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" : "bg-white/5 text-zinc-400 hover:bg-white/10"
            )}
          >
            Manual Setup
          </button>
          <button 
            onClick={() => setActiveTab('scan')}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-medium transition-all",
              activeTab === 'scan' ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" : "bg-white/5 text-zinc-400 hover:bg-white/10"
            )}
          >
            Scan Network
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {activeTab === 'manual' ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400 flex items-center gap-2">
                  <CameraIcon className="w-4 h-4" /> Camera Name
                </label>
                <input 
                  required
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Front Door, Kitchen"
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                <div>
                  <p className="text-sm font-medium">Use Local Device Camera</p>
                  <p className="text-xs text-zinc-500">Use this device's webcam as the source</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLocal(!isLocal)}
                  className={cn(
                    "w-12 h-6 rounded-full transition-all relative",
                    isLocal ? "bg-emerald-500" : "bg-zinc-700"
                  )}
                >
                  <div className={cn(
                    "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                    isLocal ? "left-7" : "left-1"
                  )} />
                </button>
              </div>

              {!isLocal && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-400 flex items-center gap-2">
                      <LinkIcon className="w-4 h-4" /> Stream URL
                    </label>
                    <input 
                      required
                      type="url" 
                      value={streamUrl}
                      onChange={(e) => setStreamUrl(e.target.value)}
                      placeholder="e.g. https://example.com/stream.m3u8"
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-400">Stream Protocol</label>
                    <select 
                      value={streamType}
                      onChange={(e) => setStreamType(e.target.value as any)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 appearance-none"
                    >
                      <option value="hls">HLS (.m3u8)</option>
                      <option value="mjpeg">MJPEG (Image Stream)</option>
                      <option value="video">Direct Video (.mp4 / .webm)</option>
                      <option value="webrtc">Remote App Camera (via ID)</option>
                    </select>
                  </div>
                  {streamType === 'webrtc' && (
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Enter the 6-character Broadcast ID from another device.
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400 flex items-center gap-2">
                    <MapPin className="w-4 h-4" /> Location
                  </label>
                  <input 
                    required
                    type="text" 
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Hallway"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-zinc-400">Type</label>
                  <select 
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 appearance-none"
                  >
                    <option value="Interior">Interior</option>
                    <option value="Exterior">Exterior</option>
                  </select>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4 min-h-[300px]">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-zinc-400">Scanning for devices...</p>
                  <button 
                    type="button"
                    onClick={handleStartScan}
                    disabled={isScanning}
                    className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                  >
                    <Search className="w-3 h-3" /> Rescan
                  </button>
                </div>

                <div className="flex gap-2 p-1 bg-white/5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setScanType('local')}
                    className={cn(
                      "flex-1 py-1.5 text-xs font-medium rounded-md transition-all",
                      scanType === 'local' ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-zinc-300"
                    )}
                  >
                    Local (USB)
                  </button>
                  <button
                    type="button"
                    onClick={() => setScanType('network')}
                    className={cn(
                      "flex-1 py-1.5 text-xs font-medium rounded-md transition-all",
                      scanType === 'network' ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-zinc-300"
                    )}
                  >
                    Network (IP)
                  </button>
                  <button
                    type="button"
                    onClick={() => setScanType('bluetooth')}
                    className={cn(
                      "flex-1 py-1.5 text-xs font-medium rounded-md transition-all",
                      scanType === 'bluetooth' ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-zinc-300"
                    )}
                  >
                    Bluetooth
                  </button>
                </div>

                {scanType === 'network' && (
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-zinc-400">Subnet</label>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={subnet}
                        onChange={(e) => setSubnet(e.target.value)}
                        placeholder="192.168.1"
                        className="flex-1 bg-white/5 border border-white/10 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
                      />
                      <div className="py-2 px-3 bg-white/5 border border-white/10 rounded-lg text-xs text-zinc-500">
                        .1 - .254
                      </div>
                    </div>
                    <p className="text-[10px] text-amber-500/80">
                      Note: Browser security may block access to local IP addresses. Ensure your cameras support HTTP/HTTPS correctly.
                    </p>
                  </div>
                )}

                {scanType === 'bluetooth' && (
                  <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                    <p className="text-xs text-blue-200 mb-2">
                      Click "Rescan" to open the browser's Bluetooth picker. You can select nearby devices like tracking tags, sensors, or cameras.
                    </p>
                    <p className="text-[10px] text-blue-300/60">
                      Note: Web Bluetooth requires a secure context (HTTPS) and user interaction. Not all devices may be visible.
                    </p>
                  </div>
                )}
              </div>

              {isScanning ? (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
                  <p className="text-xs text-zinc-500">Searching for IP cameras and smart devices...</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-2 pb-2 border-b border-white/5">
                    <span className="text-xs text-zinc-400">{discoveredDevices.length} devices found</span>
                    <button 
                      type="button"
                      onClick={() => setSelectedDiscoveredIds(
                        selectedDiscoveredIds.length === discoveredDevices.length 
                          ? [] 
                          : discoveredDevices.map(d => d.id)
                      )}
                      className="text-xs text-emerald-400 hover:text-emerald-300"
                    >
                      {selectedDiscoveredIds.length === discoveredDevices.length ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>
                  {discoveredDevices.map((device) => (
                    <button
                      key={device.id}
                      type="button"
                      onClick={() => toggleDeviceSelection(device.id)}
                      className={cn(
                        "w-full flex items-center gap-4 p-4 rounded-xl border transition-all text-left",
                        selectedDiscoveredIds.includes(device.id)
                          ? "bg-emerald-500/10 border-emerald-500/50 ring-1 ring-emerald-500/50" 
                          : "bg-white/5 border-white/10 hover:bg-white/10"
                      )}
                    >
                      <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center">
                        <Globe className="w-5 h-5 text-zinc-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold truncate">{device.name}</p>
                        <p className="text-[10px] text-zinc-500 font-mono">{device.ip} • {device.type}</p>
                      </div>
                      {selectedDiscoveredIds.includes(device.id) && (
                        <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </button>
                  ))}
                  {discoveredDevices.length === 0 && !isScanning && (
                    <div className="text-center py-12">
                      <Wifi className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
                      <p className="text-sm text-zinc-500 mb-4">No devices found on your network.</p>
                      {scanType === 'network' && (
                        <div className="max-w-xs mx-auto text-xs text-zinc-600 bg-zinc-900/50 p-3 rounded-lg border border-white/5">
                          <p className="mb-2">Browser security may be blocking local IP access.</p>
                          <button 
                            type="button"
                            onClick={() => setActiveTab('manual')}
                            className="text-emerald-400 hover:text-emerald-300 underline"
                          >
                            Add Camera Manually
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-4 flex gap-3">
            <button 
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={activeTab === 'scan' && selectedDiscoveredIds.length === 0}
              className="flex-1 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:hover:bg-emerald-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-emerald-500/20"
            >
              {activeTab === 'scan' ? `Add Selected (${selectedDiscoveredIds.length})` : 'Add Device'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
