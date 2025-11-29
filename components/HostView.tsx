import React, { useEffect, useState, useRef } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { GamePhase, GameState, PeerMessage, Question } from '../types';
import { generateQuestion } from '../services/geminiService';
import { playSound } from '../services/audioService';
import { Users, CheckCircle, XCircle, Loader2, Sparkles, RefreshCw, Copy } from 'lucide-react';

interface HostViewProps {
  onBack: () => void;
}

const HostView: React.FC<HostViewProps> = ({ onBack }) => {
  const [peerId, setPeerId] = useState<string>('');
  const [gameState, setGameState] = useState<GameState>({
    phase: GamePhase.LOBBY,
    players: [],
    buzzedPlayerId: null,
    excludedPlayerIds: []
  });
  const [status, setStatus] = useState<string>('Initializing Peer Network...');
  const [generatedQuestion, setGeneratedQuestion] = useState<Question | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [topic, setTopic] = useState('');

  const peerRef = useRef<Peer | null>(null);
  const connectionsRef = useRef<{ [id: string]: DataConnection }>({});

  useEffect(() => {
    // Generate a random ID for the room
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const peer = new Peer(roomId, { debug: 1 });

    peer.on('open', (id) => {
      setPeerId(id);
      setStatus('Room Created. Waiting for players...');
    });

    peer.on('connection', (conn) => {
      conn.on('data', (data: any) => {
        handleMessage(conn, data as PeerMessage);
      });

      conn.on('close', () => {
        removePlayer(conn.connectionId);
      });
      
      conn.on('error', () => {
         removePlayer(conn.connectionId);
      });
    });

    peer.on('error', (err) => {
      console.error('Peer error:', err);
      setStatus(`Network Error: ${err.type}`);
    });

    peerRef.current = peer;

    return () => {
      // Clean up all connections and the peer instance
      Object.values(connectionsRef.current).forEach((conn) => (conn as DataConnection).close());
      peer.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Broadcast state whenever it changes
  useEffect(() => {
    broadcastState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  const handleMessage = (conn: DataConnection, msg: PeerMessage) => {
    switch (msg.type) {
      case 'JOIN':
        addPlayer(conn, msg.payload.name);
        break;
      case 'BUZZ':
        handleBuzz(conn.connectionId);
        break;
    }
  };

  const addPlayer = (conn: DataConnection, name: string) => {
    connectionsRef.current[conn.connectionId] = conn;
    
    setGameState(prev => {
      // Avoid duplicates
      if (prev.players.find(p => p.id === conn.connectionId)) return prev;
      
      return {
        ...prev,
        players: [...prev.players, { id: conn.connectionId, name, score: 0, isConnected: true }]
      };
    });
  };

  const removePlayer = (connId: string) => {
    delete connectionsRef.current[connId];
    setGameState(prev => ({
      ...prev,
      players: prev.players.map(p => p.id === connId ? { ...p, isConnected: false } : p)
    }));
  };

  const handleBuzz = (playerId: string) => {
    setGameState(prev => {
      // Only accept buzz if active and player not excluded
      if (prev.phase === GamePhase.ACTIVE && !prev.excludedPlayerIds.includes(playerId)) {
        playSound('buzz');
        return {
          ...prev,
          phase: GamePhase.LOCKED,
          buzzedPlayerId: playerId
        };
      }
      return prev;
    });
  };

  const broadcastState = () => {
    const msg: PeerMessage = {
      type: 'UPDATE_STATE',
      payload: gameState
    };
    // Explicitly cast to DataConnection to resolve TypeScript iteration errors
    Object.values(connectionsRef.current).forEach((c) => {
      const conn = c as DataConnection;
      if (conn && conn.open) {
        conn.send(msg);
      }
    });
  };

  const startGame = () => {
    setGameState(prev => ({ ...prev, phase: GamePhase.IDLE }));
  };

  const enableBuzzers = () => {
    playSound('start');
    setGameState(prev => ({ ...prev, phase: GamePhase.ACTIVE }));
  };

  const handleCorrect = () => {
    playSound('correct');
    // Update score
    setGameState(prev => {
      const buzzedId = prev.buzzedPlayerId;
      if (!buzzedId) return prev;

      return {
        ...prev,
        phase: GamePhase.IDLE, // Back to idle to wait for next q
        buzzedPlayerId: null,
        excludedPlayerIds: [], // Reset exclusions
        players: prev.players.map(p => p.id === buzzedId ? { ...p, score: p.score + 10 } : p)
      };
    });
  };

  const handleWrong = () => {
    playSound('wrong');
    setGameState(prev => {
      const buzzedId = prev.buzzedPlayerId;
      if (!buzzedId) return prev;

      return {
        ...prev,
        phase: GamePhase.ACTIVE, // Re-open buzzers
        buzzedPlayerId: null,
        excludedPlayerIds: [...prev.excludedPlayerIds, buzzedId] // Lock out this player
      };
    });
  };

  const resetRound = () => {
    setGameState(prev => ({
      ...prev,
      phase: GamePhase.IDLE,
      buzzedPlayerId: null,
      excludedPlayerIds: []
    }));
  };

  const generateAIQuestion = async () => {
    if (!topic) return;
    setAiLoading(true);
    const q = await generateQuestion(topic);
    if (q) {
      setGeneratedQuestion(q);
      // Automatically show question to self, but keep buzzers idle until host is ready
      resetRound();
    }
    setAiLoading(false);
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(peerId);
    // Simple alert for feedback
    alert("Room ID copied!");
  };

  const buzzedPlayer = gameState.players.find(p => p.id === gameState.buzzedPlayerId);

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-slate-800 p-6 rounded-2xl shadow-xl border border-slate-700">
        <div>
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">Host Dashboard</h2>
          <p className="text-slate-400 flex items-center gap-2 mt-1">
            <span className={`w-2 h-2 rounded-full ${peerId ? 'bg-emerald-500' : 'bg-red-500 animate-pulse'}`}></span>
            {status}
          </p>
        </div>
        
        {peerId && (
          <div className="mt-4 md:mt-0 flex items-center gap-4 bg-slate-900 px-4 py-2 rounded-lg border border-slate-600">
            <span className="text-slate-400 text-sm font-semibold uppercase tracking-wider">Room Code</span>
            <span className="text-2xl font-mono font-bold text-white tracking-widest">{peerId}</span>
            <button onClick={copyRoomId} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
              <Copy className="w-5 h-5 text-blue-400" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Game Controls */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Main Action Area */}
          <div className="bg-slate-800 p-8 rounded-2xl shadow-lg border border-slate-700 min-h-[300px] flex flex-col items-center justify-center text-center relative overflow-hidden">
            
            {gameState.phase === GamePhase.LOBBY && (
              <div className="space-y-4">
                <Users className="w-16 h-16 text-slate-500 mx-auto" />
                <h3 className="text-xl font-semibold text-white">Waiting for players to join...</h3>
                <p className="text-slate-400">Share the Room Code above.</p>
                {gameState.players.length > 0 && (
                   <button 
                   onClick={startGame}
                   className="mt-4 px-8 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-full transition-all shadow-lg hover:shadow-blue-500/25"
                 >
                   Start Game
                 </button>
                )}
              </div>
            )}

            {gameState.phase === GamePhase.IDLE && (
              <div className="space-y-6">
                <div className="flex flex-col items-center">
                  <div className="w-4 h-4 rounded-full bg-yellow-500 mb-2"></div>
                  <h3 className="text-2xl font-bold text-yellow-500">Buzzers Locked</h3>
                </div>
                <p className="text-slate-300 max-w-md">Read the question, then unlock buzzers.</p>
                <button 
                  onClick={enableBuzzers}
                  className="px-12 py-6 bg-emerald-600 hover:bg-emerald-500 text-white text-xl font-bold rounded-2xl transition-all shadow-lg hover:shadow-emerald-500/25 transform hover:-translate-y-1"
                >
                  UNLOCK BUZZERS
                </button>
              </div>
            )}

            {gameState.phase === GamePhase.ACTIVE && (
              <div className="space-y-6 animate-pulse">
                <div className="flex flex-col items-center">
                   <div className="w-4 h-4 rounded-full bg-red-500 mb-2 animate-ping"></div>
                   <h3 className="text-3xl font-bold text-red-500 tracking-wider">BUZZERS OPEN!</h3>
                </div>
                <p className="text-slate-400">Waiting for a buzz...</p>
              </div>
            )}

            {gameState.phase === GamePhase.LOCKED && buzzedPlayer && (
              <div className="w-full h-full absolute inset-0 bg-slate-800 z-10 flex flex-col items-center justify-center p-8 animate-in fade-in zoom-in duration-300">
                <span className="text-slate-400 text-lg uppercase tracking-widest mb-2">First to Buzz</span>
                <h1 className="text-5xl md:text-7xl font-black text-white mb-8 drop-shadow-lg text-center">{buzzedPlayer.name}</h1>
                
                <div className="flex gap-4">
                  <button 
                    onClick={handleCorrect}
                    className="flex flex-col items-center gap-2 p-4 bg-emerald-600/20 hover:bg-emerald-600/30 border-2 border-emerald-500 rounded-xl transition-all w-32 group"
                  >
                    <CheckCircle className="w-8 h-8 text-emerald-500 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-emerald-400">Correct</span>
                  </button>
                  
                  <button 
                    onClick={handleWrong}
                    className="flex flex-col items-center gap-2 p-4 bg-red-600/20 hover:bg-red-600/30 border-2 border-red-500 rounded-xl transition-all w-32 group"
                  >
                    <XCircle className="w-8 h-8 text-red-500 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-red-400">Wrong</span>
                  </button>
                </div>

                <button onClick={resetRound} className="mt-8 text-slate-500 hover:text-white underline text-sm">
                  Cancel / Reset Round
                </button>
              </div>
            )}
          </div>

          {/* AI Question Generator */}
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700">
             <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <h3 className="font-bold text-white">AI Question Generator</h3>
             </div>
             
             <div className="flex gap-2 mb-4">
               <input 
                 type="text" 
                 value={topic}
                 onChange={(e) => setTopic(e.target.value)}
                 placeholder="Enter a topic (e.g. '80s Music', 'Quantum Physics')"
                 className="flex-1 bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                 onKeyDown={(e) => e.key === 'Enter' && generateAIQuestion()}
               />
               <button 
                 onClick={generateAIQuestion}
                 disabled={aiLoading || !topic}
                 className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-white font-medium transition-colors flex items-center gap-2"
               >
                 {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Generate'}
               </button>
             </div>

             {generatedQuestion && (
               <div className="bg-slate-900 p-4 rounded-lg border border-slate-700 animate-in slide-in-from-top-2">
                 <div className="flex justify-between items-start mb-2">
                   <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">{generatedQuestion.category}</span>
                   <button onClick={() => setGeneratedQuestion(null)} className="text-slate-500 hover:text-white"><XCircle className="w-4 h-4"/></button>
                 </div>
                 <p className="text-lg font-medium text-white mb-3">{generatedQuestion.text}</p>
                 <div className="bg-slate-800 p-3 rounded border border-slate-700">
                   <span className="text-slate-400 text-sm">Answer: </span>
                   <span className="text-emerald-400 font-bold">{generatedQuestion.answer}</span>
                 </div>
               </div>
             )}
          </div>
        </div>

        {/* Right Column: Player List */}
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 h-fit">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-200">Players ({gameState.players.length})</h3>
            <button onClick={() => setGameState(prev => ({...prev, players: []}))} title="Clear all" className="text-slate-500 hover:text-red-400">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {gameState.players.map(player => (
              <div 
                key={player.id} 
                className={`flex items-center justify-between p-3 rounded-xl border ${
                  player.id === gameState.buzzedPlayerId 
                    ? 'bg-emerald-500/10 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]' 
                    : gameState.excludedPlayerIds.includes(player.id)
                    ? 'bg-slate-900/50 border-slate-700 opacity-50'
                    : 'bg-slate-900 border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${player.isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                  <span className="font-semibold text-white">{player.name}</span>
                </div>
                <span className="font-mono font-bold text-slate-400">{player.score} pts</span>
              </div>
            ))}
            {gameState.players.length === 0 && (
              <p className="text-center text-slate-500 py-8 text-sm italic">
                Waiting for players to join with the code...
              </p>
            )}
          </div>
        </div>

      </div>
      
      <button onClick={onBack} className="text-slate-500 hover:text-white mt-8 text-sm">
        ← Back to Home
      </button>
    </div>
  );
};

export default HostView;