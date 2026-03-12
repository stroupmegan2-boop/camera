import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { CameraCard } from './components/CameraCard';
import { EventLog } from './components/EventLog';
import { SubscriptionManager } from './components/SubscriptionManager';
import { AddCameraModal } from './components/AddCameraModal';
import { RecordingList } from './components/RecordingList';
import { NotificationCenter, Notification } from './components/NotificationCenter';
import { TwoWayAudio } from './components/TwoWayAudio';
import { CameraStream, CameraStreamHandle } from './components/CameraStream';
import { Camera, SecurityEvent, Recording } from './types';
import { Plus, Search, Filter, Loader2, X, BrainCircuit, Play, Video, Bell, ShieldAlert, VolumeX, Link as LinkIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { analyzeCameraFrame } from './services/geminiService';
import { signalingService } from './services/signalingService';
import { cn } from './utils';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<Camera | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [capturedFrame, setCapturedFrame] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isAudioActive, setIsAudioActive] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastId, setBroadcastId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const streamRef = useRef<CameraStreamHandle>(null);

  // Initial Data Fetch
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [camRes, eventRes, recRes] = await Promise.all([
          fetch('/api/cameras'),
          fetch('/api/events'),
          fetch('/api/recordings')
        ]);
        
        const camData = await camRes.json();
        const eventData = await eventRes.json();
        const recData = await recRes.json();

        if (camData && camData.length > 0) {
          setCameras(camData);
        } else {
          setCameras([]);
        }

        if (eventData && eventData.length > 0) {
          setEvents(eventData);
        }
        if (recData && recData.length > 0) {
          setRecordings(recData);
        }
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  const saveCameras = async (updatedCameras: Camera[]) => {
    try {
      await fetch('/api/cameras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedCameras)
      });
    } catch (err) {
      console.error("Failed to save cameras:", err);
    }
  };

  const saveEvents = async (updatedEvents: SecurityEvent[]) => {
    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedEvents)
      });
    } catch (err) {
      console.error("Failed to save events:", err);
    }
  };

  const saveRecordings = async (updatedRecordings: Recording[]) => {
    try {
      await fetch('/api/recordings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedRecordings)
      });
    } catch (err) {
      console.error("Failed to save recordings:", err);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    
    // Simulate Motion Detection
    const motionTimer = setInterval(() => {
      if (Math.random() > 0.9) {
        const randomCamera = cameras[Math.floor(Math.random() * cameras.length)];
        if (randomCamera.status === 'online') {
          triggerMotionAlert(randomCamera);
        }
      }
    }, 30000);

    return () => {
      clearInterval(timer);
      clearInterval(motionTimer);
    };
  }, [cameras]);

  const triggerMotionAlert = (camera: Camera) => {
    const newNotification: Notification = {
      id: Math.random().toString(36).substr(2, 9),
      title: 'Motion Detected',
      message: `Activity spotted on ${camera.name} at ${camera.location}.`,
      type: 'warning',
      timestamp: new Date()
    };

    setNotifications(prev => [newNotification, ...prev]);

    // Auto-record event
    const newRecording: Recording = {
      id: Math.random().toString(36).substr(2, 9),
      cameraId: camera.id,
      cameraName: camera.name,
      timestamp: new Date().toISOString(),
      duration: '00:30',
      thumbnailUrl: camera.thumbnailUrl,
      videoUrl: '#',
      type: 'motion'
    };
    setRecordings(prev => {
      const updated = [newRecording, ...prev];
      saveRecordings(updated);
      return updated;
    });

    const newEvent: SecurityEvent = {
      id: Math.random().toString(36).substr(2, 9),
      cameraId: camera.id,
      cameraName: camera.name,
      timestamp: new Date().toISOString(),
      type: 'motion',
      description: `Motion detected in ${camera.location}`,
      severity: 'medium',
      recordingId: newRecording.id
    };
    setEvents(prev => {
      const updated = [newEvent, ...prev];
      saveEvents(updated);
      return updated;
    });
  };

  const toggleBroadcast = async () => {
    if (isBroadcasting) {
      signalingService.disconnect();
      setIsBroadcasting(false);
      setBroadcastId(null);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        const id = Math.random().toString(36).substr(2, 6).toUpperCase();
        await signalingService.startBroadcasting(id, stream);
        setBroadcastId(id);
        setIsBroadcasting(true);
      } catch (err) {
        console.error("Failed to start broadcast:", err);
        alert("Could not access camera for broadcasting.");
      }
    }
  };

  const handleAddCamera = (newCamera: Camera) => {
    const updatedCameras = [...cameras, { ...newCamera, hasAudio: true }];
    setCameras(updatedCameras);
    saveCameras(updatedCameras);

    const newEvent: SecurityEvent = {
      id: Math.random().toString(36).substr(2, 9),
      cameraId: newCamera.id,
      cameraName: newCamera.name,
      timestamp: new Date().toISOString(),
      type: 'motion',
      description: `New camera "${newCamera.name}" added to system`,
      severity: 'low'
    };

    setEvents(prev => {
      const updated = [newEvent, ...prev];
      saveEvents(updated);
      return updated;
    });
  };

  const handleAnalyze = async (camera: Camera, frame?: string) => {
    setIsAnalyzing(true);
    setAnalysisResult(null);
    setSelectedCamera(camera);
    
    try {
      const result = await analyzeCameraFrame(frame || camera.thumbnailUrl, camera.location);
      setAnalysisResult(result || "Analysis complete. No threats detected.");
    } catch (err) {
      setAnalysisResult("AI Analysis unavailable at this moment.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-20 border-b border-white/10 flex items-center justify-between px-8 bg-zinc-950/50 backdrop-blur-xl sticky top-0 z-10">
          <div className="flex items-center gap-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
              </h2>
              <p className="text-sm text-zinc-500">Monitoring {cameras.filter(c => c.status === 'online').length} active devices</p>
            </div>
            <div className="hidden md:flex flex-col items-end border-l border-white/10 pl-6">
              <p className="text-lg font-mono font-medium text-emerald-400">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </p>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">System Time</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input 
                type="text" 
                placeholder="Search cameras..."
                className="bg-white/5 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 w-64"
              />
            </div>
            <button className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Filter className="w-5 h-5 text-zinc-400" />
            </button>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-xl font-medium transition-all shadow-lg shadow-emerald-500/20"
            >
              <Plus className="w-5 h-5" />
              <span>Add Camera</span>
            </button>
            <button 
              onClick={toggleBroadcast}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all shadow-lg",
                isBroadcasting 
                  ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/20" 
                  : "bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-300"
              )}
            >
              <Play className={cn("w-5 h-5", isBroadcasting && "animate-pulse")} />
              <span>{isBroadcasting ? `Live: ${broadcastId}` : "Broadcast"}</span>
            </button>
            {isBroadcasting && (
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(broadcastId || "");
                  alert("Broadcast ID copied to clipboard!");
                }}
                className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-zinc-400"
                title="Copy Broadcast ID"
              >
                <LinkIcon className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 overflow-y-auto p-8">
            {activeTab === 'dashboard' || activeTab === 'cameras' ? (
              <div className="camera-grid">
                {cameras.filter(c => c.status === 'online').map((camera) => (
                  <CameraCard 
                    key={camera.id} 
                    camera={camera} 
                    onSelect={setSelectedCamera}
                    onAnalyze={handleAnalyze}
                  />
                ))}
              </div>
            ) : activeTab === 'recordings' ? (
              <RecordingList 
                recordings={recordings} 
                onPlay={(r) => console.log('Playing', r)} 
                onDelete={(id) => {
                  const updated = recordings.filter(r => r.id !== id);
                  setRecordings(updated);
                  saveRecordings(updated);
                }}
              />
            ) : activeTab === 'subscription' ? (
              <div className="max-w-4xl mx-auto">
                <SubscriptionManager />
              </div>
            ) : activeTab === 'events' ? (
              <div className="max-w-4xl mx-auto">
                <EventLog events={events} />
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-zinc-500">
                Section under development
              </div>
            )}
          </div>

          {/* Right Panel: Event Log (Only on Dashboard) */}
          {activeTab === 'dashboard' && (
            <aside className="w-96 border-l border-white/10 bg-zinc-950/30">
              <EventLog events={events} />
            </aside>
          )}
        </div>
      </main>

      <NotificationCenter 
        notifications={notifications} 
        onDismiss={(id) => setNotifications(prev => prev.filter(n => n.id !== id))} 
      />

      <AddCameraModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onAdd={handleAddCamera} 
      />

      {/* Analysis Modal */}
      <AnimatePresence>
        {(isAnalyzing || analysisResult) && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-2xl bg-zinc-900 rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                    <BrainCircuit className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">AI Vision Analysis</h3>
                    <p className="text-xs text-zinc-500">{selectedCamera?.name} • Live Snapshot</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setIsAnalyzing(false);
                    setAnalysisResult(null);
                  }}
                  className="p-2 hover:bg-white/5 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8">
                {isAnalyzing ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-4">
                    <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
                    <p className="text-zinc-400 animate-pulse">Scanning frame for objects and threats...</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="aspect-video rounded-2xl overflow-hidden border border-white/10">
                      <img 
                        src={capturedFrame || selectedCamera?.thumbnailUrl} 
                        className="w-full h-full object-cover"
                        alt="Analysis snapshot"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="p-6 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                      <p className="text-emerald-100 leading-relaxed">
                        {analysisResult}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button 
                        onClick={() => setAnalysisResult(null)}
                        className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Screen View Modal */}
      <AnimatePresence>
        {selectedCamera && !isAnalyzing && !analysisResult && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/95"
          >
            <div className="absolute top-6 right-6 flex gap-4">
               <button 
                onClick={() => handleAnalyze(selectedCamera, capturedFrame || undefined)}
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-xl font-medium transition-all"
              >
                <BrainCircuit className="w-5 h-5" />
                <span>Analyze Frame</span>
              </button>
              <button 
                onClick={() => {
                  setSelectedCamera(null);
                  setCapturedFrame(null);
                }}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="w-full max-w-5xl space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <div className="aspect-video rounded-3xl overflow-hidden border border-white/10 shadow-2xl relative bg-black">
                    <CameraStream 
                      ref={streamRef}
                      camera={selectedCamera} 
                      showControls 
                      muted={isMuted}
                      onCapture={(frame) => {
                        setCapturedFrame(frame);
                        handleAnalyze(selectedCamera, frame);
                      }}
                      onRecordingComplete={(blob) => {
                        const url = URL.createObjectURL(blob);
                        const newRecording: Recording = {
                          id: Math.random().toString(36).substr(2, 9),
                          cameraId: selectedCamera.id,
                          cameraName: selectedCamera.name,
                          timestamp: new Date().toISOString(),
                          duration: '00:00',
                          thumbnailUrl: selectedCamera.thumbnailUrl,
                          videoUrl: url,
                          type: 'manual'
                        };
                        setRecordings(prev => [newRecording, ...prev]);
                        setIsRecording(false);
                      }}
                    />
                    <div className="absolute top-6 left-6 flex items-center gap-3 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-bold uppercase tracking-widest">Live Stream</span>
                    </div>
                    
                    <div className="absolute bottom-6 left-6 flex gap-3">
                      <div className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-mono text-white">
                        {currentTime.toLocaleTimeString()}
                      </div>
                      <div className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-mono text-white">
                        {selectedCamera.location}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between px-4">
                    <div>
                      <h2 className="text-2xl font-bold">{selectedCamera.name}</h2>
                      <p className="text-zinc-400">{selectedCamera.location} • {selectedCamera.status}</p>
                    </div>
                    <div className="flex gap-3">
                      <button 
                        onClick={() => setIsMuted(!isMuted)}
                        className={cn(
                          "p-3 rounded-xl border transition-colors",
                          isMuted ? "bg-white/5 border-white/10 text-zinc-400" : "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                        )}
                        title={isMuted ? "Unmute" : "Mute"}
                      >
                        {isMuted ? <VolumeX className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
                      </button>
                      <button 
                        onClick={() => {
                          if (isRecording) {
                            streamRef.current?.stopRecording();
                          } else {
                            streamRef.current?.startRecording();
                            setIsRecording(true);
                          }
                        }}
                        className={cn(
                          "p-3 rounded-xl border transition-colors",
                          isRecording ? "bg-red-500/20 border-red-500/50 text-red-400" : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10"
                        )}
                        title={isRecording ? "Stop Recording" : "Start Recording"}
                      >
                        <Video className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  {selectedCamera.hasAudio ? (
                    <TwoWayAudio cameraName={selectedCamera.name} />
                  ) : (
                    <div className="p-8 rounded-3xl bg-zinc-900 border border-white/5 flex flex-col items-center justify-center text-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                        <VolumeX className="w-6 h-6 text-zinc-500" />
                      </div>
                      <div>
                        <p className="font-medium">Audio Unavailable</p>
                        <p className="text-xs text-zinc-500 mt-1">This device does not support two-way audio.</p>
                      </div>
                    </div>
                  )}

                  <div className="p-6 rounded-3xl bg-zinc-900 border border-white/5 space-y-4">
                    <h4 className="font-bold text-sm flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-emerald-400" /> Security Status
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500">Motion Detection</span>
                        <span className="text-emerald-400 font-medium">Active</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500">Cloud Recording</span>
                        <span className="text-emerald-400 font-medium">Enabled</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500">Last Event</span>
                        <span className="text-zinc-300">12 mins ago</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
