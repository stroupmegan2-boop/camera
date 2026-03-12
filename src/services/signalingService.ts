import { io, Socket } from 'socket.io-client';

class SignalingService {
  private socket: Socket | null = null;
  private peerConnection: RTCPeerConnection | null = null;
  private onStreamCallback: ((stream: MediaStream) => void) | null = null;
  private roomId: string | null = null;

  constructor() {
    this.socket = io();
  }

  public async startBroadcasting(roomId: string, stream: MediaStream) {
    this.roomId = roomId;
    this.socket?.emit('join-room', roomId);

    this.socket?.on('user-joined', async (userId) => {
      console.log('User joined, creating offer for:', userId);
      this.peerConnection = this.createPeerConnection(roomId, stream);
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);
      this.socket?.emit('offer', { roomId, offer });
    });

    this.socket?.on('answer', async ({ answer }) => {
      console.log('Received answer');
      await this.peerConnection?.setRemoteDescription(new RTCSessionDescription(answer));
    });

    this.socket?.on('ice-candidate', async ({ candidate }) => {
      console.log('Received ICE candidate');
      await this.peerConnection?.addIceCandidate(new RTCIceCandidate(candidate));
    });
  }

  public async startReceiving(roomId: string, onStream: (stream: MediaStream) => void) {
    this.roomId = roomId;
    this.onStreamCallback = onStream;
    this.socket?.emit('join-room', roomId);

    this.socket?.on('offer', async ({ offer }) => {
      console.log('Received offer');
      this.peerConnection = this.createPeerConnection(roomId);
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      this.socket?.emit('answer', { roomId, answer });
    });

    this.socket?.on('ice-candidate', async ({ candidate }) => {
      console.log('Received ICE candidate');
      await this.peerConnection?.addIceCandidate(new RTCIceCandidate(candidate));
    });
  }

  private createPeerConnection(roomId: string, stream?: MediaStream): RTCPeerConnection {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });

    if (stream) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket?.emit('ice-candidate', { roomId, candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      console.log('Received remote track');
      if (this.onStreamCallback) {
        this.onStreamCallback(event.streams[0]);
      }
    };

    return pc;
  }

  public disconnect() {
    this.socket?.disconnect();
    this.peerConnection?.close();
  }
}

export const signalingService = new SignalingService();
