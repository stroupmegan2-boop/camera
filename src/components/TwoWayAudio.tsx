import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Loader2, Radio } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Modality } from "@google/genai";
import { cn } from '../utils';

interface TwoWayAudioProps {
  cameraName: string;
  onClose?: () => void;
}

export function TwoWayAudio({ cameraName, onClose }: TwoWayAudioProps) {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startSession = async () => {
    setIsConnecting(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      audioContextRef.current = new AudioContext({ sampleRate: 16000 });
      
      const sessionPromise = ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-09-2025",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: `You are the audio interface for a home security camera named ${cameraName}. 
          The user is speaking to you from their mobile app. 
          Simulate the ambient sounds of the ${cameraName} location (e.g., wind, distant birds, or indoor hum) 
          and respond to the user as if you are a helpful home assistant at that location. 
          Keep responses short and functional.`,
        },
        callbacks: {
          onopen: () => {
            setIsActive(true);
            setIsConnecting(false);
            
            // Setup audio processing for outgoing stream
            const source = audioContextRef.current!.createMediaStreamSource(stream);
            const processor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            
            source.connect(processor);
            processor.connect(audioContextRef.current!.destination);
            
            processor.onaudioprocess = (e) => {
              if (isMuted) return;
              const inputData = e.inputBuffer.getChannelData(0);
              // Convert to PCM16
              const pcmData = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) {
                pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
              }
              const base64Data = btoa(String.fromCharCode(...new Uint8Array(pcmData.buffer)));
              
              sessionRef.current?.sendRealtimeInput({
                media: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
              });
            };
          },
          onmessage: async (message) => {
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && audioContextRef.current) {
              const binaryString = atob(base64Audio);
              const bytes = new Uint8Array(binaryString.length);
              for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
              }
              const pcmData = new Int16Array(bytes.buffer);
              const floatData = new Float32Array(pcmData.length);
              for (let i = 0; i < pcmData.length; i++) {
                floatData[i] = pcmData[i] / 0x7FFF;
              }
              
              const buffer = audioContextRef.current.createBuffer(1, floatData.length, 16000);
              buffer.getChannelData(0).set(floatData);
              const source = audioContextRef.current.createBufferSource();
              source.buffer = buffer;
              source.connect(audioContextRef.current.destination);
              source.start();
            }
          },
          onerror: (e) => {
            console.error("Live API Error:", e);
            setError("Connection lost. Please try again.");
            stopSession();
          },
          onclose: () => {
            stopSession();
          }
        }
      });
      
      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error("Failed to start audio session:", err);
      setError("Could not access microphone or connect to service.");
      setIsConnecting(false);
    }
  };

  const stopSession = () => {
    setIsActive(false);
    setIsConnecting(false);
    sessionRef.current?.close();
    sessionRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (audioContextRef.current?.state !== 'closed') {
      audioContextRef.current?.close();
    }
  };

  useEffect(() => {
    return () => stopSession();
  }, []);

  return (
    <div className="p-6 bg-zinc-900/80 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-3 h-3 rounded-full",
            isActive ? "bg-red-500 animate-pulse" : "bg-zinc-600"
          )} />
          <h3 className="font-bold text-lg">Two-Way Audio</h3>
        </div>
        {isActive && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-bold uppercase tracking-widest">
            <Radio className="w-3 h-3" /> Live Broadcast
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-8 py-4">
        <div className="relative">
          <AnimatePresence mode="wait">
            {!isActive && !isConnecting ? (
              <motion.button
                key="start"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={startSession}
                className="w-24 h-24 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all group"
              >
                <Mic className="w-10 h-10 text-white group-hover:scale-110 transition-transform" />
              </motion.button>
            ) : isConnecting ? (
              <motion.div
                key="connecting"
                className="w-24 h-24 rounded-full bg-zinc-800 flex items-center justify-center"
              >
                <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
              </motion.div>
            ) : (
              <motion.div
                key="active"
                className="relative"
              >
                <motion.div 
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="absolute inset-0 rounded-full bg-red-500/20"
                />
                <button
                  onClick={stopSession}
                  className="relative w-24 h-24 rounded-full bg-red-500 flex items-center justify-center shadow-lg shadow-red-500/20 hover:bg-red-600 transition-all"
                >
                  <Mic className="w-10 h-10 text-white" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="text-center">
          <p className="text-zinc-100 font-medium">
            {isConnecting ? "Connecting to camera..." : isActive ? "Broadcasting to " + cameraName : "Tap to start audio"}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {isActive ? "Your voice is being broadcasted live" : "Connect to speak and listen"}
          </p>
        </div>

        {isActive && (
          <div className="flex gap-4 w-full">
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border transition-all",
                isMuted ? "bg-zinc-800 border-zinc-700 text-zinc-400" : "bg-white/5 border-white/10 text-zinc-100 hover:bg-white/10"
              )}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="text-sm font-medium">{isMuted ? "Unmute" : "Mute Mic"}</span>
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-white/5 border border-white/10 text-zinc-100 hover:bg-white/10 transition-all">
              <Volume2 className="w-4 h-4" />
              <span className="text-sm font-medium">Speaker</span>
            </button>
          </div>
        )}

        {error && (
          <p className="text-xs text-red-400 bg-red-400/10 px-4 py-2 rounded-lg border border-red-400/20">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
