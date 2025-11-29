import React, { useEffect, useState, useRef } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { GamePhase, GameState, PeerMessage } from '../types';
import { playSound } from '../services/audioService';
import { Zap, AlertTriangle, Lock, LogOut } from 'lucide-react';
import confetti from 'canvas-confetti';

interface PlayerViewProps {
  onBack: () => void;
}

const PlayerView: React.FC<PlayerViewProps> = ({ onBack }) => {
  const [roomId, setRoomId] = useState('');
  const [name, setName] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState('');
  const [gameState, setGameState] = useState<GameState>({
    phase: GamePhase.LOBBY,
    players: [],
    buzzedPlayerId: null,
    excludedPlayerIds: []
  });
  
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const myIdRef = useRef<string>('');

  useEffect(() => {
    return () => {
      connRef.current?.close();
      peerRef.current?.destroy();
    };
  }, []);

  const connectToHost = () => {
    if (!roomId || !name) return;
    setStatus('Connecting to network...');

    const peer = new Peer({ debug: 1 });
    peerRef.current = peer;

    peer.on('open', (id) => {
      myIdRef.current = id;
      setStatus('Finding host...');
      
      const conn = peer.connect(roomId.toUpperCase(), { reliable: true });
      
      conn.on('open', () => {
        setStatus('Connected!');
        setIsConnected(true);
        connRef.current = conn;
        
        // Send join message
        conn.send({
          type: 'JOIN',
          payload: { name }
        });
      });

      conn.on('data', (data: any) => {
        handleMessage(data as PeerMessage);
      });

      conn.on('close', () => {
        setIsConnected(false);
        setStatus('Disconnected from host.');
      });

      conn.on('error', (err) => {
        console.error("Connection error", err);
        setStatus('Connection failed. Host might be offline.');
        setIsConnected(false);
      });
    });

    peer.on('error', (err: any) => {
      console.error('Peer error:', err);
      if (err.type === 'peer-unavailable') {
        setStatus(`Room '${roomId}' not found. Check the code.`);
        setIsConnected(false);
        // Clean up
        peer.destroy();
      } else {
        setStatus(`Network Error: ${err.type}`);
      }
    });
  };

  const handleMessage = (msg: PeerMessage) => {
    if (msg.type === 'UPDATE_STATE') {
      const newState = msg.payload as GameState;
      // Check if we just won (transition to IDLE and we were the buzzed one with higher score? Too complex, just confetti on IDLE transition if we were active)
      // Actually simpler: check if we were marked 'Correct' by host logic.
      
      // If we are locked out, subtle vibrate
      if (newState.excludedPlayerIds.includes(myIdRef.current) && !gameState.excludedPlayerIds.includes(myIdRef.current)) {
         if (navigator.vibrate) navigator.vibrate(200);
      }

      setGameState(newState);
    }
  };

  const sendBuzz = () => {
    if (!connRef.current) return;
    // Client-side early validation for better UX
    if (gameState.phase !== GamePhase.ACTIVE) return;
    if (gameState.excludedPlayerIds.includes(myIdRef.current)) return;

    if (navigator.vibrate) navigator.vibrate(50);
    connRef.current.send({ type: 'BUZZ' });
  };

  // Determine UI state
  const isExcluded = gameState.excludedPlayerIds.includes(myIdRef.current);
  const isMyBuzz = gameState.buzzedPlayerId === myIdRef.current;
  const isSomeoneElseBuzz = gameState.buzzedPlayerId && !isMyBuzz;
  const canBuzz = gameState.phase === GamePhase.ACTIVE && !isExcluded;

  // Render Login Screen
  if (!isConnected) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-900">
        <div className="w-full max-w-md bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700">
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-blue-500/20 rounded-full">
              <Zap className="w-10 h-10 text-blue-400" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-center text-white mb-2">Join Quiz</h2>
          <p className="text-center text-slate-400 mb-8">Enter the room code from the host.</p>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Room Code</label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                placeholder="Ex: X9Y2Z1"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white text-center font-mono text-lg uppercase tracking-widest focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Team Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: The Smarties"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white text-center text-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            
            <button
              onClick={connectToHost}
              disabled={!roomId || !name}
              className="w-full py-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all shadow-lg hover:shadow-blue-500/25 mt-4"
            >
              Join Game
            </button>
            
            {status && <p className="text-center text-sm text-yellow-400 mt-2">{status}</p>}
            
            <button onClick={onBack} className="w-full text-center text-slate-500 text-sm mt-4 hover:text-white">Back to Home</button>
          </div>
        </div>
      </div>
    );
  }

  // Render Game Screen
  return (
    <div className={`min-h-screen flex flex-col items-center justify-between p-6 transition-colors duration-500 ${
      isMyBuzz ? 'bg-emerald-900/30' : 
      isExcluded ? 'bg-red-900/20' : 
      'bg-slate-900'
    }`}>
      
      {/* Header */}
      <div className="w-full max-w-lg flex justify-between items-center bg-slate-800/50 backdrop-blur-md p-4 rounded-xl border border-slate-700/50">
        <div>
          <h3 className="font-bold text-white">{name}</h3>
          <p className="text-xs text-slate-400">Room: {roomId}</p>
        </div>
        <div className="text-right">
           <span className="block text-xs text-slate-400">Score</span>
           <span className="font-mono text-xl font-bold text-blue-400">
             {gameState.players.find(p => p.id === myIdRef.current)?.score || 0}
           </span>
        </div>
      </div>

      {/* Main Buzzer Area */}
      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-lg relative">
        
        {/* Messages */}
        <div className="absolute top-10 w-full text-center z-10 px-4">
           {isExcluded && (
             <div className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200">
               <AlertTriangle className="w-5 h-5" />
               Locked out for this round
             </div>
           )}
           {isSomeoneElseBuzz && (
             <div className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-500/20 border border-yellow-500/50 rounded-lg text-yellow-200 animate-pulse">
               <Lock className="w-5 h-5" />
               {gameState.players.find(p => p.id === gameState.buzzedPlayerId)?.name} buzzed!
             </div>
           )}
           {isMyBuzz && (
             <h2 className="text-4xl font-black text-emerald-400 drop-shadow-lg animate-bounce">YOU BUZZED!</h2>
           )}
        </div>

        {/* THE BUTTON */}
        <button
          onClick={sendBuzz}
          disabled={!canBuzz}
          className={`
            w-72 h-72 rounded-full border-8 transition-all duration-100 transform flex items-center justify-center shadow-2xl relative
            ${canBuzz 
              ? 'bg-red-600 border-red-500 hover:bg-red-500 hover:scale-105 active:scale-95 active:bg-red-700 cursor-pointer shadow-[0_0_50px_rgba(220,38,38,0.5)]' 
              : 'bg-slate-700 border-slate-600 cursor-not-allowed opacity-50 grayscale'
            }
          `}
        >
           {/* Inner ring for aesthetic */}
           <div className={`w-60 h-60 rounded-full border-4 flex items-center justify-center
             ${canBuzz ? 'border-red-400/30' : 'border-slate-500/30'}
           `}>
             <span className={`text-3xl font-black uppercase tracking-widest select-none
               ${canBuzz ? 'text-white' : 'text-slate-400'}
             `}>
               {canBuzz ? 'BUZZ!' : 'WAIT'}
             </span>
           </div>
        </button>

      </div>

      {/* Footer */}
      <div className="w-full max-w-lg">
        <button 
          onClick={() => window.location.reload()} 
          className="flex items-center justify-center gap-2 text-slate-500 hover:text-red-400 w-full p-4 transition-colors"
        >
          <LogOut className="w-4 h-4" /> Leave Game
        </button>
      </div>
    </div>
  );
};

export default PlayerView;