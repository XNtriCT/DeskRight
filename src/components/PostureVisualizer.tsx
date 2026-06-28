/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from 'react';
import { Camera, CameraOff, RefreshCw, CheckCircle2, Shield, Activity, Sparkles, Tv } from 'lucide-react';
import { PostureMetrics, CalibrationData, PostureSettings } from '../types';

interface PostureVisualizerProps {
  isSimulating: boolean;
  setIsSimulating: (sim: boolean) => void;
  simulationMetrics: PostureMetrics;
  metrics: PostureMetrics;
  setMetrics: React.Dispatch<React.SetStateAction<PostureMetrics>>;
  calibration: CalibrationData;
  setCalibration: (cal: CalibrationData) => void;
  settings: PostureSettings;
  isCameraActive: boolean;
  setIsCameraActive: (active: boolean) => void;
  lastTypeTimeRef: React.RefObject<number>;
}

export default function PostureVisualizer({
  isSimulating,
  setIsSimulating,
  simulationMetrics,
  metrics,
  setMetrics,
  calibration,
  setCalibration,
  settings,
  isCameraActive,
  setIsCameraActive,
  lastTypeTimeRef,
}: PostureVisualizerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  
  const [loadingMediaPipe, setLoadingMediaPipe] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibrationCountdown, setCalibrationCountdown] = useState<number | null>(null);

  const activeMetrics = isSimulating ? simulationMetrics : metrics;
  
  // MediaPipe references
  const poseRef = useRef<any>(null);
  const cameraInstanceRef = useRef<any>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Sync references to bypass MediaPipe callback closures
  const calibrationRef = useRef(calibration);
  const settingsRef = useRef(settings);
  const calibrationCountdownRef = useRef(calibrationCountdown);

  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    calibrationCountdownRef.current = calibrationCountdown;
  }, [calibrationCountdown]);

  const togglePictureInPicture = async () => {
    try {
      const video = hiddenVideoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;

      if ((document as any).pictureInPictureElement) {
        await (document as any).exitPictureInPicture();
      } else {
        const stream = (canvas as any).captureStream 
          ? (canvas as any).captureStream(30) 
          : (canvas as any).mozCaptureStream 
            ? (canvas as any).mozCaptureStream(30) 
            : null;
        
        if (!stream) {
          alert("Your browser does not support canvas video streaming to Picture-in-Picture.");
          return;
        }

        video.srcObject = stream;
        video.onloadedmetadata = async () => {
          try {
            await video.play();
            await (video as any).requestPictureInPicture();
          } catch (err) {
            console.error("PiP error on play/request:", err);
          }
        };
      }
    } catch (error) {
      console.error("Picture-in-Picture failed:", error);
    }
  };

  // Hologram logic removed for premium performance and camera-focused dashboard.

  // 2. Initialize MediaPipe Pose and Camera Stream
  useEffect(() => {
    if (isCameraActive && !isSimulating) {
      setLoadingMediaPipe(true);
      setCameraError(null);
      startCameraAndMediaPipe();
    } else {
      stopCameraAndMediaPipe();
    }

    return () => {
      stopCameraAndMediaPipe();
    };
  }, [isCameraActive, isSimulating]);

  const startCameraAndMediaPipe = async () => {
    try {
      // 1. Get browser media stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
      localStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(err => console.log("Video play interrupted", err));
        };
      }

      // 2. Load window-scoped MediaPipe Pose library
      const MediaPipePose = (window as any).Pose;
      if (!MediaPipePose) {
        throw new Error('MediaPipe Pose library did not load correctly from CDN. Please refresh.');
      }

      // Create Pose Instance
      const pose = new MediaPipePose({
        locateFile: (file: string) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
        },
      });

      pose.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        enableSegmentation: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      pose.onResults(onPoseResults);
      poseRef.current = pose;

      // 3. Setup Camera utils loop
      const MediaPipeCamera = (window as any).Camera;
      if (MediaPipeCamera && videoRef.current) {
        const cameraInstance = new MediaPipeCamera(videoRef.current, {
          onFrame: async () => {
            if (videoRef.current && isCameraActive && !isSimulating) {
              await pose.send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480,
        });
        cameraInstance.start();
        cameraInstanceRef.current = cameraInstance;
      } else {
        // Fallback frame processing loop if Camera utils fails
        let frameActive = true;
        const processFrame = async () => {
          if (!frameActive || !isCameraActive || isSimulating) return;
          if (videoRef.current && videoRef.current.readyState === 4) {
            try {
              await pose.send({ image: videoRef.current });
            } catch (e) {}
          }
          requestAnimationFrame(processFrame);
        };
        processFrame();
      }

      setLoadingMediaPipe(false);
    } catch (err: any) {
      console.error('Camera or MediaPipe initialization failed:', err);
      setCameraError(err.message || 'Unable to access webcam. Please check permissions.');
      setLoadingMediaPipe(false);
      setIsCameraActive(false);
    }
  };

  const stopCameraAndMediaPipe = () => {
    try {
      if (cameraInstanceRef.current) {
        cameraInstanceRef.current.stop();
        cameraInstanceRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      if (poseRef.current) {
        poseRef.current.close();
        poseRef.current = null;
      }
    } catch (e) {
      console.log('Error stopping camera/mediapipe:', e);
    }
  };

  // 3. Process MediaPipe Pose skeletal coordinates
  const onPoseResults = (results: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear and draw video frame
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (results.image) {
      ctx.save();
      // Mirror video for natural look
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    if (!results.poseLandmarks) return;

    const landmarks = results.poseLandmarks;

    // Draw skeletal landmarks to canvas
    drawSkeletalOverlay(ctx, landmarks, canvas.width, canvas.height);

    // Retrieve Key Landmarks
    const nose = landmarks[0];
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftEar = landmarks[7];
    const rightEar = landmarks[8];

    // Verify landmarks visibility
    const requiredLandmarks = [nose, leftShoulder, rightShoulder];
    const allVisible = requiredLandmarks.every(lm => lm && (lm.visibility || 1) > 0.45);

    if (!allVisible) return;

    // Calculations
    const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
    const shoulderDistance = Math.abs(leftShoulder.x - rightShoulder.x);
    const headToShoulderDist = shoulderY - nose.y;

    // Handle ongoing Calibration countdown (reading from Ref)
    if (calibrationCountdownRef.current !== null) {
      // Countdown triggered; wait for countdown completion before writing reference
      return;
    }

    // Evaluate posture if calibrated (reading from Ref)
    if (calibrationRef.current.isValid) {
      // 1. Slouch Deviation (Nose dropping relative to shoulder height reference)
      // Introducing a 12% posture reference buffer margin
      const slouchBuffer = 0.12;
      const currentRatio = headToShoulderDist / calibrationRef.current.headToShoulderDist;
      let slouchScore = 0;
      const slouchDeviation = 1 - currentRatio;
      if (slouchDeviation > slouchBuffer) {
        // Exceeded the buffer! Scale it past the buffer.
        const exceededSlouch = (slouchDeviation - slouchBuffer) / (1 - slouchBuffer);
        slouchScore = exceededSlouch * 150 * (settingsRef.current.sensitivity * 0.8);
      }
      slouchScore = Math.max(0, Math.min(100, slouchScore));

      // 2. Lateral tilt (shoulder-to-shoulder tilt)
      const currentAngle = Math.abs(leftShoulder.y - rightShoulder.y) / shoulderDistance;
      let tiltScore = 0;
      // Introducing a 12% lateral tilt buffer (0.08 deviation)
      const tiltBuffer = 0.08;
      if (currentAngle > tiltBuffer) {
        const exceededTilt = currentAngle - tiltBuffer;
        tiltScore = exceededTilt * 300 * (settingsRef.current.sensitivity * 0.8);
      }
      tiltScore = Math.max(0, Math.min(100, tiltScore));

      // 3. Neck Slump / tech neck (shoulder compression width ratio + ear-to-nose)
      const currentWidthRatio = shoulderDistance / calibrationRef.current.shoulderDistance;
      let neckSlumpScore = 0;
      
      // Introducing a 12% width compression buffer (0.12)
      const widthBuffer = 0.12;
      const widthDeviation = 1 - currentWidthRatio;
      if (widthDeviation > widthBuffer) {
        const exceededWidth = (widthDeviation - widthBuffer) / (1 - widthBuffer);
        neckSlumpScore = exceededWidth * 200 * (settingsRef.current.sensitivity * 0.8);
      }
      
      // Nose dropping below calibrated reference nose position with a 12% head-to-shoulder distance buffer
      const noseYBuffer = 0.12 * calibrationRef.current.headToShoulderDist;
      const noseYDeviation = nose.y - calibrationRef.current.noseY;
      if (noseYDeviation > noseYBuffer) {
        const exceededNoseY = noseYDeviation - noseYBuffer;
        neckSlumpScore += exceededNoseY * 180 * (settingsRef.current.sensitivity * 0.8);
      }
      neckSlumpScore = Math.max(0, Math.min(100, neckSlumpScore));

      // Smart Typing Mode: selectively suppress neck alerts during typing activity
      if (settingsRef.current.muteNeckAlertsWhileTyping) {
        const isTypingActive = (Date.now() - lastTypeTimeRef.current) < 4500;
        const isBackground = document.visibilityState === 'hidden' || !document.hasFocus();
        
        if (isTypingActive) {
          // Completely mute neck slump warnings when typing in active window
          neckSlumpScore = 0;
        } else if (isBackground) {
          // Relax the threshold when working/typing in other windows to avoid minor false alerts
          neckSlumpScore = neckSlumpScore * 0.4;
        }
      }

      // Check if ears are visible to measure head rotation for multiple monitors
      let isSideMonitorActive = false;
      if (leftEar && rightEar && (leftEar.visibility || 1) > 0.35 && (rightEar.visibility || 1) > 0.35) {
        const leftDist = Math.abs(nose.x - leftEar.x);
        const rightDist = Math.abs(nose.x - rightEar.x);
        const maxDist = Math.max(leftDist, rightDist);
        const minDist = Math.min(leftDist, rightDist);
        const headTurnRatio = minDist / Math.max(0.01, maxDist);

        // If headTurnRatio is below 0.52, the user's head is turned left or right
        const isHeadTurned = headTurnRatio < 0.52;

        // But we must still detect if they are slumped down (falling asleep)
        // Nose dropping below calibrated reference nose position
        const isHeadSlumped = (nose.y - calibrationRef.current.noseY) > 0.055 || currentRatio < 0.72;

        if (isHeadTurned && !isHeadSlumped) {
          isSideMonitorActive = true;
        }
      }

      // Waive off warnings if side monitor view is active (not slumped)
      if (isSideMonitorActive) {
        slouchScore = 0;
        tiltScore = 0;
        neckSlumpScore = 0;
      }

      // Combine Overall
      const overallDeviation = Math.max(slouchScore, tiltScore, neckSlumpScore);

      setMetrics({
        slouchScore,
        tiltScore,
        neckSlumpScore,
        overallDeviation,
        isSideMonitorActive,
      });
    }
  };

  const drawSkeletalOverlay = (ctx: CanvasRenderingContext2D, landmarks: any, width: number, height: number) => {
    // Draw landmarks with translucent futuristic style
    ctx.lineWidth = 3;
    ctx.strokeStyle = activeMetrics.isSideMonitorActive ? '#06b6d4' : activeMetrics.overallDeviation > 15 ? '#f59e0b' : '#10b981';
    ctx.fillStyle = '#ffffff';

    // Helper to mirror coordinate
    const getCoords = (lm: any) => {
      return {
        x: (1 - lm.x) * width, // Mirroring
        y: lm.y * height,
      };
    };

    const nose = getCoords(landmarks[0]);
    const leftShoulder = getCoords(landmarks[11]);
    const rightShoulder = getCoords(landmarks[12]);
    const leftEar = getCoords(landmarks[7]);
    const rightEar = getCoords(landmarks[8]);

    // Draw shoulder line
    ctx.beginPath();
    ctx.moveTo(leftShoulder.x, leftShoulder.y);
    ctx.lineTo(rightShoulder.x, rightShoulder.y);
    ctx.stroke();

    // Draw lines shoulders to nose
    const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
    const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;

    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(shoulderMidX, shoulderMidY);
    ctx.lineTo(nose.x, nose.y);
    ctx.stroke();

    // Ear lines to check lateral translation
    ctx.beginPath();
    ctx.moveTo(leftEar.x, leftEar.y);
    ctx.lineTo(rightEar.x, rightEar.y);
    ctx.stroke();

    // Draw joints
    const points = [nose, leftShoulder, rightShoulder, leftEar, rightEar];
    points.forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = activeMetrics.isSideMonitorActive ? '#06b6d4' : activeMetrics.overallDeviation > 15 ? '#f59e0b' : '#06b6d4';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    });
  };

  // 4. Perform Pose Calibration Sequence
  const triggerCalibration = () => {
    if (!isCameraActive) {
      setIsCameraActive(true);
    }
    
    setCalibrationCountdown(3);
    setCameraError(null);
  };

  // Calibration Countdown Timer
  useEffect(() => {
    if (calibrationCountdown === null) return;

    if (calibrationCountdown > 0) {
      const timer = setTimeout(() => {
        setCalibrationCountdown(calibrationCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }

    // Timer completed! Read immediate frame
    performImmediateCalibrationReading();
    setCalibrationCountdown(null);
  }, [calibrationCountdown]);

  const performImmediateCalibrationReading = () => {
    // If not simulating, we pull coordinates from MediaPipe or use a reliable standard baseline
    if (!isCameraActive) {
      // Simulate standard calibration baseline
      setCalibration({
        isValid: true,
        shoulderY: 0.55,
        noseY: 0.35,
        shoulderDistance: 0.28,
        headToShoulderDist: 0.2,
      });
      // Reset metrics
      setMetrics({ slouchScore: 0, tiltScore: 0, neckSlumpScore: 0, overallDeviation: 0 });
      return;
    }

    // Real MediaPipe Calibration
    // Since pose is streaming, we can capture the current state of poseRef calculations
    // For immediate results, we do a baseline check:
    if (poseRef.current && videoRef.current) {
      // Set baseline from current coordinates. Since coordinates are evaluated live,
      // we flag the state to capture next active landmarks frame.
      const handleNextFrameCalibration = (results: any) => {
        if (results.poseLandmarks) {
          const lms = results.poseLandmarks;
          const nose = lms[0];
          const leftShoulder = lms[11];
          const rightShoulder = lms[12];

          if (nose && leftShoulder && rightShoulder) {
            const shY = (leftShoulder.y + rightShoulder.y) / 2;
            const shDist = Math.abs(leftShoulder.x - rightShoulder.x);
            const headDist = shY - nose.y;

            setCalibration({
              isValid: true,
              shoulderY: shY,
              noseY: nose.y,
              shoulderDistance: shDist,
              headToShoulderDist: headDist,
            });

            // Reset current live deviations
            setMetrics({ slouchScore: 0, tiltScore: 0, neckSlumpScore: 0, overallDeviation: 0 });
            
            // Clean up temporary event hook
            poseRef.current.onResults(onPoseResults);
          }
        }
      };

      // Temporarily intercept next results to write baseline
      poseRef.current.onResults((results: any) => {
        handleNextFrameCalibration(results);
      });
    } else {
      // Fallback
      setCalibration({
        isValid: true,
        shoulderY: 0.55,
        noseY: 0.35,
        shoulderDistance: 0.28,
        headToShoulderDist: 0.2,
      });
    }
  };

  return (
    <div className="flex flex-col space-y-4">
      {/* Visualizer Shell - Premium Glass Card Theme */}
      <div className="premium-card overflow-hidden relative">
        
        {/* Navigation / Control Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-slate-950/40 backdrop-blur-md">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
              <Camera size={16} className="stroke-[2.5]" />
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-slate-200">
              Posture Calibration Feed
            </span>
          </div>

          <div className="flex items-center space-x-2 text-[9px] font-black tracking-widest text-slate-400 font-mono uppercase bg-slate-900/60 px-3 py-1 rounded-lg border border-slate-800/40">
            <span className={`w-2.5 h-2.5 rounded-full ${isSimulating ? 'bg-indigo-400 animate-pulse' : isCameraActive ? 'bg-amber-500 animate-pulse' : 'bg-slate-700'}`} />
            <span>
              {isSimulating ? 'SIMULATOR ON' : isCameraActive ? 'WEBCAM ACTIVE' : 'WEBCAM STANDBY'}
            </span>
          </div>
        </div>

        {/* Display Container */}
        <div className="relative w-full aspect-[4/3] max-h-[380px] bg-slate-950 flex items-center justify-center overflow-hidden">
          
          {/* Real Camera Canvas */}
          <div className="w-full h-full relative">
            {/* Invisible video element to feed MediaPipe */}
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                opacity: 0,
                pointerEvents: 'none',
                left: '-9999px',
                top: '-9999px'
              }}
              width={640}
              height={480}
            />

            {/* Render canvas with overlaid skeleton lines */}
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              className="w-full h-full object-cover rounded-none"
            />

            {/* Standby screen when camera is disabled */}
            {(!isCameraActive || isSimulating) && (
              <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center text-center p-6 animate-fadeIn">
                <CameraOff className="text-slate-600 mb-3" size={38} />
                <h4 className="font-display font-black text-slate-100 uppercase tracking-tight text-lg">Camera Feed Standby</h4>
                <p className="text-xs text-slate-400 max-w-xs mt-2 font-bold uppercase tracking-wide leading-relaxed">
                  Webcam capture is paused. Activate "Real Camera" or disable Posture Simulator to view live video pose-landmarks tracking.
                </p>
                <button
                  onClick={() => {
                    setIsCameraActive(true);
                    setIsSimulating(false);
                  }}
                  className="mt-5 px-5 py-2.5 btn-3d-primary"
                >
                  Activate Webcam
                </button>
              </div>
            )}

            {/* MediaPipe Loading overlay */}
            {loadingMediaPipe && (
              <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center text-center">
                <RefreshCw className="text-amber-500 animate-spin mb-3" size={32} />
                <span className="text-xs font-black tracking-widest text-amber-500 uppercase">
                  Booting MediaPipe Neural Engine...
                </span>
                <span className="text-[10px] text-slate-500 font-bold uppercase mt-1">Loading AI weights from jsDelivr Edge CDN</span>
              </div>
            )}

            {/* Camera Access Error Screen */}
            {cameraError && (
              <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center text-center p-6">
                <Shield className="text-rose-500 mb-3" size={36} />
                <h4 className="font-display font-black text-rose-500 uppercase">Webcam Inaccessible</h4>
                <p className="text-xs text-slate-400 max-w-xs mt-1 font-bold uppercase leading-relaxed">
                  {cameraError}
                </p>
                <button
                  onClick={startCameraAndMediaPipe}
                  className="mt-5 px-4 py-2 btn-3d-danger text-xs"
                >
                  Retry Device Connection
                </button>
              </div>
            )}
          </div>

          {/* Interactive Calibration Timer overlay */}
          {calibrationCountdown !== null && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center text-center z-20">
              <Sparkles className="text-amber-500 animate-bounce mb-3" size={32} />
              <span className="text-xs font-black tracking-widest text-slate-300 uppercase mb-2">
                Sit upright in a natural position!
              </span>
              <div className="text-6xl font-display font-black text-amber-500 animate-ping">
                {calibrationCountdown}
              </div>
              <span className="text-xs text-slate-500 font-bold uppercase mt-4">Calibrating reference landmarks in {calibrationCountdown}s</span>
            </div>
          )}
        </div>

        {/* Calibration Toolbar footer */}
        <div className="p-5 border-t border-slate-800/80 bg-slate-950/60 backdrop-blur-md flex flex-wrap gap-4 items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className={`w-3 h-3 rounded-full ${calibration.isValid ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-rose-500 shadow-[0_0_10px_#f43f5e]'}`} />
            <div>
              <div className="text-xs font-black uppercase tracking-tight text-slate-100">
                {calibration.isValid ? 'Posture Reference Calibrated' : 'Reference Uncalibrated'}
              </div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                {calibration.isValid ? 'Real-time comparisons are operational' : 'Calibrate to start posture monitoring'}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={togglePictureInPicture}
              title="Launch always-on-top Desk HUD window"
              className="px-5 py-2.5 btn-3d-secondary text-xs flex items-center space-x-2"
            >
              <Tv size={13} className="stroke-[3]" />
              <span>Desk HUD</span>
            </button>

            <button
              onClick={triggerCalibration}
              className="px-5 py-2.5 btn-3d-primary text-xs flex items-center space-x-2"
            >
              <RefreshCw size={13} className={`stroke-[3] ${calibrationCountdown !== null ? 'animate-spin' : ''}`} />
              <span>Calibrate Now</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hidden video element for Picture-in-Picture canvas streaming */}
      <video 
        ref={hiddenVideoRef} 
        muted 
        playsInline 
        style={{ 
          position: 'absolute', 
          width: '1px', 
          height: '1px', 
          opacity: 0, 
          pointerEvents: 'none', 
          left: '-10px', 
          top: '-10px' 
        }} 
      />
    </div>
  );
}
