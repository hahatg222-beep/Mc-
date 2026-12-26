export type VoiceSignalType = 'offer' | 'answer' | 'ice';

export interface VoiceChatCallbacks {
  sendSignal: (targetId: string, signalType: VoiceSignalType, data: unknown) => void;
  sendVoiceState: (state: { enabled: boolean; muted: boolean; speaking: boolean }) => void;
  onStateChange: (state: {
    enabled: boolean;
    muted: boolean;
    speaking: boolean;
    error: string | null;
  }) => void;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Lightweight WebRTC peer-to-peer audio chat manager using the existing
 * WebSocket room server strictly for signaling.
 */
export class VoiceChatManager {
  private callbacks: VoiceChatCallbacks;
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioElements = new Map<string, HTMLAudioElement>();
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private speakingInterval: ReturnType<typeof setInterval> | null = null;
  private enabled = false;
  private muted = false;
  private speaking = false;
  private error: string | null = null;
  private myPlayerId: string | null = null;

  constructor(callbacks: VoiceChatCallbacks) {
    this.callbacks = callbacks;
  }

  getState() {
    return {
      enabled: this.enabled,
      muted: this.muted,
      speaking: this.speaking,
      error: this.error,
    };
  }

  setMyPlayerId(id: string | null) {
    this.myPlayerId = id;
  }

  private emit() {
    this.callbacks.onStateChange(this.getState());
  }

  async enable(peerIds: string[]): Promise<boolean> {
    if (this.enabled) return true;
    this.error = null;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.error = 'Trình duyệt hoặc kết nối hiện tại không hỗ trợ micro (cần HTTPS hoặc localhost).';
      this.emit();
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.enabled = true;
      this.muted = false;
      this.speaking = false;
      this.setupSpeakingDetector(stream);
      this.callbacks.sendVoiceState({ enabled: true, muted: false, speaking: false });
      this.emit();

      // Initiate offers to existing peers with deterministic tie-breaking
      for (const peerId of peerIds) {
        if (!peerId || peerId === this.myPlayerId) continue;
        this.ensurePeerConnection(peerId, true);
      }
      return true;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.error = 'Bạn chưa cấp quyền sử dụng micro. Hãy bật quyền micro trong trình duyệt.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.error = 'Không tìm thấy micro nào trên thiết bị này.';
      } else {
        this.error = 'Không thể bật micro lúc này. Vui lòng thử lại.';
      }
      this.emit();
      return false;
    }
  }

  toggleMute(): boolean {
    if (!this.enabled || !this.localStream) return this.muted;
    this.muted = !this.muted;
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = !this.muted;
    }
    if (this.muted && this.speaking) {
      this.speaking = false;
    }
    this.callbacks.sendVoiceState({ enabled: this.enabled, muted: this.muted, speaking: this.speaking });
    this.emit();
    return this.muted;
  }

  disable() {
    this.stopSpeakingDetector();
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    for (const pc of this.peers.values()) {
      try {
        pc.close();
      } catch {
        // ignore
      }
    }
    this.peers.clear();
    for (const el of this.audioElements.values()) {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {
        // ignore
      }
    }
    this.audioElements.clear();
    const wasEnabled = this.enabled;
    this.enabled = false;
    this.muted = false;
    this.speaking = false;
    this.error = null;
    if (wasEnabled) {
      this.callbacks.sendVoiceState({ enabled: false, muted: true, speaking: false });
    }
    this.emit();
  }

  syncPeers(activePeerIds: string[]) {
    const activeSet = new Set(activePeerIds.filter((id) => id && id !== this.myPlayerId));
    for (const [peerId, pc] of this.peers.entries()) {
      if (!activeSet.has(peerId)) {
        try {
          pc.close();
        } catch {
          // ignore
        }
        this.peers.delete(peerId);
        const audioEl = this.audioElements.get(peerId);
        if (audioEl) {
          audioEl.pause();
          audioEl.srcObject = null;
          audioEl.remove();
          this.audioElements.delete(peerId);
        }
      }
    }
    if (this.enabled && this.localStream) {
      for (const peerId of activeSet) {
        if (!this.peers.has(peerId)) {
          const shouldOffer = Boolean(this.myPlayerId && this.myPlayerId < peerId);
          this.ensurePeerConnection(peerId, shouldOffer);
        }
      }
    }
  }

  async handleSignal(fromId: string, signalType: VoiceSignalType, data: unknown) {
    if (!fromId || fromId === this.myPlayerId || typeof RTCPeerConnection === 'undefined') return;
    if (!data || typeof data !== 'object') return;

    const pc = this.ensurePeerConnection(fromId, false);
    if (!pc) return;

    try {
      if (signalType === 'offer') {
        const desc = data as RTCSessionDescriptionInit;
        if (typeof desc.sdp !== 'string') return;
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: desc.sdp }));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.callbacks.sendSignal(fromId, 'answer', { type: answer.type, sdp: answer.sdp });
      } else if (signalType === 'answer') {
        const desc = data as RTCSessionDescriptionInit;
        if (typeof desc.sdp !== 'string') return;
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: desc.sdp }));
        }
      } else if (signalType === 'ice') {
        const cand = data as RTCIceCandidateInit;
        if (typeof cand.candidate !== 'string') return;
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      }
    } catch {
      // swallow transient ICE/SDP races to avoid breaking room play
    }
  }

  private ensurePeerConnection(peerId: string, shouldCreateOffer: boolean): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') return null;
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.callbacks.sendSignal(peerId, 'ice', ev.candidate.toJSON());
      }
    };

    pc.ontrack = (ev) => {
      const [remoteStream] = ev.streams;
      if (!remoteStream || typeof document === 'undefined') return;
      let audioEl = this.audioElements.get(peerId);
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.setAttribute('playsinline', 'true');
        audioEl.style.display = 'none';
        document.body.appendChild(audioEl);
        this.audioElements.set(peerId, audioEl);
      }
      audioEl.srcObject = remoteStream;
      void audioEl.play().catch(() => {
        // autoplay may require another gesture on strict browsers
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.peers.delete(peerId);
      }
    };

    if (shouldCreateOffer) {
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          this.callbacks.sendSignal(peerId, 'offer', { type: offer.type, sdp: offer.sdp });
        })
        .catch(() => {
          // ignore negotiation race
        });
    }

    return pc;
  }

  private setupSpeakingDetector(stream: MediaStream) {
    this.stopSpeakingDetector();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      this.audioCtx = ctx;
      this.analyser = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.speakingInterval = setInterval(() => {
        if (!this.enabled || !this.analyser) return;
        let nextSpeaking = false;
        if (!this.muted) {
          this.analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          nextSpeaking = rms > 0.045;
        }
        if (nextSpeaking !== this.speaking) {
          this.speaking = nextSpeaking;
          this.callbacks.sendVoiceState({
            enabled: this.enabled,
            muted: this.muted,
            speaking: this.speaking,
          });
          this.emit();
        }
      }, 180);
    } catch {
      // speaking indicator is optional
    }
  }

  private stopSpeakingDetector() {
    if (this.speakingInterval) {
      clearInterval(this.speakingInterval);
      this.speakingInterval = null;
    }
    this.analyser = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {
        // ignore
      });
      this.audioCtx = null;
    }
  }
}
