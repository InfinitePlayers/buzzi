import React, { useState } from 'react';
import HostView from './components/HostView';
import PlayerView from './components/PlayerView';
import { Zap, Play, Smartphone } from 'lucide-react';

const App: React.FC = () => {
  const [view, setView] = useState<'home' | 'host' | 'player'>('home');

  if (view === 'host') {
    return <HostView onBack={() => setView('home')} />;
  }

  if (view === 'player') {
    return <PlayerView onBack={() => setView('home')} />;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="relative z-10 text-center max-w-2xl mx-auto space-y-12">
        
        <div className="space-y-4">
          <div className="inline-flex items-center justify-center p-5 bg-gradient-to-br from-blue-500 to-purple-600 rounded-3xl shadow-2xl mb-4">
            <Zap className="w-16 h-16 text-white" />
          </div>
          <h1 className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-emerald-400 tracking-tight">
            QuizBuzz AI
          </h1>
          <p className="text-xl text-slate-400 max-w-lg mx-auto leading-relaxed">
            The ultimate virtual buzzer for Zoom & online quizzes. <br/>
            Powered by Google Gemini for instant trivia.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 w-full max-w-xl mx-auto">
          <button
            onClick={() => setView('host')}
            className="group relative flex flex-col items-center p-8 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-2xl hover:border-blue-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(59,130,246,0.2)] text-left"
          >
            <div className="mb-4 p-4 bg-blue-500/10 rounded-full group-hover:bg-blue-500/20 transition-colors">
              <Play className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Host a Game</h3>
            <p className="text-sm text-slate-400 text-center">Create a room, manage buzzers, and generate questions with AI.</p>
          </button>

          <button
            onClick={() => setView('player')}
            className="group relative flex flex-col items-center p-8 bg-slate-800 hover:bg-slate-750 border border-slate-700 rounded-2xl hover:border-emerald-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(16,185,129,0.2)] text-left"
          >
            <div className="mb-4 p-4 bg-emerald-500/10 rounded-full group-hover:bg-emerald-500/20 transition-colors">
              <Smartphone className="w-8 h-8 text-emerald-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Join a Game</h3>
            <p className="text-sm text-slate-400 text-center">Enter a code, join a team, and race to hit the buzzer first.</p>
          </button>
        </div>

        <div className="text-sm text-slate-600">
           No login required • Works on any device • Real-time
        </div>
      </div>
    </div>
  );
};

export default App;