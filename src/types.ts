export interface Camera {
  id: string;
  name: string;
  location: string;
  status: 'online' | 'offline';
  lastActivity: string;
  thumbnailUrl: string;
  streamUrl: string;
  hasAudio: boolean;
  type: 'local' | 'remote';
  streamType: 'hls' | 'mjpeg' | 'video' | 'webrtc';
}

export interface Recording {
  id: string;
  cameraId: string;
  cameraName: string;
  timestamp: string;
  duration: string;
  thumbnailUrl: string;
  videoUrl: string;
  type: 'motion' | 'manual' | 'scheduled';
}

export interface SecurityEvent {
  id: string;
  cameraId: string;
  cameraName: string;
  timestamp: string;
  type: 'motion' | 'person' | 'package' | 'vehicle';
  description: string;
  severity: 'low' | 'medium' | 'high';
  recordingId?: string;
}
