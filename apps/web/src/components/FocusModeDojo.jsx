import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, RotateCcw, Volume2, VolumeX, Maximize, 
  Video, VideoOff, Mic, MicOff, AlertTriangle, 
  Flame, CheckCircle2, Sparkles, Brain, Award, ShieldAlert,
  Clock, Coffee, Music, Zap, Eye, BellRing, Monitor, Camera
} from 'lucide-react';

export default function FocusModeDojo({ user }) {
  // Pomodoro States: 'work' (25 min) | 'break' (5 min)
  const [sessionType, setSessionType] = useState('work');
  const [workDuration, setWorkDuration] = useState(25); // minutes
  const [breakDuration, setBreakDuration] = useState(5);  // minutes
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  
  // Monitoring States
  const [cameraActive, setCameraActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [isSimulatedFeed, setIsSimulatedFeed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // Real-time Pose Status (Live feedback even before session starts)
  const [poseStatus, setPoseStatus] = useState('offline'); // 'focused' | 'turned_left' | 'turned_right' | 'looking_down' | 'absent' | 'offline'
  const [poseScore, setPoseScore] = useState(100);
  
  // Distraction & Buzzer States
  const [isDistracted, setIsDistracted] = useState(false);
  const [distractionReason, setDistractionReason] = useState('');
  const [distractionCount, setDistractionCount] = useState(0);
  const [distractionHistory, setDistractionHistory] = useState([]);
  const [buzzerEnabled, setBuzzerEnabled] = useState(true);
  
  // Analytics
  const [completedSessions, setCompletedSessions] = useState(0);

  // Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const buzzerOscillatorRef = useRef(null);
  const monitorIntervalRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const simulationAnimationRef = useRef(null);
  const headTurnCountRef = useRef(0);
  const absenceCountRef = useRef(0);
  const talkingCountRef = useRef(0);
  const simulatedPoseRef = useRef('centered'); // 'centered' | 'turned' | 'absent' | 'speaking'

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllMedia();
      stopBuzzer();
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (monitorIntervalRef.current) clearInterval(monitorIntervalRef.current);
      if (simulationAnimationRef.current) cancelAnimationFrame(simulationAnimationRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Timer Tick
  useEffect(() => {
    if (isActive) {
      timerIntervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleSessionComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isActive, sessionType]);

  // Synchronize stream with video ref whenever cameraActive changes or ref mounts
  useEffect(() => {
    if (cameraActive && videoRef.current && mediaStreamRef.current) {
      videoRef.current.srcObject = mediaStreamRef.current;
      videoRef.current.play().catch(err => {
        console.warn('Video auto-playback suppressed by browser:', err);
      });
    }
  }, [cameraActive]);

  const handleSessionComplete = () => {
    playFocusChime();
    if (sessionType === 'work') {
      setCompletedSessions(prev => prev + 1);
      setSessionType('break');
      setTimeLeft(breakDuration * 60);
    } else {
      setSessionType('work');
      setTimeLeft(workDuration * 60);
    }
    setIsActive(false);
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Hardware: Start Camera and Mic with fallback
  const startMonitoring = async () => {
    try {
      let stream;
      try {
        // Try requesting both video and audio
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, frameRate: 15 },
          audio: true
        });
        setMicActive(true);
      } catch (audioErr) {
        console.warn('Audio permission denied or unavailable, trying video only:', audioErr);
        // Fallback to video only
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, frameRate: 15 }
        });
        setMicActive(false);
      }

      mediaStreamRef.current = stream;
      setIsSimulatedFeed(false);
      setCameraActive(true);

      // Connect video stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(e => console.log('play:', e));
      }

      // Web Audio API for Voice / Talking Detection if audio stream exists
      if (stream.getAudioTracks().length > 0) {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          const audioCtx = new AudioCtx();
          audioContextRef.current = audioCtx;

          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyserRef.current = analyser;
        } catch (e) {
          console.warn('Web Audio init skipped:', e);
        }
      }

      // Start computer vision loop
      startVisionLoop();
    } catch (err) {
      console.warn('Could not start webcam monitoring:', err);
      // Auto-fallback to simulated demo feed so user can test the guardian feature immediately
      startSimulatedFeed();
    }
  };

  // Simulated AI Camera Feed (Generates an animated student canvas stream)
  const startSimulatedFeed = () => {
    stopAllMedia();
    setIsSimulatedFeed(true);
    setCameraActive(true);
    setMicActive(true);
    simulatedPoseRef.current = 'centered';

    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');

    let tick = 0;
    const renderSimFrame = () => {
      tick++;
      ctx.fillStyle = '#0f172a'; // slate-900 background
      ctx.fillRect(0, 0, 320, 240);

      // Desk & ambient room
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 180, 320, 60);

      const pose = simulatedPoseRef.current;

      if (pose !== 'absent') {
        let headX = 160;
        let headY = 90;

        if (pose === 'turned') {
          headX = 260; // drifted to edge
        } else if (pose === 'looking_down') {
          headY = 145; // down
        } else {
          // slight natural breathing motion
          headX += Math.sin(tick * 0.05) * 4;
          headY += Math.cos(tick * 0.05) * 2;
        }

        // Draw body/shoulders
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.ellipse(headX, headY + 80, 70, 50, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw head (warm skin color for heuristic detector)
        ctx.fillStyle = '#f5c6a5';
        ctx.beginPath();
        ctx.ellipse(headX, headY, 38, 48, 0, 0, Math.PI * 2);
        ctx.fill();

        // Hair
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath();
        ctx.arc(headX, headY - 18, 38, Math.PI, 0, false);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#1e293b';
        if (pose === 'turned') {
          ctx.beginPath();
          ctx.arc(headX + 18, headY - 4, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (pose === 'looking_down') {
          ctx.beginPath();
          ctx.ellipse(headX - 12, headY + 5, 4, 2, 0, 0, Math.PI * 2);
          ctx.ellipse(headX + 12, headY + 5, 4, 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(headX - 12, headY - 4, 4, 0, Math.PI * 2);
          ctx.arc(headX + 12, headY - 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Speaking indicator
        if (pose === 'speaking' || simulatedPoseRef.current === 'speaking') {
          ctx.fillStyle = '#991b1b';
          ctx.beginPath();
          ctx.ellipse(headX, headY + 22, 6 + (tick % 5), 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Absent from desk
        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px sans-serif';
        ctx.fillText('Student absent from camera view', 70, 110);
      }

      simulationAnimationRef.current = requestAnimationFrame(renderSimFrame);
    };

    renderSimFrame();

    // Create stream from canvas
    const stream = canvas.captureStream(15);
    mediaStreamRef.current = stream;

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }

    startVisionLoop();
  };

  const stopAllMedia = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
    if (simulationAnimationRef.current) {
      cancelAnimationFrame(simulationAnimationRef.current);
      simulationAnimationRef.current = null;
    }
    setCameraActive(false);
    setMicActive(false);
    setIsSimulatedFeed(false);
    setPoseStatus('offline');
    if (monitorIntervalRef.current) clearInterval(monitorIntervalRef.current);
  };

  // Real-time Computer Vision & Voice Monitoring
  const startVisionLoop = () => {
    if (monitorIntervalRef.current) clearInterval(monitorIntervalRef.current);

    monitorIntervalRef.current = setInterval(() => {
      checkHeadPoseAndPresence();
      checkTalkingAudio();
    }, 400); // Check every 400ms for responsive detection
  };

  // 1. Head Pose & Face Presence Tracking via Canvas Pixel Centroid
  const checkHeadPoseAndPresence = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    // Ensure video has loaded dimensions
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    canvas.width = 160;
    canvas.height = 120;
    ctx.drawImage(video, 0, 0, 160, 120);

    const frame = ctx.getImageData(0, 0, 160, 120);
    const data = frame.data;
    
    let totalWeight = 0;
    let sumX = 0;
    let sumY = 0;
    let skinPixelCount = 0;
    let minX = 160, maxX = 0, minY = 120, maxY = 0;

    // Fast face & skin luminosity centroid detection (subsampling by 8)
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Multi-space skin chroma modeling: YCbCr + RGB rules
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      const isSkinYCbCr = (Cr >= 128 && Cr <= 178 && Cb >= 75 && Cb <= 140);
      const isSkinRGB = (r > 45 && g > 25 && b > 15 && r > g && (r - g) > 8);

      if (isSkinYCbCr || isSkinRGB) {
        const pixelIdx = i / 4;
        const x = pixelIdx % 160;
        const y = Math.floor(pixelIdx / 160);

        sumX += x;
        sumY += y;
        totalWeight++;
        skinPixelCount++;

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    // Draw Visual Reticle on Overlay Canvas
    drawTrackingOverlay(skinPixelCount > 30, minX, maxX, minY, maxY, sumX, sumY, totalWeight);

    // Case A: User Absent / Left Frame
    if (skinPixelCount < 30) {
      absenceCountRef.current += 1;
      setPoseStatus('absent');
      setPoseScore(15);

      if (absenceCountRef.current >= 3) {
        if (isActive) {
          triggerDistraction("User absent from camera frame!");
        }
      }
      return;
    } else {
      absenceCountRef.current = 0;
    }

    const currentCentroidX = sumX / totalWeight;
    const currentCentroidY = sumY / totalWeight;

    // Case B: Head Turned Sideways or Looking Down (Normal Center: x=80, y=60)
    if (currentCentroidX < 35) {
      headTurnCountRef.current += 1;
      setPoseStatus('turned_left');
      setPoseScore(45);

      if (headTurnCountRef.current >= 3 && isActive) {
        triggerDistraction("Head turned left away from work screen!");
      }
    } else if (currentCentroidX > 125) {
      headTurnCountRef.current += 1;
      setPoseStatus('turned_right');
      setPoseScore(45);

      if (headTurnCountRef.current >= 3 && isActive) {
        triggerDistraction("Head turned right away from work screen!");
      }
    } else if (currentCentroidY > 95) {
      headTurnCountRef.current += 1;
      setPoseStatus('looking_down');
      setPoseScore(50);

      if (headTurnCountRef.current >= 3 && isActive) {
        triggerDistraction("Head tilted down / Phone distraction detected!");
      }
    } else {
      // Centered & Focused!
      headTurnCountRef.current = Math.max(0, headTurnCountRef.current - 1);
      setPoseStatus('focused');
      setPoseScore(98);

      if (headTurnCountRef.current === 0 && talkingCountRef.current === 0) {
        clearDistraction();
      }
    }
  };

  // Draw Reticle Box directly on video overlay
  const drawTrackingOverlay = (hasFace, minX, maxX, minY, maxY, sumX, sumY, total) => {
    if (!overlayCanvasRef.current) return;
    const canvas = overlayCanvasRef.current;
    const ctx = canvas.getContext('2d');
    canvas.width = 320;
    canvas.height = 240;
    ctx.clearRect(0, 0, 320, 240);

    if (hasFace && total > 0) {
      const scaleX = 320 / 160;
      const scaleY = 240 / 120;
      
      const boxX = minX * scaleX;
      const boxY = minY * scaleY;
      const boxW = Math.max(50, (maxX - minX) * scaleX);
      const boxH = Math.max(60, (maxY - minY) * scaleY);
      const centerX = (sumX / total) * scaleX;
      const centerY = (sumY / total) * scaleY;

      const isAlert = isDistracted || poseStatus !== 'focused';
      ctx.strokeStyle = isAlert ? '#f43f5e' : '#10b981';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      // Center crosshair
      ctx.fillStyle = isAlert ? '#f43f5e' : '#10b981';
      ctx.beginPath();
      ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Corner accent brackets
      const len = 12;
      ctx.lineWidth = 3;
      // Top-left
      ctx.beginPath(); ctx.moveTo(boxX, boxY + len); ctx.lineTo(boxX, boxY); ctx.lineTo(boxX + len, boxY); ctx.stroke();
      // Top-right
      ctx.beginPath(); ctx.moveTo(boxX + boxW - len, boxY); ctx.lineTo(boxX + boxW, boxY); ctx.lineTo(boxX + boxW, boxY + len); ctx.stroke();
      // Bottom-left
      ctx.beginPath(); ctx.moveTo(boxX, boxY + boxH - len); ctx.lineTo(boxX, boxY + boxH); ctx.lineTo(boxX + len, boxY + boxH); ctx.stroke();
      // Bottom-right
      ctx.beginPath(); ctx.moveTo(boxX + boxW - len, boxY + boxH); ctx.lineTo(boxX + boxW, boxY + boxH); ctx.lineTo(boxX + boxW, boxY + boxH - len); ctx.stroke();
    }
  };

  // 2. Audio Voice / Talking Detection
  const checkTalkingAudio = () => {
    // If simulated feed, check simulation state
    if (isSimulatedFeed) {
      if (simulatedPoseRef.current === 'speaking') {
        talkingCountRef.current += 1;
        if (talkingCountRef.current >= 3 && isActive) {
          triggerDistraction("Speech detected! Maintain silence during deep work.");
        }
      } else {
        talkingCountRef.current = Math.max(0, talkingCountRef.current - 1);
      }
      return;
    }

    if (!analyserRef.current) return;
    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    let voiceEnergy = 0;
    const startBin = 4;
    const endBin = Math.min(45, bufferLength);
    for (let i = startBin; i < endBin; i++) {
      voiceEnergy += dataArray[i];
    }
    const avgVoiceEnergy = voiceEnergy / (endBin - startBin);

    if (avgVoiceEnergy > 48) {
      talkingCountRef.current += 1;
      if (talkingCountRef.current >= 3 && isActive) {
        triggerDistraction("Speech detected! Maintain silence during deep work.");
      }
    } else {
      talkingCountRef.current = Math.max(0, talkingCountRef.current - 1);
      if (talkingCountRef.current === 0 && headTurnCountRef.current === 0 && absenceCountRef.current === 0) {
        clearDistraction();
      }
    }
  };

  // Trigger Distraction Alarm & Loud Buzzer
  const triggerDistraction = (reason) => {
    if (!isDistracted) {
      setIsDistracted(true);
      setDistractionReason(reason);
      setDistractionCount(prev => prev + 1);
      setDistractionHistory(prev => [
        { time: new Date().toLocaleTimeString(), reason },
        ...prev.slice(0, 7)
      ]);
      playBuzzerSound();
    }
  };

  const clearDistraction = () => {
    if (isDistracted) {
      setIsDistracted(false);
      setDistractionReason('');
      stopBuzzer();
    }
  };

  // Loud Synthesized Buzzer Alarm using Web Audio API
  const playBuzzerSound = () => {
    if (!buzzerEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = audioContextRef.current || new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);

      gain.gain.setValueAtTime(0.7, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
      console.warn('Audio alarm playback error:', e);
    }
  };

  const stopBuzzer = () => {
    if (buzzerOscillatorRef.current) {
      try {
        buzzerOscillatorRef.current.stop();
      } catch (e) {}
      buzzerOscillatorRef.current = null;
    }
  };

  // Pure Focus Bell Chime for session completion (528Hz Solfeggio)
  const playFocusChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = audioContextRef.current || new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      gain.gain.setValueAtTime(0.6, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 2.5);
    } catch (e) {}
  };

  // Fullscreen Toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const startSession = () => {
    if (!cameraActive) {
      startMonitoring();
    }
    setIsActive(true);
  };

  const pauseSession = () => {
    setIsActive(false);
    clearDistraction();
  };

  const resetSession = () => {
    setIsActive(false);
    setTimeLeft(sessionType === 'work' ? workDuration * 60 : breakDuration * 60);
    clearDistraction();
  };

  const efficiencyScore = Math.max(0, 100 - (distractionCount * 4));

  const getPoseBadge = () => {
    switch (poseStatus) {
      case 'focused':
        return { label: 'Face Centered & Focused', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
      case 'turned_left':
        return { label: 'Head Turned Left', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'turned_right':
        return { label: 'Head Turned Right', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'looking_down':
        return { label: 'Looking Down (Phone?)', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
      case 'absent':
        return { label: 'No Face in Frame', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
      default:
        return { label: 'Camera Inactive', color: 'bg-slate-800 text-slate-400 border-slate-700' };
    }
  };

  const poseBadge = getPoseBadge();

  return (
    <div className={`space-y-6 transition-all duration-300 ${
      isDistracted ? 'ring-8 ring-rose-600 rounded-3xl animate-pulse' : ''
    }`}>
      
      {/* Full-Screen Distraction Alert Banner */}
      {isDistracted && (
        <div className="bg-rose-600 text-white p-4 rounded-2xl shadow-2xl flex flex-wrap items-center justify-between gap-3 border-2 border-white animate-bounce">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="h-8 w-8 text-yellow-300 shrink-0" />
            <div>
              <h3 className="text-base font-extrabold uppercase tracking-wider">
                ⚠️ DISTRACTION DETECTED — AUDITORY ALERT ACTIVE!
              </h3>
              <p className="text-xs text-rose-100 font-semibold">
                Reason: {distractionReason} Return your gaze to the screen & resume deep work!
              </p>
            </div>
          </div>
          <button 
            onClick={clearDistraction}
            className="bg-white text-rose-600 font-extrabold text-xs px-4 py-2 rounded-xl shadow-md hover:bg-rose-100 transition shrink-0"
          >
            I am Refocused
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-rose-500 text-white flex items-center justify-center shadow-lg font-bold">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-extrabold text-white">Deep Focus Mode & AI Guardian</h2>
              <span className="text-[10px] bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold px-2 py-0.5 rounded-full uppercase">
                Anti-Distraction
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Combines structured Pomodoro intervals with real-time computer vision pose tracking and acoustic alerts.
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setBuzzerEnabled(!buzzerEnabled)}
            className={`p-2.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 transition ${
              buzzerEnabled 
                ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' 
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
            title={buzzerEnabled ? "Buzzer Alarm Enabled" : "Buzzer Muted"}
          >
            {buzzerEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            <span className="hidden sm:inline">{buzzerEnabled ? 'Alarm Sound: ON' : 'Alarm Sound: MUTED'}</span>
          </button>

          <button
            onClick={toggleFullscreen}
            className="p-2.5 rounded-xl bg-slate-900 text-slate-300 hover:text-white border border-slate-700 text-xs font-bold transition flex items-center space-x-1.5"
            title="Toggle Distraction-Free Fullscreen"
          >
            <Maximize className="h-4 w-4" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        </div>
      </div>

      {/* Main Focus Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left 8 Cols: Focus Timer & Center Stage */}
        <div className="lg:col-span-8 bg-slate-800 border border-slate-700 rounded-3xl p-8 shadow-xl flex flex-col items-center justify-between text-center space-y-6 relative overflow-hidden">
          
          {/* Background Watermark */}
          <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none text-9xl font-extrabold select-none tracking-widest">
            {sessionType === 'work' ? 'FOCUS' : 'REST'}
          </div>

          {/* Session Switcher Pills */}
          <div className="flex items-center space-x-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-700 z-10">
            <button
              onClick={() => {
                setSessionType('work');
                setTimeLeft(workDuration * 60);
                setIsActive(false);
              }}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                sessionType === 'work' 
                  ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Deep Focus (25m)</span>
            </button>
            <button
              onClick={() => {
                setSessionType('break');
                setTimeLeft(breakDuration * 60);
                setIsActive(false);
              }}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                sessionType === 'break' 
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>Recovery Break (5m)</span>
            </button>
          </div>

          {/* Large Clock */}
          <div className="relative my-4 z-10">
            <div className={`h-64 w-64 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl transition-all duration-500 ${
              isDistracted
                ? 'border-rose-500 bg-rose-500/10'
                : (sessionType === 'work' ? 'border-amber-400/80 bg-slate-900/90' : 'border-emerald-400/80 bg-slate-900/90')
            }`}>
              <span className={`text-6xl font-extrabold font-mono tracking-tight ${
                isDistracted ? 'text-rose-400' : 'text-white'
              }`}>
                {formatTime(timeLeft)}
              </span>
              <span className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-2">
                {sessionType === 'work' ? 'Deep Work Session' : 'Mindful Recovery Break'}
              </span>
              <span className="text-[11px] text-amber-400 font-mono mt-1 font-bold">
                Sessions Completed: {completedSessions} 🔥
              </span>
            </div>
          </div>

          {/* Timer Controls */}
          <div className="flex items-center space-x-3 z-10">
            {isActive ? (
              <button
                onClick={pauseSession}
                className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-3 rounded-2xl font-bold text-xs flex items-center space-x-2 transition shadow-md"
              >
                <Pause className="h-4 w-4" />
                <span>Pause Session</span>
              </button>
            ) : (
              <button
                onClick={startSession}
                className="bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white px-8 py-3.5 rounded-2xl font-bold text-sm flex items-center space-x-2 transition shadow-lg shadow-amber-500/20"
              >
                <Play className="h-4 w-4" />
                <span>Start Deep Work Session</span>
              </button>
            )}

            <button
              onClick={resetSession}
              className="bg-slate-900 hover:bg-slate-700 text-slate-300 p-3.5 rounded-2xl border border-slate-700 transition"
              title="Reset Timer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Acoustic Chime Player */}
          <div className="text-xs text-slate-400 flex items-center space-x-3 z-10 pt-2">
            <span>Acoustic Session Bell:</span>
            <button
              onClick={playFocusChime}
              className="text-amber-400 hover:text-amber-300 font-semibold underline text-xs flex items-center space-x-1"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Ring 528Hz Solfeggio Chime</span>
            </button>
          </div>

        </div>

        {/* Right 4 Cols: AI Distraction Monitor & Live Video */}
        <div className="lg:col-span-4 space-y-5">
          
          {/* AI Guardian Camera Box */}
          <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-white font-bold text-sm">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <span>AI Focus Guardian</span>
              </div>
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                cameraActive 
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' 
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}>
                {cameraActive ? (isSimulatedFeed ? '● Demo Stream Active' : '● Live Camera Active') : 'Offline'}
              </span>
            </div>

            {/* Camera Video Frame with Overlay Canvas */}
            <div className="relative bg-slate-950 rounded-2xl border border-slate-700 overflow-hidden h-48 flex items-center justify-center">
              {/* Actual Video Element */}
              <video
                ref={(el) => {
                  videoRef.current = el;
                  if (el && mediaStreamRef.current && el.srcObject !== mediaStreamRef.current) {
                    el.srcObject = mediaStreamRef.current;
                    el.play().catch(() => {});
                  }
                }}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover transform -scale-x-100 ${cameraActive ? 'block' : 'hidden'}`}
              />

              {/* Real-time Tracking Box Canvas */}
              {cameraActive && (
                <canvas 
                  ref={overlayCanvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none transform -scale-x-100"
                />
              )}

              {/* Status Overlay Badge on Video */}
              {cameraActive && (
                <div className="absolute top-2 left-2 z-10">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border backdrop-blur-md shadow-sm ${poseBadge.color}`}>
                    {poseBadge.label}
                  </span>
                </div>
              )}

              {/* Offline State */}
              {!cameraActive && (
                <div className="flex flex-col items-center space-y-2 text-slate-400 px-4 text-center">
                  <VideoOff className="h-8 w-8 text-slate-600" />
                  <span className="text-xs font-semibold text-slate-400">Webcam tracking not active</span>
                  <p className="text-[10px] text-slate-400">
                    Connect your webcam or run simulated demo feed to activate real-time distraction alerts.
                  </p>
                </div>
              )}
            </div>

            {/* Hidden canvas for pixel centroid analysis */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Camera Controls */}
            {!cameraActive ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={startMonitoring}
                  className="py-2.5 px-3 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-bold text-xs transition shadow-md flex items-center justify-center space-x-1.5"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Connect Webcam</span>
                </button>
                <button
                  onClick={startSimulatedFeed}
                  className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-md flex items-center justify-center space-x-1.5"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Demo Stream</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={stopAllMedia}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition"
                >
                  Stop Camera Guardian
                </button>
                {!isSimulatedFeed && (
                  <button
                    onClick={startSimulatedFeed}
                    className="py-2 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-xs font-semibold border border-indigo-500/30 transition"
                  >
                    Switch to Demo
                  </button>
                )}
              </div>
            )}

            {/* Live Testing Controls (Allow instant testing of distraction alerts) */}
            {cameraActive && (
              <div className="bg-slate-900/90 p-3 rounded-2xl border border-slate-800 space-y-2">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">
                  Interactive Alert Tester:
                </span>
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold">
                  <button
                    onClick={() => {
                      simulatedPoseRef.current = 'turned';
                      triggerDistraction("Simulated: Head turned away from screen!");
                    }}
                    className="p-1.5 bg-slate-800 hover:bg-amber-500/20 text-amber-300 rounded-lg border border-slate-700 hover:border-amber-500/40 transition text-center"
                  >
                    Turn Head
                  </button>
                  <button
                    onClick={() => {
                      simulatedPoseRef.current = 'absent';
                      triggerDistraction("Simulated: Student left desk frame!");
                    }}
                    className="p-1.5 bg-slate-800 hover:bg-rose-500/20 text-rose-300 rounded-lg border border-slate-700 hover:border-rose-500/40 transition text-center"
                  >
                    Leave Desk
                  </button>
                  <button
                    onClick={() => {
                      simulatedPoseRef.current = 'speaking';
                      triggerDistraction("Simulated: Speech / talking detected!");
                    }}
                    className="p-1.5 bg-slate-800 hover:bg-indigo-500/20 text-indigo-300 rounded-lg border border-slate-700 hover:border-indigo-500/40 transition text-center"
                  >
                    Talking
                  </button>
                </div>
                <button
                  onClick={() => {
                    simulatedPoseRef.current = 'centered';
                    clearDistraction();
                  }}
                  className="w-full py-1 text-[10px] text-emerald-400 font-bold bg-emerald-500/10 hover:bg-emerald-500/20 rounded-lg border border-emerald-500/20 transition"
                >
                  Reset To Centered & Focused
                </button>
              </div>
            )}

            {/* Focus Efficiency Score */}
            <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold">Focus Efficiency:</span>
                <span className="font-extrabold text-emerald-400 font-mono text-sm">
                  {efficiencyScore}%
                </span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${efficiencyScore}%` }}
                />
              </div>
            </div>

            {/* Distraction Counter */}
            <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400 font-bold">Distraction Interruptions:</span>
              <span className={`font-mono font-extrabold text-sm px-2 py-0.5 rounded ${
                distractionCount === 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}>
                {distractionCount}
              </span>
            </div>

            {/* Distraction History Log */}
            {distractionHistory.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                  Incident Log:
                </span>
                <div className="space-y-1 max-h-24 overflow-y-auto text-[11px]">
                  {distractionHistory.map((d, i) => (
                    <div key={i} className="bg-slate-950 p-1.5 rounded-lg border border-slate-800 text-rose-300 flex items-center justify-between">
                      <span className="truncate">{d.reason}</span>
                      <span className="text-slate-400 font-mono text-[9px] shrink-0 ml-1">{d.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
