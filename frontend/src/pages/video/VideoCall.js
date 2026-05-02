import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { webrtcAPI } from '../../services/api';
import useAuthStore from '../../store/useAuthStore';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { FaVideo, FaVideoSlash, FaMicrophone, FaMicrophoneSlash, FaPhoneSlash, FaArrowLeft } from 'react-icons/fa';
import { toast } from 'react-toastify';

function VideoCall() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [room, setRoom] = useState(null);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isCalling, setIsCalling] = useState(false);
  
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const lastSeenRef = useRef(0);

  useEffect(() => {
    const initializeRoom = async () => {
      try {
        const response = await webrtcAPI.getRoom(roomId);
        setRoom(response.data.room);
        
        await startLocalStream();
        setIsCalling(true);
        
        toast.success('已加入视频通话');
      } catch (error) {
        console.error('Failed to join room:', error);
        toast.error('加入房间失败');
      } finally {
        setLoading(false);
      }
    };

    initializeRoom();

    return () => {
      stopLocalStream();
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
    };
  }, [roomId]);

  useEffect(() => {
    if (!isCalling) return;

    const interval = setInterval(async () => {
      try {
        const response = await webrtcAPI.getSignals(roomId, { last_seen: lastSeenRef.current });
        
        const { offers, answers, ice_candidates, current_timestamp } = response.data;
        lastSeenRef.current = current_timestamp;

        for (const offer of offers) {
          if (offer.from_user_id !== currentUser?.id) {
            await handleOffer(offer.offer);
          }
        }

        for (const answer of answers) {
          if (answer.from_user_id !== currentUser?.id) {
            await handleAnswer(answer.answer);
          }
        }

        for (const candidate of ice_candidates) {
          if (candidate.from_user_id !== currentUser?.id) {
            await handleIceCandidate(candidate.candidate);
          }
        }
      } catch (error) {
        console.error('Failed to poll signals:', error);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isCalling, roomId, currentUser]);

  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      
      localStreamRef.current = stream;
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Failed to get media stream:', error);
      toast.error('无法访问摄像头/麦克风');
    }
  };

  const stopLocalStream = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
  };

  const createPeerConnection = () => {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });

    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        try {
          await webrtcAPI.sendIceCandidate(roomId, {
            candidate: event.candidate,
          });
        } catch (error) {
          console.error('Failed to send ICE candidate:', error);
        }
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'disconnected') {
        toast.info('对方已断开连接');
      }
    };

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    return pc;
  };

  const createOffer = async () => {
    try {
      peerConnectionRef.current = createPeerConnection();
      
      const offer = await peerConnectionRef.current.createOffer();
      await peerConnectionRef.current.setLocalDescription(offer);
      
      await webrtcAPI.sendOffer(roomId, {
        offer: {
          type: offer.type,
          sdp: offer.sdp,
        },
      });
      
      toast.info('已发送通话邀请');
    } catch (error) {
      console.error('Failed to create offer:', error);
      toast.error('创建邀请失败');
    }
  };

  const handleOffer = async (offer) => {
    try {
      if (!peerConnectionRef.current) {
        peerConnectionRef.current = createPeerConnection();
      }

      await peerConnectionRef.current.setRemoteDescription(
        new RTCSessionDescription(offer)
      );

      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);

      await webrtcAPI.sendAnswer(roomId, {
        answer: {
          type: answer.type,
          sdp: answer.sdp,
        },
      });

      toast.info('已接受通话邀请');
    } catch (error) {
      console.error('Failed to handle offer:', error);
    }
  };

  const handleAnswer = async (answer) => {
    try {
      if (peerConnectionRef.current && peerConnectionRef.current.signalingState !== 'stable') {
        await peerConnectionRef.current.setRemoteDescription(
          new RTCSessionDescription(answer)
        );
        toast.success('通话已连接');
      }
    } catch (error) {
      console.error('Failed to handle answer:', error);
    }
  };

  const handleIceCandidate = async (candidate) => {
    try {
      if (peerConnectionRef.current) {
        await peerConnectionRef.current.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      }
    } catch (error) {
      console.error('Failed to add ICE candidate:', error);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsVideoEnabled(!isVideoEnabled);
    }
  };

  const toggleAudio = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsAudioEnabled(!isAudioEnabled);
    }
  };

  const endCall = async () => {
    try {
      await webrtcAPI.closeRoom(roomId);
    } catch (error) {
      console.error('Failed to close room:', error);
    }
    
    stopLocalStream();
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    
    toast.info('通话已结束');
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-secondary-900">
        <div className="text-center">
          <LoadingSpinner size="xl" />
          <p className="text-white mt-4">正在加入通话...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary-900 flex flex-col">
      <div className="p-4 flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-white hover:text-primary-400 transition-colors"
        >
          <FaArrowLeft />
          <span>返回</span>
        </button>
        
        <div className="text-white">
          <span className="text-primary-400 flex items-center gap-2">
            <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
            房间: {roomId}
          </span>
        </div>
      </div>

      <div className="flex-1 relative p-4">
        <div className="w-full h-full relative bg-secondary-800 rounded-xl overflow-hidden">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          
          {!remoteVideoRef.current?.srcObject && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center text-secondary-400">
                <FaVideo className="text-6xl mx-auto mb-4" />
                <p>等待对方加入...</p>
                <button
                  onClick={createOffer}
                  className="btn-primary mt-4"
                >
                  发起通话
                </button>
              </div>
            </div>
          )}

          <div className="absolute bottom-4 right-4 w-48 h-36 bg-secondary-700 rounded-lg overflow-hidden shadow-lg border-2 border-white">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {!isVideoEnabled && (
              <div className="absolute inset-0 flex items-center justify-center bg-secondary-800 bg-opacity-80">
                <FaVideoSlash className="text-3xl text-white" />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 bg-secondary-800">
        <div className="flex items-center justify-center gap-6">
          <button
            onClick={toggleVideo}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors ${
              isVideoEnabled
                ? 'bg-secondary-600 hover:bg-secondary-500 text-white'
                : 'bg-red-500 hover:bg-red-600 text-white'
            }`}
            title={isVideoEnabled ? '关闭摄像头' : '开启摄像头'}
          >
            {isVideoEnabled ? (
              <FaVideo className="text-2xl" />
            ) : (
              <FaVideoSlash className="text-2xl" />
            )}
          </button>

          <button
            onClick={toggleAudio}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors ${
              isAudioEnabled
                ? 'bg-secondary-600 hover:bg-secondary-500 text-white'
                : 'bg-red-500 hover:bg-red-600 text-white'
            }`}
            title={isAudioEnabled ? '关闭麦克风' : '开启麦克风'}
          >
            {isAudioEnabled ? (
              <FaMicrophone className="text-2xl" />
            ) : (
              <FaMicrophoneSlash className="text-2xl" />
            )}
          </button>

          <button
            onClick={endCall}
            className="w-16 h-16 rounded-full flex items-center justify-center bg-red-500 hover:bg-red-600 text-white transition-colors"
            title="结束通话"
          >
            <FaPhoneSlash className="text-2xl" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default VideoCall;
