import { doc, collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Link2,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { db } from '../firebase';
import {
  deleteCallSignal,
  leaveCallSession,
  sendCallSignal,
} from '../services/firestoreService';
import type { CallMode, ConversationItem, PublicProfile } from '../types';
import { Avatar } from './Avatar';

interface CallModalProps {
  conversation: ConversationItem;
  callId: string;
  mode: CallMode;
  currentProfile: PublicProfile;
  profiles: PublicProfile[];
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function RemoteVideoTile({
  stream,
  profile,
  showVideo,
}: {
  stream: MediaStream | undefined;
  profile: PublicProfile | undefined;
  showVideo: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const hasLiveVideo =
    showVideo && stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 flex items-center justify-center aspect-video min-h-[160px]">
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-cover ${hasLiveVideo ? 'opacity-100' : 'opacity-0 absolute pointer-events-none'}`}
        />
      )}
      {!hasLiveVideo && (
        <div className="flex flex-col items-center gap-2.5 p-4">
          <Avatar
            src={profile?.avatarUrl}
            name={profile?.displayName || 'Member'}
            color={profile?.avatarColor || '#334155'}
            size="lg"
            className="ring-2 ring-zinc-700"
          />
          <span className="text-xs font-medium text-zinc-300">
            {profile?.displayName || 'Connecting...'}
          </span>
        </div>
      )}
      <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-xs text-[11px] font-medium text-white truncate max-w-[85%]">
        {profile?.username || 'member'}
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CallModal({
  conversation,
  callId,
  mode,
  currentProfile,
  profiles,
  onClose,
  onNotify,
}: CallModalProps) {
  const myUid = currentProfile.uid;
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(mode === 'video');
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [participantIds, setParticipantIds] = useState<string[]>([myUid]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [streamReady, setStreamReady] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const processedSignalsRef = useRef<Set<string>>(new Set());
  const leftRef = useRef(false);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));
  const otherParticipants = participantIds.filter((id) => id !== myUid);

  const convLabel =
    conversation.type === 'group'
      ? conversation.title || 'Group call'
      : profileMap.get(conversation.participantIds.find((id) => id !== myUid) || '')?.username ||
        'Call';

  // Timer
  useEffect(() => {
    const timer = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Acquire local audio/video stream
  useEffect(() => {
    let cancelled = false;

    async function initMedia() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError('Camera and microphone require HTTPS or a supported browser.');
        setStreamReady(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'video',
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        setStreamReady(true);
      } catch {
        // Fallback to audio-only if video failed
        if (mode === 'video') {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: false,
            });
            if (cancelled) {
              audioOnly.getTracks().forEach((t) => t.stop());
              return;
            }
            localStreamRef.current = audioOnly;
            setCamEnabled(false);
            setMediaError('Camera unavailable. Continuing with audio only.');
            setStreamReady(true);
            return;
          } catch {
            // fall through to listen-only error
          }
        }
        setMicEnabled(false);
        setCamEnabled(false);
        setMediaError('Mic/camera permission denied. You can still listen to the call.');
        setStreamReady(true);
      }
    }

    void initMedia();

    return () => {
      cancelled = true;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, [mode]);

  // Helper to create or retrieve an RTCPeerConnection for a remote peer
  const getOrCreatePeer = (remoteUid: string): RTCPeerConnection => {
    const existing = peersRef.current.get(remoteUid);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);

    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
    } else {
      // Ensure we can still receive audio/video even in listen-only mode
      pc.addTransceiver('audio', { direction: 'recvonly' });
      if (mode === 'video') pc.addTransceiver('video', { direction: 'recvonly' });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void sendCallSignal(
          conversation.id,
          callId,
          myUid,
          remoteUid,
          'ice',
          JSON.stringify(event.candidate.toJSON()),
        );
      }
    };

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteStream) {
        setRemoteStreams((prev) => ({ ...prev, [remoteUid]: remoteStream }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'closed' || pc.connectionState === 'failed') {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[remoteUid];
          return next;
        });
      }
    };

    peersRef.current.set(remoteUid, pc);
    return pc;
  };

  // Listen to call participant list
  useEffect(() => {
    const callDocRef = doc(db, 'conversations', conversation.id, 'calls', callId);
    const unsub = onSnapshot(callDocRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const ids = Array.isArray(data.participantIds) ? data.participantIds.map(String) : [];
      setParticipantIds(ids);

      // Remove disconnected peers
      peersRef.current.forEach((pc, peerUid) => {
        if (!ids.includes(peerUid)) {
          pc.close();
          peersRef.current.delete(peerUid);
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[peerUid];
            return next;
          });
        }
      });
    });
    return unsub;
  }, [conversation.id, callId]);

  // Deterministic WebRTC offer initiation (lower UID initiates offer to avoid glare)
  useEffect(() => {
    if (!streamReady) return;
    otherParticipants.forEach((remoteUid) => {
      const existing = peersRef.current.get(remoteUid);
      if (existing) return;
      const pc = getOrCreatePeer(remoteUid);
      if (myUid < remoteUid) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) =>
            sendCallSignal(
              conversation.id,
              callId,
              myUid,
              remoteUid,
              'offer',
              JSON.stringify(offer),
            ),
          )
          .catch(() => {});
      }
    });
  }, [streamReady, otherParticipants.join(','), myUid, conversation.id, callId]);

  // Listen for incoming WebRTC signals addressed to me
  useEffect(() => {
    if (!streamReady) return;
    const signalsPath = `conversations/${conversation.id}/calls/${callId}/signals`;
    const q = query(collection(db, signalsPath), where('toUid', '==', myUid), limit(80));
    const unsub = onSnapshot(q, (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const signalId = change.doc.id;
        if (processedSignalsRef.current.has(signalId)) return;
        processedSignalsRef.current.add(signalId);

        const data = change.doc.data();
        const fromUid = String(data.fromUid || '');
        const sigType = String(data.type || '');
        const payload = String(data.payload || '');
        if (!fromUid || fromUid === myUid || !payload) return;

        const handle = async () => {
          try {
            const pc = getOrCreatePeer(fromUid);
            if (sigType === 'offer') {
              const desc = JSON.parse(payload) as RTCSessionDescriptionInit;
              await pc.setRemoteDescription(new RTCSessionDescription(desc));
              const queued = pendingIceRef.current.get(fromUid) || [];
              pendingIceRef.current.delete(fromUid);
              for (const c of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(c));
              }
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendCallSignal(
                conversation.id,
                callId,
                myUid,
                fromUid,
                'answer',
                JSON.stringify(answer),
              );
            } else if (sigType === 'answer') {
              if (pc.signalingState === 'have-local-offer') {
                const desc = JSON.parse(payload) as RTCSessionDescriptionInit;
                await pc.setRemoteDescription(new RTCSessionDescription(desc));
                const queued = pendingIceRef.current.get(fromUid) || [];
                pendingIceRef.current.delete(fromUid);
                for (const c of queued) {
                  await pc.addIceCandidate(new RTCIceCandidate(c));
                }
              }
            } else if (sigType === 'ice') {
              const candidate = JSON.parse(payload) as RTCIceCandidateInit;
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
              } else {
                const existing = pendingIceRef.current.get(fromUid) || [];
                pendingIceRef.current.set(fromUid, [...existing, candidate]);
              }
            }
          } catch {
            // Ignore malformed or out-of-order signals
          } finally {
            void deleteCallSignal(conversation.id, callId, signalId);
          }
        };
        void handle();
      });
    });

    return unsub;
  }, [streamReady, conversation.id, callId, myUid]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      peersRef.current.forEach((pc) => pc.close());
      peersRef.current.clear();
      if (!leftRef.current) {
        leftRef.current = true;
        void leaveCallSession(conversation.id, callId, myUid);
      }
    };
  }, [conversation.id, callId, myUid]);

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micEnabled;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const toggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getVideoTracks();
    if (tracks.length === 0) {
      onNotify('Camera is not enabled for this audio call.');
      return;
    }
    const next = !camEnabled;
    tracks.forEach((t) => {
      t.enabled = next;
    });
    setCamEnabled(next);
  };

  const stopScreenShare = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    peersRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) void sender.replaceTrack(camTrack);
    });
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    setScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      onNotify('Screen sharing is not supported on this device.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenStreamRef.current = displayStream;
      screenTrack.onended = () => stopScreenShare();
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) void sender.replaceTrack(screenTrack);
      });
      if (localVideoRef.current) localVideoRef.current.srcObject = displayStream;
      setScreenSharing(true);
    } catch {
      // User canceled screen share prompt
    }
  };

  const handleLeave = async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    try {
      await leaveCallSession(conversation.id, callId, myUid);
    } finally {
      onClose();
    }
  };

  const handleCopyInvite = () => {
    navigator.clipboard
      ?.writeText(window.location.origin)
      .then(() => onNotify('App link copied — share with friends to join!'))
      .catch(() => onNotify('Ready to share your app link.'));
  };

  const gridCols =
    otherParticipants.length === 0
      ? 'grid-cols-1 max-w-md mx-auto'
      : otherParticipants.length === 1
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0A0B] text-white flex flex-col animate-modal-in"
      role="dialog"
      aria-modal="true"
      aria-label={`${mode === 'video' ? 'Video' : 'Voice'} call`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <h2 className="text-sm font-semibold truncate">{convLabel}</h2>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums flex items-center gap-2">
            <span>{formatDuration(elapsedSec)}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              {participantIds.length} in call
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyInvite}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 cursor-pointer transition-colors"
        >
          <Link2 className="w-3.5 h-3.5" />
          Invite link
        </button>
      </div>

      {mediaError && (
        <div className="px-5 py-2 bg-amber-950/60 border-b border-amber-800/50 text-xs text-amber-200 text-center">
          {mediaError}
        </div>
      )}

      {/* Participant Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
        <div className={`w-full max-w-5xl grid gap-4 ${gridCols}`}>
          {/* Local tile */}
          <div className="relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-700/80 flex items-center justify-center aspect-video min-h-[160px]">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover scale-x-[-1] ${
                mode === 'video' && camEnabled ? 'opacity-100' : 'opacity-0 absolute pointer-events-none'
              }`}
            />
            {!(mode === 'video' && camEnabled) && (
              <div className="flex flex-col items-center gap-2.5 p-4">
                <Avatar
                  src={currentProfile.avatarUrl}
                  name={currentProfile.displayName}
                  color={currentProfile.avatarColor}
                  size="lg"
                  className="ring-2 ring-zinc-700"
                />
                <span className="text-xs font-medium text-zinc-300">
                  {currentProfile.displayName} (You)
                </span>
              </div>
            )}
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-xs text-[11px] font-medium text-white flex items-center gap-1.5">
              <span>You</span>
              {!micEnabled && <MicOff className="w-3 h-3 text-rose-400" />}
            </div>
          </div>

          {/* Remote peers */}
          {otherParticipants.map((peerUid) => (
            <RemoteVideoTile
              key={peerUid}
              stream={remoteStreams[peerUid]}
              profile={profileMap.get(peerUid)}
              showVideo={mode === 'video'}
            />
          ))}
        </div>
      </div>

      {otherParticipants.length === 0 && (
        <p className="text-center text-xs text-zinc-400 pb-2 px-4">
          Ringing members of {convLabel}... Share the invite link or wait for them to tap Join.
        </p>
      )}

      {/* Controls Dock */}
      <div className="flex items-center justify-center gap-4 px-5 py-5 border-t border-zinc-800/80 shrink-0">
        <button
          type="button"
          onClick={toggleMic}
          aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            micEnabled
              ? 'bg-zinc-800 hover:bg-zinc-700 text-white'
              : 'bg-rose-600 hover:bg-rose-500 text-white'
          }`}
        >
          {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        {mode === 'video' && (
          <>
            <button
              type="button"
              onClick={toggleCam}
              aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                camEnabled
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {camEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={toggleScreenShare}
              aria-label={screenSharing ? 'Stop sharing screen' : 'Share screen'}
              title={screenSharing ? 'Stop sharing' : 'Share screen'}
              className={`hidden sm:flex w-12 h-12 rounded-full items-center justify-center transition-colors cursor-pointer ${
                screenSharing
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-white'
              }`}
            >
              {screenSharing ? (
                <MonitorOff className="w-5 h-5" />
              ) : (
                <MonitorUp className="w-5 h-5" />
              )}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleLeave}
          aria-label="Leave call"
          className="px-6 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <PhoneOff className="w-5 h-5" />
          End
        </button>
      </div>
    </div>
  );
}
