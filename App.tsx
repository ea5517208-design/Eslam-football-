
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Player, Ball, GameState, Vector } from './types';
import { PITCH_WIDTH, PITCH_HEIGHT, PLAYER_RADIUS, BALL_RADIUS, GOAL_WIDTH, PLAYER_SPEED, FRICTION, BALL_KICK_FORCE, TEAMS } from './constants';
import { getMatchCommentary, getTacticalAdvice, generateTeamPoster } from './services/geminiService';
import Joystick from './components/Joystick';

interface Fan {
  x: number;
  y: number;
  color: string;
  offset: number;
  side: 'Home' | 'Away' | 'Neutral';
}

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    scoreHome: 0,
    scoreAway: 0,
    timeLeft: 300,
    isPaused: false,
    matchStatus: 'Menu',
    commentary: "Welcome to Gemini Pro Soccer!"
  });

  const [players, setPlayers] = useState<Player[]>([]);
  const [ball, setBall] = useState<Ball>({ pos: { x: PITCH_WIDTH / 2, y: PITCH_HEIGHT / 2 }, vel: { x: 0, y: 0 }, radius: BALL_RADIUS });
  const [userInput, setUserInput] = useState<Vector>({ x: 0, y: 0 });
  const [refereePos, setRefereePos] = useState<Vector>({ x: PITCH_WIDTH / 2, y: 50 });
  const [tacticalAdvice, setTacticalAdvice] = useState<string | null>(null);
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);
  const [generatedPoster, setGeneratedPoster] = useState<string | null>(null);
  const [selectedRatio, setSelectedRatio] = useState("16:9");
  const [foulTimer, setFoulTimer] = useState(0);

  const lastCommentaryTime = useRef(0);
  const gameLoopRef = useRef<number | null>(null);

  // Generate fans once
  const fans = useMemo(() => {
    const fanList: Fan[] = [];
    const rows = 8;
    const spacing = 12;
    
    // Top and Bottom Stands
    for (let yOffset of [-80, -65, -50, -35, -20, PITCH_HEIGHT + 20, PITCH_HEIGHT + 35, PITCH_HEIGHT + 50]) {
      for (let x = 0; x < PITCH_WIDTH; x += spacing) {
        const side = x < PITCH_WIDTH / 3 ? 'Home' : (x > (PITCH_WIDTH * 2) / 3 ? 'Away' : 'Neutral');
        let color = '#555'; // Neutral
        if (side === 'Home') color = Math.random() > 0.3 ? TEAMS.Home.color : '#fff';
        else if (side === 'Away') color = Math.random() > 0.3 ? TEAMS.Away.color : '#fff';
        else color = Math.random() > 0.5 ? '#777' : '#444';

        fanList.push({
          x: x + (Math.random() - 0.5) * 5,
          y: yOffset + (Math.random() - 0.5) * 5,
          color,
          offset: Math.random() * Math.PI * 2,
          side
        });
      }
    }

    // Goal Ends
    for (let xOffset of [-60, -45, -30, -15, PITCH_WIDTH + 15, PITCH_WIDTH + 30, PITCH_WIDTH + 45, PITCH_WIDTH + 60]) {
      for (let y = 0; y < PITCH_HEIGHT; y += spacing) {
        const side = xOffset < 0 ? 'Home' : 'Away';
        let color = side === 'Home' ? (Math.random() > 0.3 ? TEAMS.Home.color : '#fff') : (Math.random() > 0.3 ? TEAMS.Away.color : '#fff');
        
        fanList.push({
          x: xOffset + (Math.random() - 0.5) * 5,
          y: y + (Math.random() - 0.5) * 5,
          color,
          offset: Math.random() * Math.PI * 2,
          side
        });
      }
    }
    return fanList;
  }, []);

  const initPlayers = () => {
    const homePlayers: Player[] = [
      { id: 'h1', team: 'Home', pos: { x: 200, y: 400 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, isUserControlled: true, hasBall: false, speed: PLAYER_SPEED, number: 10, moveCycle: 0, kickAnim: 0, stamina: 100, yellowCards: 0, isSentOff: false },
      { id: 'h2', team: 'Home', pos: { x: 400, y: 200 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, isUserControlled: false, hasBall: false, speed: PLAYER_SPEED, number: 7, moveCycle: 0, kickAnim: 0, stamina: 100, yellowCards: 0, isSentOff: false },
      { id: 'h3', team: 'Home', pos: { x: 400, y: 600 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, isUserControlled: false, hasBall: false, speed: PLAYER_SPEED, number: 4, moveCycle: 0, kickAnim: 0, stamina: 100, yellowCards: 0, isSentOff: false },
    ];
    const awayPlayers: Player[] = [
      { id: 'a1', team: 'Away', pos: { x: 1000, y: 400 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, isUserControlled: false, hasBall: false, speed: PLAYER_SPEED * 0.9, number: 9, moveCycle: 0, kickAnim: 0, stamina: 100, yellowCards: 0, isSentOff: false },
      { id: 'a2', team: 'Away', pos: { x: 800, y: 200 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, isUserControlled: false, hasBall: false, speed: PLAYER_SPEED * 0.9, number: 5, moveCycle: 0, kickAnim: 0, stamina: 100, yellowCards: 0, isSentOff: false },
      { id: 'a3', team: 'Away', pos: { x: 800, y: 600 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, isUserControlled: false, hasBall: false, speed: PLAYER_SPEED * 0.9, number: 2, moveCycle: 0, kickAnim: 0, stamina: 100, yellowCards: 0, isSentOff: false },
    ];
    setPlayers([...homePlayers, ...awayPlayers]);
    setBall({ pos: { x: PITCH_WIDTH / 2, y: PITCH_HEIGHT / 2 }, vel: { x: 0, y: 0 }, radius: BALL_RADIUS });
    setGameState(prev => ({ ...prev, matchStatus: 'Playing', scoreHome: 0, scoreAway: 0, timeLeft: 300, commentary: "Kick-off! Let's play!" }));
  };

  const updateCommentary = async (event: string) => {
    const now = Date.now();
    if (now - lastCommentaryTime.current < 4000) return;
    lastCommentaryTime.current = now;
    const text = await getMatchCommentary(gameState.scoreHome, gameState.scoreAway, event, gameState.timeLeft);
    setGameState(prev => ({ ...prev, commentary: text }));
  };

  const handleShoot = () => {
    if (gameState.matchStatus === 'Penalty') {
      const power = 20;
      const angle = (Math.random() - 0.5) * 0.5;
      setBall(prev => ({ ...prev, vel: { x: power, y: angle * power } }));
      setPlayers(prev => prev.map(p => p.isUserControlled ? { ...p, kickAnim: 15 } : p));
      return;
    }

    setPlayers(prevPlayers => {
      const userPlayer = prevPlayers.find(p => p.isUserControlled);
      if (userPlayer && userPlayer.hasBall) {
        const dx = (PITCH_WIDTH - userPlayer.pos.x);
        const dy = (PITCH_HEIGHT / 2 - userPlayer.pos.y);
        const dist = Math.sqrt(dx * dx + dy * dy);
        setBall(prevBall => ({
          ...prevBall,
          vel: { x: (dx / dist) * BALL_KICK_FORCE * 1.5, y: (dy / dist) * BALL_KICK_FORCE * 1.5 }
        }));
        userPlayer.hasBall = false;
        userPlayer.kickAnim = 15;
        updateCommentary("He goes for glory! What a shot!");
      }
      return [...prevPlayers];
    });
  };

  const handleGeneratePoster = async () => {
    if (!(await (window as any).aistudio.hasSelectedApiKey())) {
      await (window as any).aistudio.openSelectKey();
    }
    setIsGeneratingPoster(true);
    const prompt = `A cinematic, high-energy football match poster for a clash between Gemini FC (blue) and Neural United (red). Futuristic stadium, dynamic action, digital art style, 4k detail.`;
    try {
      const posterUrl = await generateTeamPoster(prompt, selectedRatio);
      if (posterUrl) setGeneratedPoster(posterUrl);
    } catch (error: any) {
      if (error?.message?.includes("Requested entity was not found")) await (window as any).aistudio.openSelectKey();
    } finally {
      setIsGeneratingPoster(false);
    }
  };

  const triggerFoul = (attacker: Player, defender: Player) => {
    setGameState(prev => ({ ...prev, matchStatus: 'Foul', isPaused: true }));
    setFoulTimer(120);
    updateCommentary("The whistle goes! Referee is coming over...");
  };

  const triggerPenalty = (team: 'Home' | 'Away') => {
    setGameState(prev => ({ ...prev, matchStatus: 'Penalty', isPaused: false }));
    setBall({ pos: { x: PITCH_WIDTH - 200, y: PITCH_HEIGHT / 2 }, vel: { x: 0, y: 0 }, radius: BALL_RADIUS });
    setPlayers(prev => prev.map(p => {
      if (p.isUserControlled) return { ...p, pos: { x: PITCH_WIDTH - 240, y: PITCH_HEIGHT / 2 }, hasBall: true };
      if (p.team === 'Away' && p.number === 5) return { ...p, pos: { x: PITCH_WIDTH - 50, y: PITCH_HEIGHT / 2 } };
      return { ...p, pos: { x: PITCH_WIDTH / 2, y: p.pos.y } };
    }));
    updateCommentary("PENALTY! The ultimate drama in football!");
  };

  const update = useCallback(() => {
    if (gameState.isPaused || gameState.matchStatus === 'Menu' || gameState.matchStatus === 'Finished') {
      if (gameState.matchStatus === 'Foul') {
        setFoulTimer(t => {
          if (t <= 1) {
            if (Math.random() > 0.5) triggerPenalty('Home');
            else setGameState(prev => ({ ...prev, matchStatus: 'Playing', isPaused: false }));
            return 0;
          }
          return t - 1;
        });
      }
      return;
    }

    setRefereePos(prev => ({
      x: prev.x + (ball.pos.x - prev.x) * 0.02,
      y: prev.y + (ball.pos.y - 100 - prev.y) * 0.02
    }));

    setPlayers(prevPlayers => {
      const newPlayers = prevPlayers.map(p => {
        if (p.isSentOff) return p;
        let vx = 0, vy = 0;
        const speedModifier = 0.5 + 0.5 * (p.stamina / 100);
        const effectiveSpeed = p.speed * speedModifier;

        if (p.isUserControlled) {
          vx = userInput.x * effectiveSpeed;
          vy = userInput.y * effectiveSpeed;
        } else {
          const target = p.team === 'Away' ? ball.pos : { x: p.pos.x, y: p.pos.y };
          const dx = target.x - p.pos.x;
          const dy = target.y - p.pos.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > 5) {
            vx = (dx / dist) * effectiveSpeed;
            vy = (dy / dist) * effectiveSpeed;
          }
        }

        const moving = Math.abs(vx) > 0.1 || Math.abs(vy) > 0.1;
        let newMoveCycle = moving ? (p.moveCycle + 0.15) % (Math.PI * 2) : 0;
        let newKickAnim = p.kickAnim > 0 ? p.kickAnim - 1 : 0;
        let newStamina = moving ? Math.max(0, p.stamina - 0.08) : Math.min(100, p.stamina + 0.04);

        if (p.hasBall) {
          setBall(b => ({ ...b, pos: { x: p.pos.x + vx * 2, y: p.pos.y + vy * 2 }, vel: { x: vx, y: vy } }));
        }

        const dxB = p.pos.x - ball.pos.x;
        const dyB = p.pos.y - ball.pos.y;
        if (Math.sqrt(dxB * dxB + dyB * dyB) < PLAYER_RADIUS + BALL_RADIUS) {
          if (!prevPlayers.some(other => other.hasBall)) p.hasBall = true;
        }

        prevPlayers.forEach(other => {
          if (p.id !== other.id && p.team !== other.team) {
            const dxP = p.pos.x - other.pos.x;
            const dyP = p.pos.y - other.pos.y;
            if (Math.sqrt(dxP * dxP + dyP * dyP) < PLAYER_RADIUS * 2) {
              const relVel = Math.sqrt(Math.pow(vx - other.vel.x, 2) + Math.pow(vy - other.vel.y, 2));
              if (relVel > 2 && Math.random() < 0.05) triggerFoul(p, other);
            }
          }
        });

        return { ...p, moveCycle: newMoveCycle, kickAnim: newKickAnim, stamina: newStamina, vel: { x: vx, y: vy }, pos: { x: Math.max(PLAYER_RADIUS, Math.min(PITCH_WIDTH - PLAYER_RADIUS, p.pos.x + vx)), y: Math.max(PLAYER_RADIUS, Math.min(PITCH_HEIGHT - PLAYER_RADIUS, p.pos.y + vy)) } };
      });
      return newPlayers;
    });

    setBall(b => {
      const nextPos = { x: b.pos.x + b.vel.x, y: b.pos.y + b.vel.y };
      let nextVel = { x: b.vel.x * FRICTION, y: b.vel.y * FRICTION };
      const goalYStart = (PITCH_HEIGHT - GOAL_WIDTH) / 2;
      const goalYEnd = (PITCH_HEIGHT + GOAL_WIDTH) / 2;

      if (nextPos.x < BALL_RADIUS) {
        if (nextPos.y > goalYStart && nextPos.y < goalYEnd) {
          setGameState(s => ({ ...s, scoreAway: s.scoreAway + 1, matchStatus: 'Playing' }));
          updateCommentary("GOAL! Neural United find the net!");
          return { pos: { x: PITCH_WIDTH / 2, y: PITCH_HEIGHT / 2 }, vel: { x: 0, y: 0 }, radius: BALL_RADIUS };
        }
        nextVel.x *= -0.5; nextPos.x = BALL_RADIUS;
      }

      if (nextPos.x > PITCH_WIDTH - BALL_RADIUS) {
        if (nextPos.y > goalYStart && nextPos.y < goalYEnd) {
          setGameState(s => ({ ...s, scoreHome: s.scoreHome + 1, matchStatus: 'Playing' }));
          updateCommentary("GOAL! A clinical finish by Gemini FC!");
          return { pos: { x: PITCH_WIDTH / 2, y: PITCH_HEIGHT / 2 }, vel: { x: 0, y: 0 }, radius: BALL_RADIUS };
        }
        nextVel.x *= -0.5; nextPos.x = PITCH_WIDTH - BALL_RADIUS;
      }

      if (nextPos.y < BALL_RADIUS || nextPos.y > PITCH_HEIGHT - BALL_RADIUS) {
        nextVel.y *= -0.5; nextPos.y = nextPos.y < BALL_RADIUS ? BALL_RADIUS : PITCH_HEIGHT - BALL_RADIUS;
      }
      return { ...b, pos: nextPos, vel: nextVel };
    });

    setGameState(prev => {
      if (prev.timeLeft <= 0) {
        updateCommentary("And that's the final whistle!");
        return { ...prev, matchStatus: 'Finished' };
      }
      return { ...prev, timeLeft: prev.timeLeft - 1/60 };
    });
  }, [gameState, userInput, ball.pos, foulTimer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (time: number) => {
      update();
      ctx.clearRect(-200, -200, PITCH_WIDTH + 400, PITCH_HEIGHT + 400);

      // Draw Crowd
      fans.forEach(fan => {
        const bob = Math.sin(time / 200 + fan.offset) * 3;
        ctx.fillStyle = fan.color;
        ctx.beginPath();
        ctx.arc(fan.x, fan.y + bob, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Shadow overlay for stands
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(-200, -200, PITCH_WIDTH + 400, 180); // top stand shadow
      ctx.fillRect(-200, PITCH_HEIGHT + 20, PITCH_WIDTH + 400, 180); // bottom

      // Pitch
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, PITCH_WIDTH, PITCH_HEIGHT);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, PITCH_WIDTH - 40, PITCH_HEIGHT - 40);
      ctx.beginPath(); ctx.moveTo(PITCH_WIDTH / 2, 20); ctx.lineTo(PITCH_WIDTH / 2, PITCH_HEIGHT - 20); ctx.stroke();
      ctx.beginPath(); ctx.arc(PITCH_WIDTH / 2, PITCH_HEIGHT / 2, 80, 0, Math.PI * 2); ctx.stroke();
      const goalY = (PITCH_HEIGHT - GOAL_WIDTH) / 2;
      ctx.strokeRect(-10, goalY, 30, GOAL_WIDTH); ctx.strokeRect(PITCH_WIDTH - 20, goalY, 30, GOAL_WIDTH);

      // Referee
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(refereePos.x, refereePos.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.fillRect(refereePos.x - 6, refereePos.y + 8, 12, 4);

      if (gameState.matchStatus === 'Foul') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.4)'; ctx.beginPath(); ctx.arc(ball.pos.x, ball.pos.y, 60, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 40px Orbitron'; ctx.textAlign = 'center'; ctx.fillText("WHISTLE! FOUL!", PITCH_WIDTH / 2, PITCH_HEIGHT / 2);
      }

      // Players
      players.forEach(p => {
        if (p.isSentOff) return;
        const bobbing = Math.sin(p.moveCycle) * 3;
        const kickScale = p.kickAnim > 0 ? 1.4 : 1.0;
        const radius = PLAYER_RADIUS * kickScale;
        if (p.moveCycle > 0) {
          const legOffset = Math.sin(p.moveCycle) * 10;
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath(); ctx.arc(p.pos.x - 8, p.pos.y + legOffset, 5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(p.pos.x + 8, p.pos.y - legOffset, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.arc(p.pos.x, p.pos.y + bobbing, radius, 0, Math.PI * 2);
        ctx.fillStyle = p.team === 'Home' ? TEAMS.Home.color : TEAMS.Away.color; ctx.fill();
        if (p.isUserControlled) {
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(p.pos.x, p.pos.y - 35 + bobbing); ctx.lineTo(p.pos.x - 5, p.pos.y - 45 + bobbing); ctx.lineTo(p.pos.x + 5, p.pos.y - 45 + bobbing); ctx.fillStyle = '#fbbf24'; ctx.fill();
        }
        const barWidth = 30;
        const staminaColor = p.stamina > 50 ? '#22c55e' : (p.stamina > 20 ? '#eab308' : '#ef4444');
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(p.pos.x - barWidth / 2, p.pos.y - 45 + bobbing, barWidth, 4);
        ctx.fillStyle = staminaColor; ctx.fillRect(p.pos.x - barWidth / 2, p.pos.y - 45 + bobbing, barWidth * (p.stamina / 100), 4);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.number.toString(), p.pos.x, p.pos.y - 25 + bobbing);
        ctx.shadowBlur = 0;
      });

      // Ball
      ctx.beginPath(); ctx.arc(ball.pos.x, ball.pos.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.shadowBlur = 15; ctx.shadowColor = '#fff'; ctx.fill(); ctx.shadowBlur = 0;

      gameLoopRef.current = requestAnimationFrame(render);
    };

    gameLoopRef.current = requestAnimationFrame(render);
    return () => { if (gameLoopRef.current !== null) cancelAnimationFrame(gameLoopRef.current); };
  }, [players, ball, update, gameState.matchStatus, refereePos, fans]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') handleShoot();
      if (e.key === 'ArrowUp' || e.key === 'w') setUserInput(prev => ({ ...prev, y: -1 }));
      if (e.key === 'ArrowDown' || e.key === 's') setUserInput(prev => ({ ...prev, y: 1 }));
      if (e.key === 'ArrowLeft' || e.key === 'a') setUserInput(prev => ({ ...prev, x: -1 }));
      if (e.key === 'ArrowRight' || e.key === 'd') setUserInput(prev => ({ ...prev, x: 1 }));
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(e.key)) setUserInput(prev => ({ ...prev, y: 0 }));
      if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) setUserInput(prev => ({ ...prev, x: 0 }));
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => { window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp); };
  }, [gameState.matchStatus]);

  return (
    <div className="relative w-screen h-screen bg-neutral-950 flex flex-col items-center justify-center overflow-hidden text-white">
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10 w-full max-w-lg px-4">
        <div className="bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl p-4 flex items-center justify-between shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold">GFC</div>
            <span className="font-sport text-2xl">{gameState.scoreHome}</span>
          </div>
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-[10px] uppercase tracking-tighter opacity-50">Live</span>
            </div>
            <span className="font-sport text-xl">{Math.floor(gameState.timeLeft / 60)}:{(Math.floor(gameState.timeLeft % 60)).toString().padStart(2, '0')}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-sport text-2xl">{gameState.scoreAway}</span>
            <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center font-bold">NUT</div>
          </div>
        </div>
      </div>

      <div className="absolute top-32 left-1/2 -translate-x-1/2 z-10 w-full max-w-xl px-4 text-center">
        <div className="bg-blue-500/10 border border-blue-500/20 backdrop-blur-md rounded-full px-6 py-2 shadow-inner">
          <p className="text-sm italic text-blue-200 line-clamp-1">🎙️ {gameState.commentary}</p>
        </div>
      </div>

      <div className="relative border-[10px] border-white/10 rounded-3xl overflow-hidden shadow-[0_0_100px_rgba(34,197,94,0.1)] max-w-[95vw] aspect-[3/2] bg-emerald-950">
        <canvas ref={canvasRef} width={PITCH_WIDTH} height={PITCH_HEIGHT} className="w-full h-full object-contain cursor-crosshair" />
      </div>

      <div className="absolute bottom-8 left-8 z-20"><Joystick onMove={setUserInput} /></div>
      <div className="absolute bottom-8 right-8 z-20"><button onClick={handleShoot} className="w-20 h-20 rounded-full bg-red-600/40 backdrop-blur-xl border border-red-400/50 flex items-center justify-center active:scale-90 transition-all shadow-lg hover:bg-red-600/60"><span className="font-sport font-bold text-xs">ACTION</span></button></div>

      {gameState.matchStatus === 'Menu' && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-fade-in">
          <div className="w-32 h-32 mb-6 bg-blue-600 rounded-full flex items-center justify-center shadow-2xl border-4 border-blue-400"><span className="text-5xl">⚽</span></div>
          <h1 className="text-6xl font-sport font-bold mb-2 bg-gradient-to-r from-blue-400 via-emerald-400 to-emerald-600 bg-clip-text text-transparent">PRO SOCCER 2025</h1>
          <p className="text-white/30 mb-12 tracking-[0.5em] uppercase text-xs">A Gemini Intelligence Powered Experience</p>
          <div className="grid grid-cols-2 gap-4 w-full max-w-md mb-12">
            <div onClick={initPlayers} className="p-6 bg-white/5 rounded-2xl border border-white/10 hover:bg-blue-600/20 hover:border-blue-400 transition-all cursor-pointer group">
              <div className="text-blue-400 mb-2 group-hover:scale-110 transition-transform text-2xl">🏟️</div>
              <div className="font-sport text-sm mb-1">Kick Off</div>
              <div className="text-[10px] text-white/40">Quick Match vs AI</div>
            </div>
            <div onClick={() => setGameState({...gameState, matchStatus: 'Gallery'})} className="p-6 bg-white/5 rounded-2xl border border-white/10 hover:bg-purple-600/20 hover:border-purple-400 transition-all cursor-pointer group">
              <div className="text-purple-400 mb-2 group-hover:scale-110 transition-transform text-2xl">📸</div>
              <div className="font-sport text-sm mb-1">Fan Zone</div>
              <div className="text-[10px] text-white/40">AI Generated Art</div>
            </div>
          </div>
          <button onClick={async () => {
             const advice = await getTacticalAdvice(gameState.scoreHome, gameState.scoreAway, gameState.timeLeft);
             setTacticalAdvice(advice);
          }} className="mb-4 text-emerald-400 text-xs font-sport hover:text-emerald-200 transition-colors uppercase tracking-widest">Consult Technical Director</button>
          {tacticalAdvice && <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl max-w-sm mb-4 animate-slide-up"><p className="text-[11px] leading-relaxed italic text-emerald-100">{tacticalAdvice}</p></div>}
        </div>
      )}

      {gameState.matchStatus === 'Gallery' && (
        <div className="absolute inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-6 animate-fade-in">
          <h2 className="text-3xl font-sport mb-8 tracking-widest text-emerald-400">GEMINI MEDIA SUITE</h2>
          <div className="w-full max-w-lg bg-neutral-900 p-8 rounded-[2rem] border border-white/10 flex flex-col items-center gap-6 shadow-2xl">
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              {["1:1", "3:4", "4:3", "9:16", "16:9"].map(r => (
                <button key={r} onClick={() => setSelectedRatio(r)} className={`px-4 py-2 text-[10px] font-sport rounded-lg border transition-all ${selectedRatio === r ? 'bg-emerald-600 border-emerald-400 shadow-lg' : 'border-white/10'}`}>{r}</button>
              ))}
            </div>
            <button disabled={isGeneratingPoster} onClick={handleGeneratePoster} className="w-full py-4 bg-gradient-to-r from-blue-600 to-emerald-600 rounded-xl font-sport tracking-widest hover:brightness-110 disabled:opacity-50 transition-all shadow-xl">{isGeneratingPoster ? "Synthesizing Image..." : "GENERATE MATCH ART"}</button>
            {generatedPoster && (
              <div className="mt-4 flex flex-col items-center gap-4 animate-scale-in">
                <img src={generatedPoster} alt="Team Poster" className="max-h-[350px] rounded-2xl shadow-2xl border border-white/10" />
                <button onClick={() => setGeneratedPoster(null)} className="text-[10px] font-sport text-white/30 hover:text-white transition-colors uppercase">Discard Draft</button>
              </div>
            )}
          </div>
          <button onClick={() => setGameState({...gameState, matchStatus: 'Menu'})} className="mt-8 font-sport text-xs text-white/20 hover:text-white transition-colors uppercase tracking-widest">Return to Base</button>
        </div>
      )}

      {gameState.matchStatus === 'Finished' && (
        <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-2xl flex flex-col items-center justify-center p-6 animate-fade-in">
          <h2 className="text-5xl font-sport mb-12 tracking-tighter text-white/90">FULL TIME</h2>
          <div className="flex items-center gap-16 mb-16 bg-white/5 p-12 rounded-[3rem] border border-white/10 shadow-2xl">
            <div className="text-center">
              <div className="text-8xl font-bold text-blue-500 mb-2">{gameState.scoreHome}</div>
              <div className="text-sm font-sport uppercase opacity-40">Gemini FC</div>
            </div>
            <div className="text-center">
              <div className="text-8xl font-bold text-red-500 mb-2">{gameState.scoreAway}</div>
              <div className="text-sm font-sport uppercase opacity-40">Neural United</div>
            </div>
          </div>
          <button onClick={initPlayers} className="px-16 py-5 bg-blue-600 rounded-full font-sport tracking-widest shadow-2xl transition-all">REPLAY MATCH</button>
        </div>
      )}

      {gameState.matchStatus === 'Penalty' && (
        <div className="absolute bottom-32 left-1/2 -translate-x-1/2 z-40 bg-red-600/80 px-8 py-3 rounded-full font-sport text-xs animate-bounce border-2 border-red-400">PENALTY! TAP ACTION TO SHOOT!</div>
      )}
    </div>
  );
};

export default App;
