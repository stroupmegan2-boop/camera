import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import Hls from 'hls.js';
import { Camera } from '../types';
import { Loader2, AlertCircle, Camera as CameraIcon, Video as VideoIcon, StopCircle } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { cn } from '../utils';

export interface CameraStreamHandle {
  startRecording: () => void;
  stopRecording: () => void;
  captureFrame: () => void;
  isRecording: boolean;
}

interface CameraStreamProps {
  camera: Camera;
  onCapture?: (dataUrl: string) => void;
  onRecordingComplete?: (blob: Blob) => void;
  showControls?: boolean;
  muted?: boolean;
}

export const CameraStream = forwardRef<CameraStreamHandle, CameraStreamProps>(
  ({ camera, onCapture, onRecordingComplete, showControls = false, muted = true }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    if (!camera) return null;

    const [isRecording, setIsRecording] = useState(false);
    const [recordingDuration, setRecordingDuration] = useState(0);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
    const socketRef = useRef<Socket | null>(null);

    useImperativeHandle(ref, () => ({
      startRecording,
      stopRecording,
      captureFrame,
      isRecording
    }));

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } else {
      setRecordingDuration(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg');
    onCapture?.(dataUrl);
  };

  const startRecording = () => {
    const video = videoRef.current;
    if (!video || !video.srcObject) return;

    const stream = video.srcObject as MediaStream;
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp9',
      videoBitsPerSecond: 5000000 // 5 Mbps for high quality
    });
    
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      onRecordingComplete?.(blob);
    };
    
    recorder.start();
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = muted;
  }, [muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setIsLoading(true);
    setError(null);

    if (camera.type === 'local') {
      const constraints: MediaStreamConstraints = {
        video: { 
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 }
        }, 
        audio: true 
      };

      // If streamUrl is a specific device ID (not just 'local'), use it
      if (camera.streamUrl && camera.streamUrl !== 'local' && typeof constraints.video === 'object') {
        (constraints.video as MediaTrackConstraints).deviceId = { exact: camera.streamUrl };
      }

      navigator.mediaDevices.getUserMedia(constraints)
        .then((stream) => {
          video.srcObject = stream;
          video.onloadedmetadata = () => {
            video.play().catch(e => {
              console.warn("Autoplay blocked:", e);
              setError("Autoplay blocked. Click to play.");
            });
            setIsLoading(false);
          };
        })
        .catch((err) => {
          console.error("Error accessing webcam:", err);
          setError("Webcam access denied or unavailable.");
          setIsLoading(false);
        });

      return () => {
        const stream = video.srcObject as MediaStream;
        stream?.getTracks().forEach(track => track.stop());
      };
    } else if (camera.streamType === 'webrtc' && camera.type === 'remote') {
      // Remote WebRTC Signaling
      const socket = io();
      socketRef.current = socket;
      const roomId = camera.streamUrl; // Using streamUrl as roomId for remote app cameras

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      peerConnectionRef.current = pc;

      pc.ontrack = (event) => {
        if (video) {
          video.srcObject = event.streams[0];
          video.onloadedmetadata = () => {
            video.play().catch(console.warn);
            setIsLoading(false);
          };
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('ice-candidate', { roomId, candidate: event.candidate });
        }
      };

      socket.emit('join-room', roomId);

      socket.on('offer', async ({ offer }) => {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { roomId, answer });
      });

      socket.on('ice-candidate', async ({ candidate }) => {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      });

      return () => {
        socket.disconnect();
        pc.close();
      };
    } else if (camera.streamType === 'hls') {
      if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(camera.streamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          video.play().catch(e => {
            console.warn("Autoplay blocked:", e);
            setError("Autoplay blocked. Click to play.");
          });
          setIsLoading(false);
        });
        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            console.error("HLS fatal error:", data);
            setError(`Stream error: ${data.type}`);
            setIsLoading(false);
          }
        });
        return () => hls.destroy();
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = camera.streamUrl;
        video.addEventListener('loadedmetadata', () => {
          video.play().catch(e => {
            console.warn("Autoplay blocked:", e);
            setError("Autoplay blocked. Click to play.");
          });
          setIsLoading(false);
        });
      } else {
        setError("HLS is not supported in this browser.");
        setIsLoading(false);
      }
    } else if (camera.streamType === 'video') {
      video.src = camera.streamUrl;
      video.onloadeddata = () => {
        video.play().catch(e => {
          console.warn("Autoplay blocked:", e);
          setError("Autoplay blocked. Click to play.");
        });
        setIsLoading(false);
      };
      video.onerror = () => {
        setError("Failed to load video stream.");
        setIsLoading(false);
      };
    } else if (camera.streamType === 'mjpeg') {
      setIsLoading(false);
    }
  }, [camera]);

  if (camera.streamType === 'mjpeg' && camera.type === 'remote') {
    // Use proxy for MJPEG to bypass CORS
    const proxiedUrl = `/api/proxy?url=${encodeURIComponent(camera.streamUrl)}`;
    return (
      <div className="w-full h-full bg-black flex items-center justify-center relative">
        <img 
          src={proxiedUrl} 
          className="w-full h-full object-contain" 
          alt="MJPEG Stream"
          onError={() => setError("Failed to load MJPEG stream.")}
          referrerPolicy="no-referrer"
        />
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white p-4 text-center">
            <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-black flex items-center justify-center relative">
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        playsInline
        autoPlay
        crossOrigin="anonymous"
      />
      
      <canvas ref={canvasRef} className="hidden" />

      {isRecording && (
        <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/20 backdrop-blur-md border border-red-500/50 animate-pulse">
          <div className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-xs font-mono font-medium text-red-100">REC {formatDuration(recordingDuration)}</span>
        </div>
      )}

      {showControls && !isLoading && !error && (
        <div className="absolute bottom-4 right-4 flex gap-2">
          <button 
            onClick={captureFrame}
            className="p-2 rounded-full bg-emerald-500 text-white shadow-lg hover:bg-emerald-600 transition-colors"
            title="Capture Snapshot"
          >
            <CameraIcon className="w-5 h-5" />
          </button>
          
          {camera.streamType !== 'hls' && (
            <button 
              onClick={isRecording ? stopRecording : startRecording}
              className={cn(
                "p-2 rounded-full shadow-lg transition-colors",
                isRecording ? "bg-red-500 hover:bg-red-600" : "bg-white/10 hover:bg-white/20"
              )}
              title={isRecording ? "Stop Recording" : "Start Recording"}
            >
              {isRecording ? <StopCircle className="w-5 h-5 text-white" /> : <VideoIcon className="w-5 h-5 text-white" />}
            </button>
          )}
        </div>
      )}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white p-4 text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
          <p className="text-sm font-medium">{error}</p>
          <p className="text-xs text-zinc-400 mt-1">Check the stream URL and your network connection.</p>
        </div>
      )}
    </div>
  );
});
