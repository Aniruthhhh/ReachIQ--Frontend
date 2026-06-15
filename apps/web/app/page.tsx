'use client';

import { useRef, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/neon-button';
import { Zap } from 'lucide-react';

// Configuration
const SPOTLIGHT_R = 260;

const OPPORTUNITY_SIGNALS = [
  'DISCOVER',
  'PREDICT',
  'ACTIVATE',
  'OPTIMIZE',
  'PURCHASE INTENT',
  'CUSTOMER SIGNALS',
  'NEXT BEST ACTION',
  'REVENUE OPPORTUNITY'
];

export default function App() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [introStage, setIntroStage] = useState<'playing' | 'fading' | 'complete'>('playing');
  const introStageRef = useRef<'playing' | 'fading' | 'complete'>('playing');
  
  const [transitionState, setTransitionState] = useState<'idle' | 'phase1' | 'phase2' | 'phase3' | 'phase4'>('idle');
  const transitionStateRef = useRef<'idle' | 'phase1' | 'phase2' | 'phase3' | 'phase4'>('idle');
  
  // Mouse coordinates state
  const mouse = useRef({ x: 0, y: 0 });
  const smooth = useRef({ x: 0, y: 0 });
  const isMouseActive = useRef(false);
  const lastActive = useRef(0);
  const activationLevel = useRef(0); // Track activation charge level (0 dormant to 1 full power)
  
  // Element Refs
  const globalLightedRef = useRef<HTMLDivElement>(null); // Global ambient crossfade layer
  const glowRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null); // Ambient reactor purple halo
  const capabilitiesRef = useRef<HTMLDivElement>(null); // Holographic capability reveals
  const particlesRef = useRef<HTMLDivElement>(null); // GPU accelerated particle container
  const labelsRef = useRef<HTMLDivElement>(null); // HUD architecture labels container
  
  // Hover Ripple & Proximity Refs
  const rippleRing1Ref = useRef<HTMLDivElement>(null);
  const rippleRing2Ref = useRef<HTMLDivElement>(null);
  const rippleRing3Ref = useRef<HTMLDivElement>(null);
  const coreGlowRef = useRef<HTMLDivElement>(null);
  
  const reactorContainerRef = useRef<HTMLDivElement>(null);
  const parallax = useRef({ x: 0, y: 0 });
  
  // Keep track of requestAnimationFrame ID
  const rafId = useRef<number>(0);
  const safetyTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize mouse position
  useEffect(() => {
    mouse.current = { x: window.innerWidth * 0.50, y: window.innerHeight / 2 };
    smooth.current = { x: window.innerWidth * 0.50, y: window.innerHeight / 2 };
  }, []);

  // Set loading duration (extremely fast)
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
      lastActive.current = Date.now();
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Safety timer to auto-complete video/intro state within 8 seconds if autoplay is blocked
  useEffect(() => {
    if (!isLoading && introStage === 'playing') {
      safetyTimerRef.current = setTimeout(() => {
        if (introStageRef.current === 'playing') {
          setIntroStage('fading');
          introStageRef.current = 'fading';
          setTimeout(() => {
            setIntroStage('complete');
            introStageRef.current = 'complete';
          }, 600);
        }
      }, 8000); // 8s fallback if blocked
      return () => {
        if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      };
    }
  }, [isLoading, introStage]);

  // Mouse move & interaction handler registered immediately on mount
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      lastActive.current = Date.now();
      isMouseActive.current = true;
    };

    const handleMouseDown = () => {
      lastActive.current = Date.now();
      isMouseActive.current = true;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        mouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        lastActive.current = Date.now();
        isMouseActive.current = true;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        mouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        lastActive.current = Date.now();
        isMouseActive.current = true;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchstart', handleTouchStart);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchstart', handleTouchStart);
    };
  }, []);

  const handleReactorClick = () => {
    if (introStageRef.current !== 'complete') return;
    router.push('/dashboard');
  };

  // RequestAnimationFrame animation loop
  useEffect(() => {
    if (isLoading) return;

    const loop = () => {
      const now = Date.now();
      const reactorX = window.innerWidth * 0.50;
      const triggerX = window.innerWidth * 0.50;
      const centerY = window.innerHeight / 2;

      let targetX = mouse.current.x;
      let targetY = mouse.current.y;

      // Auto-scan if mouse is inactive/idle for more than 4 seconds
      if (!isMouseActive.current || (now - lastActive.current > 4000)) {
        isMouseActive.current = false;
        const time = now * 0.0006; // Ambient speed
        // Oval scanning orbit around the reactor
        targetX = reactorX + Math.cos(time) * 200;
        targetY = centerY + Math.sin(time * 1.4) * 140;
      }

      // Raw distance for magnetic pull
      const rawDx = targetX - reactorX;
      const rawDy = targetY - centerY;
      const rawDist = Math.sqrt(rawDx * rawDx + rawDy * rawDy);

      // Magnetic pull to center
      if (rawDist < 200 && transitionStateRef.current === 'idle') {
        const pullStrength = (200 - rawDist) / 200; // 0 at 200px, 1 at 0px
        targetX += (reactorX - targetX) * pullStrength * 0.4;
        targetY += (centerY - targetY) * pullStrength * 0.4;
      }

      // Smooth mouse interpolation (Lerp: 0.18 coefficient for responsive tracking)
      smooth.current.x += (targetX - smooth.current.x) * 0.18;
      smooth.current.y += (targetY - smooth.current.y) * 0.18;

      // Distance from trigger center (50% horizontal, 50% vertical)
      const dx = smooth.current.x - triggerX;
      const dy = smooth.current.y - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // --- Mouse Parallax Shift (Subtle physical depth, max 7px) ---
      const normX = (smooth.current.x - reactorX) / (window.innerWidth / 2 || 1);
      const normY = (smooth.current.y - centerY) / (window.innerHeight / 2 || 1);
      const targetParallaxX = normX * 7;
      const targetParallaxY = normY * 7;
      
      parallax.current.x += (targetParallaxX - parallax.current.x) * 0.15;
      parallax.current.y += (targetParallaxY - parallax.current.y) * 0.15;

      if (reactorContainerRef.current) {
        reactorContainerRef.current.style.transform = `translate(calc(-50% + ${parallax.current.x}px), calc(-50% + ${parallax.current.y}px)) scale(1.01)`;
      }

      // 1. Update Spotlight Glowing Energy Gradient Mask (soft cursor-following ambient glow)
      if (glowRef.current) {
        glowRef.current.style.background = `radial-gradient(circle ${SPOTLIGHT_R}px at ${smooth.current.x}px ${smooth.current.y}px, rgba(139,92,246,0.3) 0%, rgba(139,92,246,0.15) 40%, transparent 100%)`;
      }

      // 2. Update subtle outline ring position
      if (ringRef.current) {
        ringRef.current.style.left = `${smooth.current.x}px`;
        ringRef.current.style.top = `${smooth.current.y}px`;
      }

      // --- Hover Proximity Interactions (Direct DOM calculations) ---
      // Smooth activation ramp: starts at dist < 420px, scales to 1.0 when over the reactor core
      // Powered down dormant state by default (only user cursor triggers activation)
      // Interaction is disabled until the intro sequence is complete
      let targetActivation = 0;
      if (transitionStateRef.current !== 'idle') {
        // Overdrive energy during transition
        targetActivation = 1.8;
      } else {
        targetActivation = isMouseActive.current && introStageRef.current === 'complete' && rawDist < 420 ? (rawDist < 150 ? 1 : Math.max(0, Math.min(1, (420 - rawDist) / 270))) : 0;
      }
      
      activationLevel.current += (targetActivation - activationLevel.current) * (transitionStateRef.current !== 'idle' ? 0.3 : 0.16); // Faster lerp during overdrive

      // 1. Update Spotlight Glowing Energy Gradient Mask opacity
      if (glowRef.current) {
        glowRef.current.style.opacity = `${activationLevel.current}`;
      }

      // 2. Update HUD labels container opacity
      if (labelsRef.current) {
        labelsRef.current.style.opacity = `${activationLevel.current}`;
      }

      // 3. Update global background ambient crossfade layer (Layer 1.5) with center-outward radial propagation mask
      if (globalLightedRef.current) {
        const a = activationLevel.current;
        globalLightedRef.current.style.opacity = `${a}`;
        
        let radius = 0;
        let feather = 40;
        if (a > 0.05) {
          if (a <= 0.25) {
            // Stage 1 & 2: Center logo & core glow
            const t = (a - 0.05) / 0.20;
            radius = t * 90;
            feather = 20 + t * 30;
          } else if (a <= 0.50) {
            // Stage 3: Core glow to Inner ring
            const t = (a - 0.25) / 0.25;
            radius = 90 + t * 70;
            feather = 50;
          } else if (a <= 0.70) {
            // Stage 4: Inner ring to Middle ring
            const t = (a - 0.50) / 0.20;
            radius = 160 + t * 90;
            feather = 50 + t * 20;
          } else if (a <= 0.90) {
            // Stage 5: Middle ring to Outer rings
            const t = (a - 0.70) / 0.20;
            radius = 250 + t * 150;
            feather = 70 + t * 30;
          } else {
            // Stage 6: Outer rings to full viewport power
            const t = (a - 0.90) / 0.10;
            radius = 400 + t * 5600; // Expand up to 6000px to fully clear screen corners
            feather = 100 + t * 1400; // Scale feather for a smooth fade out
          }
        }
        
        if (a > 0.95) {
          globalLightedRef.current.style.webkitMaskImage = 'none';
          globalLightedRef.current.style.maskImage = 'none';
        } else {
          const maskStr = `radial-gradient(circle ${radius}px at 50% 50%, black 0%, rgba(0,0,0,0.85) ${Math.max(0, radius - feather)}px, transparent ${radius}px)`;
          globalLightedRef.current.style.webkitMaskImage = maskStr;
          globalLightedRef.current.style.maskImage = maskStr;
        }
      }

      // 4. Update Ambient Energy Halo opacity (base opacity 0.22 visible in dormant state, scaling to 0.65)
      if (haloRef.current) {
        haloRef.current.style.opacity = `${0.22 + activationLevel.current * 0.43}`;
      }

      // 5. Compute slow idle rotation angles (outer clockwise, inner counter-clockwise)
      const outerRotate = (now * 0.002) % 360;
      const innerRotate = -(now * 0.002) % 360;

      // 6. Compute continuous scanning pulse (every 4.5s, duration 2.5s)
      const pulsePeriod = 4500;
      const pulseDuration = 2500;
      const pulseTime = now % pulsePeriod;
      
      let corePulse = 0;
      let ring1Pulse = 0;
      let ring2Pulse = 0;
      let ring3Pulse = 0;
      
      if (pulseTime < pulseDuration) {
        const p = pulseTime / pulseDuration;
        const pulseIntensity = 0.12;
        corePulse = Math.max(0, 1 - Math.abs(p - 0.15) / 0.15) * pulseIntensity;
        ring1Pulse = Math.max(0, 1 - Math.abs(p - 0.4) / 0.2) * pulseIntensity;
        ring2Pulse = Math.max(0, 1 - Math.abs(p - 0.6) / 0.2) * pulseIntensity;
        ring3Pulse = Math.max(0, 1 - Math.abs(p - 0.8) / 0.2) * pulseIntensity;
      }

      // Subtle autonomous ring ripple when activation is near zero (dormant)
      const dormantRipple = Math.max(0, Math.sin(now * 0.0005)) * 0.03 * (1 - activationLevel.current);

      // Ripple rings activation ignition opacities with base visibility for idle states
      const finalOp1 = 0.08 + Math.max(0, Math.min(1, (activationLevel.current - 0.45) / 0.25)) * 0.67 + dormantRipple; // max 0.75
      const finalOp2 = 0.06 + Math.max(0, Math.min(1, (activationLevel.current - 0.65) / 0.20)) * 0.49 + dormantRipple; // max 0.55
      const finalOp3 = 0.04 + Math.max(0, Math.min(1, (activationLevel.current - 0.80) / 0.15)) * 0.31 + dormantRipple; // max 0.35

      const opCore = Math.max(0, Math.min(1, (activationLevel.current - 0.20) / 0.30)); // Core glow

      let heartbeatPulse = 0;
      let heartbeatIntensity = dist < 200 ? Math.max(0, Math.min(1, (200 - dist) / 140)) : 0;
      heartbeatIntensity *= activationLevel.current; // sync pulse with activation

      // Very slow ambient breathing cycle (period: ~6.28s)
      const breathe = Math.sin(now * 0.001) * 0.015;

      // Heartbeat pulse components to add
      let hb1 = 0, hb2 = 0, hb3 = 0;
      if (heartbeatIntensity > 0) {
        const cycle = (now % 2500) / 2500;
        const emblemPulse = Math.max(0, 1 - Math.abs(cycle - 0.05) / 0.12);
        hb1 = Math.max(0, 1 - Math.abs(cycle - 0.22) / 0.15) * 0.3 * heartbeatIntensity;
        hb2 = Math.max(0, 1 - Math.abs(cycle - 0.38) / 0.15) * 0.3 * heartbeatIntensity;
        hb3 = Math.max(0, 1 - Math.abs(cycle - 0.54) / 0.15) * 0.3 * heartbeatIntensity;
        heartbeatPulse = emblemPulse * heartbeatIntensity;
      }

      if (rippleRing1Ref.current) {
        const op = Math.min(0.85, finalOp1 + hb1 + ring1Pulse);
        const scale = 1 + activationLevel.current * 0.08 + heartbeatPulse * 0.02 + breathe * activationLevel.current + ring1Pulse * 0.02;
        rippleRing1Ref.current.style.opacity = `${op}`;
        rippleRing1Ref.current.style.transform = `scale(${scale}) rotate(${innerRotate}deg)`;
      }
      if (rippleRing2Ref.current) {
        const op = Math.min(0.75, finalOp2 + hb2 + ring2Pulse);
        const scale = 1 + activationLevel.current * 0.08 + heartbeatPulse * 0.02 + breathe * activationLevel.current + ring2Pulse * 0.02;
        rippleRing2Ref.current.style.opacity = `${op}`;
        rippleRing2Ref.current.style.transform = `scale(${scale})`;
      }
      if (rippleRing3Ref.current) {
        const op = Math.min(0.65, finalOp3 + hb3 + ring3Pulse);
        const scale = 1 + activationLevel.current * 0.08 + heartbeatPulse * 0.02 + breathe * activationLevel.current + ring3Pulse * 0.02;
        rippleRing3Ref.current.style.opacity = `${op}`;
        rippleRing3Ref.current.style.transform = `scale(${scale}) rotate(${outerRotate}deg)`;
      }

      // Update additional core glow
      if (coreGlowRef.current) {
        const coreBreathe = Math.sin(now * 0.001) * 0.05 * activationLevel.current;
        const op = Math.min(0.95, opCore * 0.75 + heartbeatPulse * 0.25 + coreBreathe + corePulse);
        const scale = 1 + opCore * 0.22 + heartbeatPulse * 0.04 + corePulse * 0.05;
        coreGlowRef.current.style.opacity = `${op}`;
        coreGlowRef.current.style.transform = `scale(${scale})`;
      }

      // 8. Update capability reveals (orbital slow float motion)
      const opCaps = Math.max(0, Math.min(1, (activationLevel.current - 0.85) / 0.15));
      if (capabilitiesRef.current) {
        capabilitiesRef.current.style.opacity = `${opCaps * 0.6}`;
        const angle = now * 0.00008; // slow rotation speed
        const translateX = Math.cos(angle) * 6;
        const translateY = Math.sin(angle) * 6;
        capabilitiesRef.current.style.transform = `scale(${0.95 + opCaps * 0.05}) translate(${translateX}px, ${translateY}px)`;
      }

      // 9. Update GPU accelerated floating particles (base opacity 0.20 visible in dormant state, scaling to 0.65)
      if (particlesRef.current) {
        particlesRef.current.style.opacity = `${0.20 + activationLevel.current * 0.45}`;
        const angle = now * 0.00005; // slow particle rotation
        const scale = 1 + Math.sin(now * 0.001) * 0.025;
        particlesRef.current.style.transform = `scale(${scale}) rotate(${angle * 57.29}deg)`;
      }

      rafId.current = requestAnimationFrame(loop);
    };

    rafId.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId.current);
    };
  }, [isLoading]);

  return (
    <div
      className="min-h-screen bg-black text-white tracking-[-0.02em] select-none relative overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      {/* Intro Video Element */}
      {!isLoading && (
        <video
          src="/Assets/Product_animation_ReachIQ_Opport…_202606150222.mp4"
          autoPlay
          muted
          playsInline
          className={`absolute inset-0 w-full h-full object-cover z-0 pointer-events-none transition-opacity duration-1000 ${introStage === 'playing' || introStage === 'fading' ? 'opacity-100' : 'opacity-0'}`}
          onPlay={() => {
            if (safetyTimerRef.current) {
              clearTimeout(safetyTimerRef.current);
              safetyTimerRef.current = null;
            }
          }}
          onEnded={() => {
            setIntroStage('fading');
            introStageRef.current = 'fading';
            setTimeout(() => {
              setIntroStage('complete');
              introStageRef.current = 'complete';
            }, 600); // 600ms crossfade duration
          }}
          onError={() => {
            setIntroStage('complete');
            introStageRef.current = 'complete';
          }}
        />
      )}
      
      {/* Skip Intro Click Overlay */}
      {!isLoading && introStage === 'playing' && (
        <div 
          className="absolute inset-0 z-[100] cursor-pointer flex items-end justify-center pb-12 pointer-events-auto"
          onClick={() => {
            setIntroStage('fading');
            introStageRef.current = 'fading';
            setTimeout(() => {
              setIntroStage('complete');
              introStageRef.current = 'complete';
            }, 300); // Faster skip fade
          }}
        >
          <div className="font-mono text-[8px] sm:text-[9px] tracking-[0.25em] text-white/35 hover:text-white/80 transition-all duration-300 bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/10 rounded-full px-5 py-2 uppercase font-medium shadow-[0_0_20px_rgba(255,255,255,0.05)] animate-pulse">
            Click Anywhere to Skip
          </div>
        </div>
      )}
      {/* 1. Futuristic Loader Screen */}
      {isLoading && (
        <div className="fixed inset-0 bg-[#030303] z-[999] flex flex-col items-center justify-center font-mono">
          <style>{`
            @keyframes loadBar {
              0% { width: 0%; }
              100% { width: 100%; }
            }
            .loading-bar-fill {
              animation: loadBar 0.4s cubic-bezier(0.65, 0, 0.35, 1) forwards;
            }
          `}</style>
          
          <div className="relative flex flex-col items-center max-w-sm w-full px-8 text-center">
            {/* Spinning & Pulsing Logo Badge */}
            <div className="relative w-20 h-20 rounded-full overflow-hidden border border-purple-500/25 p-4 mb-8 bg-black/60 shadow-[0_0_30px_rgba(139,92,246,0.15)] flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-tr from-purple-500/30 via-transparent to-purple-500/30 animate-spin" style={{ animationDuration: '4s' }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img 
                src="/Assets/REACHIQ_LOGO.jpeg" 
                className="w-full h-full object-contain rounded-full animate-pulse mix-blend-screen" 
                alt="ReachIQ Loading" 
              />
            </div>
            
            {/* Loading text outputs */}
            <div className="w-full space-y-2.5 text-[10px] text-white/50 text-left">
              <div className="flex justify-between items-center tracking-wider font-semibold">
                <span className="text-purple-400">REACHIQ OPPORTUNITY ENGINE</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 animate-pulse font-mono">ACTIVE</span>
              </div>
              
              <div className="h-[2px] w-full bg-white/5 overflow-hidden relative rounded-full">
                <div className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-purple-600 to-purple-400 rounded-full loading-bar-fill" />
              </div>
              
              <div className="flex flex-col space-y-1 text-[8.5px] text-white/30 pt-1 font-mono uppercase tracking-[0.1em]">
                <span className="animate-pulse delay-75">// INITIALIZING DATA FOUNDATION CONSTRAINTS...</span>
                <span className="animate-pulse delay-200">// LAUNCHING INTELLIGENCE LAYERS [v1.0.8]...</span>
                <span className="animate-pulse delay-500">// SYNCING CAMPAIGN AND AUDIENCE ROUTINES...</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Hero Section */}
      <section
        className={`relative w-full overflow-hidden bg-transparent transition-opacity duration-700 ${introStage === 'playing' ? 'opacity-0' : 'opacity-100'}`}
        style={{ height: "100dvh", zIndex: 10 }}
      >
        <div 
          className="absolute inset-0 w-full h-full transition-transform ease-in" 
          style={{ 
            transformOrigin: '50% 50%', 
            transform: transitionState === 'phase2' || transitionState === 'phase3' ? 'scale(15)' : 'scale(1)',
            transitionDuration: transitionState === 'phase2' || transitionState === 'phase3' ? '0.3s' : '0s'
          }}
        >
        {/* Slow Rotating Background Grid */}
        <div 
          className="absolute top-1/2 left-[50%] -translate-x-1/2 -translate-y-1/2 w-[200vw] h-[200vw] bg-[radial-gradient(rgba(139,92,246,0.015)_1px,transparent_1px)] [background-size:48px_48px] pointer-events-none z-10 opacity-40" 
          style={{
            animation: 'rotateGrid 140s linear infinite',
            transformOrigin: 'center center'
          }}
        />

        {/* Neural Pathway Network Overlay */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.05] pointer-events-none z-10" viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
          {/* Main connection pathways to the reactor center at 50%, 50% */}
          <line x1="10" y1="18" x2="50" y2="50" stroke="#8B5CF6" strokeWidth="0.08" strokeDasharray="0.4 0.8" />
          <line x1="88" y1="22" x2="50" y2="50" stroke="#8B5CF6" strokeWidth="0.08" strokeDasharray="0.6 1.2" />
          <line x1="12" y1="82" x2="50" y2="50" stroke="#8B5CF6" strokeWidth="0.08" />
          <line x1="85" y1="78" x2="50" y2="50" stroke="#8B5CF6" strokeWidth="0.08" strokeDasharray="0.3 0.9" />
          <line x1="50" y1="8" x2="50" y2="50" stroke="#8B5CF6" strokeWidth="0.08" />
          
          {/* Intersecting secondary pathway routes */}
          <path d="M 10,18 L 32,32 L 50,50" fill="none" stroke="#8B5CF6" strokeWidth="0.05" />
          <path d="M 88,22 L 72,38 L 50,50" fill="none" stroke="#8B5CF6" strokeWidth="0.05" />
          <path d="M 12,82 L 38,68 L 50,50" fill="none" stroke="#8B5CF6" strokeWidth="0.05" />
          
          {/* Faint pulsing intelligence nodes */}
          <circle cx="32" cy="32" r="0.15" fill="#8B5CF6" className="animate-pulse" style={{ animationDuration: '3.5s' }} />
          <circle cx="72" cy="38" r="0.15" fill="#8B5CF6" className="animate-pulse" style={{ animationDuration: '4.5s' }} />
          <circle cx="38" cy="68" r="0.15" fill="#8B5CF6" className="animate-pulse" style={{ animationDuration: '5.5s' }} />
          <circle cx="10" cy="18" r="0.1" fill="#8B5CF6" />
          <circle cx="88" cy="22" r="0.1" fill="#8B5CF6" />
          <circle cx="12" cy="82" r="0.1" fill="#8B5CF6" />
        </svg>
        
        {/* Faint ambient background shadow gradients */}
        <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-black via-black/80 to-transparent pointer-events-none z-20" />
        <div className="absolute bottom-0 left-0 right-0 h-64 bg-gradient-to-t from-black via-black/80 to-transparent pointer-events-none z-20" />

        {/* Atmospheric Volumetric Purple Glow / Fog */}
        <div className="absolute top-1/2 left-[50%] -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.08)_0%,rgba(139,92,246,0.02)_50%,transparent_80%)] pointer-events-none z-25 blur-2xl" />
        <div className="absolute top-1/2 left-[50%] -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.12)_0%,rgba(139,92,246,0.04)_40%,transparent_70%)] pointer-events-none z-25 blur-xl animate-pulse-glow" style={{ animationDuration: '8s' }} />

        {/* ----------------- LAYER 1: BASE LAYER (CLOSED ENGINE) ----------------- */}
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/Assets/unlighted.jpeg"
            className="w-full h-full object-cover object-[50%_50%] animate-hero-zoom select-none pointer-events-none"
            style={{ filter: 'brightness(1.22)' }}
            alt="Dormant Opportunity Engine"
          />
        </div>

        {/* ----------------- LAYER 1.5: GLOBAL AMBIENT LIGHTED LAYER ----------------- */}
        {/* Revealed globally from center-outward as cursor approaches */}
        <div 
          className="absolute inset-0 z-20 pointer-events-none overflow-hidden"
        >
          <div className="absolute inset-0 overflow-hidden">
            <div 
              ref={globalLightedRef}
              className="absolute inset-0 overflow-hidden"
              style={{ opacity: 0 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/Assets/lighted.jpeg"
                className="w-full h-full object-cover object-[50%_50%] animate-hero-zoom select-none pointer-events-none"
                alt="Activated Opportunity Engine Ambient"
              />
            </div>
          </div>
        </div>

        {/* ----------------- LAYER 2: HUD ARCHITECTURE LABELS LAYER ----------------- */}
        {/* Dim labels fade in globally when reactor powers up */}
        <div 
          ref={labelsRef}
          className="absolute inset-0 z-30 pointer-events-none overflow-hidden"
          style={{ opacity: 0 }}
        >
          {/* Holographic HUD Interactive Labels - Zooming in sync so anchors remain aligned with reactor features */}
          <div className="absolute inset-0 animate-hero-zoom overflow-hidden opacity-35">
            
            {/* HUD Label 1: DATA FOUNDATION (Bottom-Left Area) */}
            <div 
              className="absolute flex items-center space-x-3 pointer-events-none" 
              style={{ left: 'calc(50% - 320px)', top: 'calc(50% + 180px)' }}
            >
              <div className="flex flex-col items-end">
                <span className="text-[10px] tracking-[0.2em] text-white/25 font-mono bg-black/25 px-2.5 py-1.2 border border-purple-500/5 rounded backdrop-blur-sm shadow-none font-medium">
                  DATA FOUNDATION
                </span>
                <span className="text-[7.5px] text-purple-400/12 font-mono tracking-widest mt-1 uppercase">BEHAVIOR SIGNALS LOG</span>
              </div>
              <div className="w-12 h-[1px] bg-gradient-to-r from-purple-500/10 to-transparent" />
              <div className="relative flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500/15" />
                <div className="absolute w-3 h-3 rounded-full border border-purple-500/5 animate-ping" />
              </div>
            </div>

            {/* HUD Label 2: INTELLIGENCE LAYER (Middle-Right Area) */}
            <div 
              className="absolute flex items-center space-x-3 pointer-events-none" 
              style={{ left: 'calc(50% + 140px)', top: 'calc(50% - 80px)' }}
            >
              <div className="relative flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500/15" />
                <div className="absolute w-3 h-3 rounded-full border border-purple-500/5 animate-ping" />
              </div>
              <div className="w-12 h-[1px] bg-gradient-to-l from-purple-500/10 to-transparent" />
              <div className="flex flex-col items-start">
                <span className="text-[10px] tracking-[0.2em] text-white/25 font-mono bg-black/25 px-2.5 py-1.2 border border-purple-500/5 rounded backdrop-blur-sm shadow-none font-medium">
                  INTELLIGENCE LAYER
                </span>
                <span className="text-[7.5px] text-purple-400/12 font-mono tracking-widest mt-1 uppercase">PREDICTIVE SCORE GENERATOR</span>
              </div>
            </div>

            {/* HUD Label 3: CAMPAIGN ENGINE (Top-Left Area) */}
            <div 
              className="absolute flex items-center space-x-3 pointer-events-none" 
              style={{ left: 'calc(50% - 290px)', top: 'calc(50% - 150px)' }}
            >
              <div className="flex flex-col items-end">
                <span className="text-[10px] tracking-[0.2em] text-white/25 font-mono bg-black/25 px-2.5 py-1.2 border border-purple-500/5 rounded backdrop-blur-sm shadow-none font-medium">
                  CAMPAIGN ENGINE
                </span>
                <span className="text-[7.5px] text-purple-400/12 font-mono tracking-widest mt-1 uppercase">CROSS-CHANNEL ROUTER</span>
              </div>
              <div className="w-10 h-[1px] bg-gradient-to-r from-purple-500/10 to-transparent" />
              <div className="relative flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500/15" />
                <div className="absolute w-3 h-3 rounded-full border border-purple-500/5 animate-ping" />
              </div>
            </div>

            {/* HUD Label 4: AUDIENCE ENGINE (Bottom-Right Area) */}
            <div 
              className="absolute flex items-center space-x-3 pointer-events-none" 
              style={{ left: 'calc(50% + 120px)', top: 'calc(50% + 160px)' }}
            >
              <div className="relative flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500/15" />
                <div className="absolute w-3 h-3 rounded-full border border-purple-500/5 animate-ping" />
              </div>
              <div className="w-10 h-[1px] bg-gradient-to-l from-purple-500/10 to-transparent" />
              <div className="flex flex-col items-start">
                <span className="text-[10px] tracking-[0.2em] text-white/25 font-mono bg-black/25 px-2.5 py-1.2 border border-purple-500/5 rounded backdrop-blur-sm shadow-none font-medium">
                  AUDIENCE ENGINE
                </span>
                <span className="text-[7.5px] text-purple-400/12 font-mono tracking-widest mt-1 uppercase">DYNAMIC COHORT SYNC</span>
              </div>
            </div>

            {/* HUD Label 5: REVENUE ENGINE (Center-Top Area) */}
            <div 
              className="absolute flex flex-col items-center space-y-2 pointer-events-none" 
              style={{ left: 'calc(50% - 75px)', top: 'calc(50% - 240px)' }}
            >
              <div className="flex flex-col items-center">
                <span className="text-[10px] tracking-[0.2em] text-white/25 font-mono bg-black/25 px-2.5 py-1.2 border border-purple-500/5 rounded backdrop-blur-sm shadow-none font-medium">
                  REVENUE ENGINE
                </span>
                <span className="text-[7.5px] text-purple-400/12 font-mono tracking-widest mt-1 uppercase">OPPORTUNITY ACCELERATOR</span>
              </div>
              <div className="h-10 w-[1px] bg-gradient-to-b from-purple-500/10 to-transparent" />
              <div className="relative flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500/15" />
                <div className="absolute w-3 h-3 rounded-full border border-purple-500/5 animate-ping" />
              </div>
            </div>

          </div>
        </div>

        {/* ----------------- LAYER 2.5: SCANNER OVERLAY GLOW & RINGS ----------------- */}
        {/* Soft cursor-following ambient glow */}
        <div
          ref={glowRef}
          className="absolute inset-0 z-35 pointer-events-none mix-blend-screen"
          style={{
            background: `radial-gradient(circle ${SPOTLIGHT_R}px at 50% 50%, rgba(139,92,246,0.2) 0%, rgba(139,92,246,0.08) 40%, transparent 100%)`
          }}
        />

        {/* Very subtle outline scanning ring that follows the mouse */}
        <div
          ref={ringRef}
          className="absolute w-[520px] h-[520px] rounded-full border border-purple-500/15 pointer-events-none z-40 transition-opacity duration-300"
          style={{
            transform: 'translate(-50%, -50%)',
            boxShadow: '0 0 50px rgba(139, 92, 246, 0.08), inset 0 0 50px rgba(139, 92, 246, 0.08)',
            left: '50%',
            top: '50%'
          }}
        >
          {/* Subtle scanning ticks lines inside the ring */}
          <div className="absolute inset-4 rounded-full border border-dashed border-purple-500/5 animate-spin" style={{ animationDuration: '40s' }} />
        </div>

        {/* ----------------- LAYER 3: INTERACTIVE badge (CENTER BADGE & RIPPLES) ----------------- */}
        {/* Placed at the visual center of the reactor (z-40) */}
        <div 
          ref={reactorContainerRef}
          className="absolute top-1/2 left-[50%] z-40 flex items-center justify-center pointer-events-none w-0 h-0"
          style={{ transform: 'translate(-50%, -50%) scale(1.01)', willChange: 'transform' }}
        >
          {/* Interactive Hit Area */}
          {introStage === 'complete' && transitionState === 'idle' && (
            <div 
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[160px] h-[160px] rounded-full pointer-events-auto cursor-pointer z-[100]"
              onClick={handleReactorClick}
            />
          )}

          {/* Attached Opportunity Engine Label */}
          {introStage === 'complete' && (
            <div className="absolute top-[-215px] left-1/2 -translate-x-1/2 text-center whitespace-nowrap pointer-events-none select-none z-50 animate-hero-fade-up" style={{ animationDuration: '600ms' }}>
              <span className="font-mono text-[7px] sm:text-[7.5px] tracking-[0.65em] text-purple-400/70 font-semibold uppercase filter drop-shadow-[0_0_4px_rgba(139,92,246,0.15)]">
                THE OPPORTUNITY ENGINE
              </span>
            </div>
          )}

          {/* Static Ambient Rings & Sweeps */}
          <div className="absolute w-[220px] h-[220px] rounded-full border border-purple-500/5 pointer-events-none scale-95 transition-all duration-700" />
          <div className="absolute w-[220px] h-[220px] sweep-ring scale-95" />
          <div className="absolute w-[360px] h-[360px] rounded-full border border-white/5 pointer-events-none" />

          {/* Embedded Radial Perimeter Labels */}
          {[
            { label: 'DISCOVER', angle: -60 },
            { label: 'PREDICT', angle: 30 },
            { label: 'ACTIVATE', angle: 120 },
            { label: 'OPTIMIZE', angle: 210 }
          ].map((item) => (
            <div
              key={item.label}
              className="absolute font-mono text-[7px] tracking-[0.3em] text-[#8B5CF6]/20 font-bold uppercase select-none pointer-events-none"
              style={{
                transform: `rotate(${item.angle}deg) translateY(-180px) rotate(90deg)`,
                transformOrigin: 'center center',
              }}
            >
              {item.label}
            </div>
          ))}

          {/* GPU accelerated floating particles */}
          <div
            ref={particlesRef}
            className="absolute w-[600px] h-[600px] pointer-events-none z-35"
            style={{ opacity: 0 }}
          >
            {[...Array(35)].map((_, i) => {
              const angle = (i * Math.PI * 2) / 35 + (i * 0.11);
              const radius = 80 + (i % 4) * 55 + Math.sin(i * 9) * 15;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;
              
              return (
                <div
                  key={i}
                  className="absolute"
                  style={{
                    left: '50%',
                    top: '50%',
                    transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`
                  }}
                >
                  <div
                    className={`w-0.5 h-0.5 rounded-full bg-purple-400/30 blur-[0.2px] ${i % 7 === 0 ? 'animate-spark bg-purple-200' : 'animate-float'}`}
                    style={{
                      animationDuration: i % 7 === 0 ? '6s' : `${4 + (i % 4) * 2.5}s`,
                      animationDelay: `${i * 0.2}s`
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Ambient Energy Halo */}
          <div
            ref={haloRef}
            className="absolute w-[580px] h-[580px] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.06)_0%,rgba(139,92,246,0.015)_50%,transparent_75%)] pointer-events-none z-15"
            style={{ opacity: 0 }}
          />

          {/* Faint Ambient Opportunity Signals */}
          <div className="absolute inset-0 pointer-events-none z-30 overflow-visible">
            {OPPORTUNITY_SIGNALS.map((signal, i) => {
              const angle = (i * Math.PI * 2) / OPPORTUNITY_SIGNALS.length + 0.3;
              const radius = 230 + (i % 3) * 35;
              const xStart = Math.cos(angle) * radius;
              const yStart = Math.sin(angle) * radius;
              
              const driftAngle = angle + 0.15;
              const driftRadius = radius + 25;
              const xEnd = Math.cos(driftAngle) * driftRadius;
              const yEnd = Math.sin(driftAngle) * driftRadius;
              
              return (
                <div
                  key={signal}
                  className="absolute animate-signal font-mono text-[8.5px] tracking-[0.25em] text-purple-300/40 select-none whitespace-nowrap"
                  style={{
                    left: '50%',
                    top: '50%',
                    '--x-start': `${xStart}px`,
                    '--y-start': `${yStart}px`,
                    '--x-end': `${xEnd}px`,
                    '--y-end': `${yEnd}px`,
                    animationDelay: `${i * 2.2}s`,
                    animationDuration: '18s'
                  } as React.CSSProperties}
                >
                  {signal}
                </div>
              );
            })}
          </div>

          {/* Capability Reveals (visible only when fully active) */}
          <div 
            ref={capabilitiesRef}
            className="absolute inset-0 pointer-events-none z-38"
            style={{ opacity: 0 }}
          >
            {/* DISCOVER (Top-Left) */}
            <div className="absolute font-mono text-[9px] tracking-[0.35em] text-purple-300/55 font-semibold select-none whitespace-nowrap" style={{ transform: 'translate(-250px, -150px) translate(-50%, -50%)' }}>
              DISCOVER
            </div>
            {/* PREDICT (Top-Right) */}
            <div className="absolute font-mono text-[9px] tracking-[0.35em] text-purple-300/55 font-semibold select-none whitespace-nowrap" style={{ transform: 'translate(250px, -150px) translate(-50%, -50%)' }}>
              PREDICT
            </div>
            {/* ACTIVATE (Bottom-Right) */}
            <div className="absolute font-mono text-[9px] tracking-[0.35em] text-purple-300/55 font-semibold select-none whitespace-nowrap" style={{ transform: 'translate(250px, 150px) translate(-50%, -50%)' }}>
              ACTIVATE
            </div>
            {/* OPTIMIZE (Bottom-Left) */}
            <div className="absolute font-mono text-[9px] tracking-[0.35em] text-purple-300/55 font-semibold select-none whitespace-nowrap" style={{ transform: 'translate(-250px, 150px) translate(-50%, -50%)' }}>
              OPTIMIZE
            </div>
          </div>

          {/* Active Proximity Ripple Rings (controlled by JS loops, using reactor-ring) */}
          <div ref={rippleRing1Ref} className="reactor-ring w-[190px] h-[190px]" style={{ opacity: 0 }} />
          <div ref={rippleRing2Ref} className="reactor-ring w-[280px] h-[280px]" style={{ opacity: 0 }} />
          <div ref={rippleRing3Ref} className="reactor-ring w-[380px] h-[380px]" style={{ opacity: 0 }} />

          {/* Core glow that shines when hovering center */}
          <div
            ref={coreGlowRef}
            className="absolute w-[160px] h-[160px] rounded-full bg-purple-500/25 blur-[45px] pointer-events-none"
            style={{ opacity: 0 }}
          />

         </div>
 
        {/* Interactive Button Affordance (Lightning Logo Button) centered in reactor core at 50% */}
        {introStage === 'complete' && transitionState === 'idle' && (
          <button 
            className="absolute top-1/2 left-[50%] -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer z-50 flex items-center justify-center w-12 h-12 rounded-full border border-purple-500/35 hover:border-purple-400/80 bg-black/60 hover:bg-purple-950/20 backdrop-blur-md transition-all duration-300 hover:shadow-[0_0_20px_rgba(139,92,246,0.35)] hover:scale-105 group animate-hero-fade-up"
            style={{ animationDuration: '800ms', animationDelay: '100ms' }}
            onClick={handleReactorClick}
            title="Enter Dashboard"
          >
            <Zap className="w-5 h-5 text-purple-300 group-hover:text-white transition-colors duration-300 fill-purple-400/20 group-hover:fill-purple-400/40 animate-pulse" />
          </button>
        )}

        {/* ----------------- LAYER 4: CONTENT OVERLAY (TYPOGRAPHY & ACTIONS) ----------------- */}
        {introStage === 'complete' && (
          <div className="absolute inset-0 z-50 pointer-events-none flex flex-col justify-between">
          
          {/* Top Empty Space to allow navigation block to take center stage */}
          <div />

          {/* Desktop Headline Left (Every Opportunity) */}
          <div className="hidden lg:flex flex-col absolute left-[1vw] xl:left-[2vw] top-[38%] -translate-y-1/2 select-none pointer-events-none z-50 max-w-[32%]">
            <div className="animate-hero-reveal flex flex-col" style={{ animationDuration: '800ms' }}>
              <span className="font-playfair italic text-white font-normal leading-[0.9] tracking-[-0.04em] block" style={{ fontSize: 'clamp(28px, 4.2vw, 68px)' }}>
                Every
              </span>
              <span className="font-playfair italic text-white font-normal leading-[0.9] tracking-[-0.04em] block -mt-1" style={{ fontSize: 'clamp(28px, 4.2vw, 68px)' }}>
                Opportunity
              </span>
            </div>
          </div>

          {/* Desktop Headline Right (has Intelligence.) */}
          <div className="hidden lg:flex flex-col absolute right-[2vw] xl:right-[4vw] top-[50%] -translate-y-1/2 select-none pointer-events-none z-50 max-w-[32%]">
            <div className="animate-hero-reveal flex flex-col" style={{ animationDuration: '800ms', animationDelay: '200ms' }}>
              <span className="font-sans font-bold text-white leading-[1.15] tracking-[-0.05em] block lowercase" style={{ fontSize: 'clamp(24px, 3.4vw, 52px)' }}>
                has
              </span>
              <span className="font-sans font-bold text-white leading-[1.15] tracking-[-0.05em] block flex items-baseline -mt-0.5" style={{ fontSize: 'clamp(24px, 3.4vw, 52px)' }}>
                Intelligence<span className="text-[#8B5CF6] font-sans">.</span>
              </span>
            </div>
          </div>

          {/* Mobile Headline Top (Every Opportunity) */}
          <div className="lg:hidden absolute top-[14%] left-0 right-0 flex flex-col items-center text-center px-4 pointer-events-none select-none z-50 animate-hero-reveal">
            <span className="font-playfair italic text-4xl sm:text-5xl md:text-6xl text-white font-normal leading-[0.95] tracking-[-0.04em]">
              Every Opportunity
            </span>
          </div>

          {/* Mobile Headline Bottom (has Intelligence.) */}
          <div className="lg:hidden absolute bottom-[24%] left-0 right-0 flex flex-col items-center text-center px-4 pointer-events-none select-none z-50 animate-hero-reveal" style={{ animationDelay: '0.2s' }}>
            <span className="font-sans font-bold text-3.5xl sm:text-4.5xl md:text-5xl text-white leading-[0.95] tracking-[-0.05em] flex items-baseline">
              has Intelligence<span className="text-[#8B5CF6] font-sans">.</span>
            </span>
          </div>          {/* Desktop Left Callout (DISCOVER) & Line */}
          <div className="hidden lg:flex absolute left-0 top-[72%] -translate-y-1/2 z-50 pointer-events-none" style={{ right: 'calc(50% + 160px)', paddingLeft: '14vw' }}>
            <div className="animate-hero-fade-up w-full flex items-end" style={{ animationDuration: '500ms', animationDelay: '400ms' }}>
              <div className="flex flex-col text-left pointer-events-auto max-w-[180px]">
                <span className="text-[11px] tracking-[0.25em] text-purple-400 font-extrabold filter drop-shadow-[0_0_4px_rgba(139,92,246,0.2)] uppercase mb-2">DISCOVER</span>
                <h3 className="text-base md:text-lg font-light text-white/90 leading-snug font-sans">
                  Hidden customer<br />signals.
                </h3>
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(139,92,246,0.8)] flex-shrink-0 ml-4 mb-[7px] animate-pulse" />
              <div className="flex-1 h-[1px] bg-gradient-to-l from-purple-500 via-purple-500/40 to-transparent ml-2 mb-2 animate-hero-reveal" style={{ animationDelay: '0.5s' }} />
            </div>
          </div>

          {/* Desktop Right Callout (PREDICT) & Line */}
          <div className="hidden lg:flex absolute right-0 top-[72%] -translate-y-1/2 z-50 pointer-events-none" style={{ left: 'calc(50% + 160px)', paddingRight: '10vw' }}>
            <div className="animate-hero-fade-up w-full flex items-end" style={{ animationDuration: '500ms', animationDelay: '400ms' }}>
              <div className="flex-1 h-[1px] bg-gradient-to-r from-purple-500 via-purple-500/40 to-transparent mr-2 mb-2 animate-hero-reveal" style={{ animationDelay: '0.5s' }} />
              <div className="w-1.5 h-1.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(139,92,246,0.8)] flex-shrink-0 mr-4 mb-[7px] animate-pulse" />
              <div className="flex flex-col text-left pointer-events-auto max-w-[180px]">
                <span className="text-[11px] tracking-[0.25em] text-purple-400 font-extrabold filter drop-shadow-[0_0_4px_rgba(139,92,246,0.2)] uppercase mb-2">PREDICT</span>
                <h3 className="text-base md:text-lg font-light text-white/90 leading-snug font-sans">
                  Revenue<br />opportunities.
                </h3>
              </div>
            </div>
          </div>

          {/* Mobile/Tablet Callouts Stack */}
          <div className="lg:hidden absolute bottom-[14%] left-0 right-0 flex justify-center items-center gap-6 sm:gap-12 px-6 z-50 pointer-events-none animate-hero-fade-up" style={{ animationDelay: '0.4s' }}>
            <div className="flex flex-col text-center pointer-events-auto">
              <span className="text-[11px] tracking-[0.2em] text-purple-400 font-extrabold filter drop-shadow-[0_0_4px_rgba(139,92,246,0.2)] uppercase mb-1">DISCOVER</span>
              <h3 className="text-sm sm:text-base font-light text-white/90 leading-tight">
                Hidden signals.
              </h3>
            </div>
            
            <div className="h-6 w-[1px] bg-white/10" />

            <div className="flex flex-col text-center pointer-events-auto">
              <span className="text-[11px] tracking-[0.2em] text-purple-400 font-extrabold filter drop-shadow-[0_0_4px_rgba(139,92,246,0.2)] uppercase mb-1">PREDICT</span>
              <h3 className="text-sm sm:text-base font-light text-white/90 leading-tight">
                Revenue opportunities.
              </h3>
            </div>
          </div>

        </div>
        )}
        </div>
      </section>

      {/* ----------------- LAYER 5: CINEMATIC FLASH TRANSITION ----------------- */}
      {transitionState !== 'idle' && (
        <div 
          className="fixed inset-0 z-[999] pointer-events-none transition-all duration-300 ease-out flex items-center justify-center"
          style={{ 
            backgroundColor: transitionState === 'phase4' ? '#000000' : 'rgba(255,255,255,1)',
            opacity: transitionState === 'phase3' || transitionState === 'phase4' ? 1 : 0,
            backgroundImage: transitionState === 'phase3' ? 'radial-gradient(circle at center, #ffffff 0%, #d8b4fe 100%)' : 'none'
          }}
        />
      )}
    </div>
  );
}
