'use client';

import Sidebar from '@/components/Sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Dashboard Intelligence Environment Layer */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
        {/* Background Gradients & Ambient Glows */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,0.06),transparent_65%)]" />
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary-700/5 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-10 right-1/4 w-[600px] h-[600px] bg-purple-900/5 rounded-full blur-[150px] mix-blend-screen" />
        
        {/* Environmental Reactor Core */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/Assets/lighted.jpeg"
          alt="Opportunity Engine Reactor Core"
          className="absolute top-1/2 left-1/2 w-[850px] aspect-square object-contain mix-blend-screen select-none pointer-events-none opacity-[0.065] animate-reactor-pulse"
          style={{ transform: 'translate(-50%, -50%)' }}
        />
        
        {/* Micro Floating Energy Particles */}
        <div className="absolute top-[30%] left-[45%] w-1.5 h-1.5 bg-purple-400/40 rounded-full blur-[0.5px] animate-particle-1" />
        <div className="absolute top-[65%] left-[55%] w-1 h-1 bg-violet-400/30 rounded-full blur-[0.5px] animate-particle-2" />
        <div className="absolute top-[50%] left-[38%] w-1.5 h-1.5 bg-fuchsia-400/30 rounded-full blur-[0.5px] animate-particle-1" style={{ animationDelay: '3s' }} />
        <div className="absolute top-[40%] left-[58%] w-1 h-1 bg-purple-500/20 rounded-full blur-[0.5px] animate-particle-2" style={{ animationDelay: '5s' }} />
      </div>

      <div className="flex h-screen overflow-hidden relative z-10">
        <Sidebar />
        <main className="flex-1 overflow-auto bg-transparent">
          {children}
        </main>
      </div>
    </>
  );
}
