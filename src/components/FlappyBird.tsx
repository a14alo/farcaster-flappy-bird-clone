'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { sdk } from '@farcaster/miniapp-sdk';
import type { GameState, Pipe, FarcasterUser } from '@/lib/game-state';
import { Button } from '@/components/ui/button';

interface FlappyBirdProps {
  user: FarcasterUser | null;
}

export function FlappyBird({ user }: FlappyBirdProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    bird: { x: 100, y: 250, velocity: 0, radius: 20 },
    pipes: [],
    score: 0,
    isPlaying: false,
    gameOver: false,
  });
  const [highScore, setHighScore] = useState<number>(0);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showShareButton, setShowShareButton] = useState<boolean>(false);
  const gameStateRef = useRef<GameState>(gameState);
  const animationFrameRef = useRef<number>(0);
  const wingRotation = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  // Load user's high score when they connect
  useEffect(() => {
    const loadHighScore = async (): Promise<void> => {
      if (user?.fid) {
        try {
          const response = await fetch(`/api/scores?fid=${user.fid}`);
          if (response.ok) {
            const data = await response.json() as { highScore: number };
            setHighScore(data.highScore || 0);
          }
        } catch (error) {
          console.error('Failed to load high score:', error);
        }
      }
    };

    loadHighScore();
  }, [user]);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
    const handleResize = (): void => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (showControls) {
      const timer = setTimeout(() => setShowControls(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showControls]);

  const saveScore = useCallback(async (score: number): Promise<void> => {
    if (!user?.fid) return;

    setIsSaving(true);
    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fid: user.fid, score }),
      });

      if (response.ok) {
        const data = await response.json() as { highScore: number; isNewRecord: boolean };
        if (data.isNewRecord) {
          setHighScore(data.highScore);
        }
      }
    } catch (error) {
      console.error('Failed to save score:', error);
    } finally {
      setIsSaving(false);
    }
  }, [user]);

  const handleShare = useCallback(async (): Promise<void> => {
    try {
      const appUrl = window.location.href;
      const shareText = `I just scored ${gameState.score} points in Flappy Bird! 🐦\n\nCan you beat my score? Play now!`;

      await sdk.actions.openUrl(
        `https://warpcast.com/~/compose?text=${encodeURIComponent(shareText)}&embeds[]=${encodeURIComponent(appUrl)}`
      );
    } catch (error) {
      console.error('Failed to share:', error);
    }
  }, [gameState.score]);

  const jump = useCallback(() => {
    setGameState((prev: GameState) => {
      if (prev.gameOver) return prev;
      return {
        ...prev,
        bird: { ...prev.bird, velocity: -10 },
        isPlaying: true,
      };
    });
  }, []);

  const resetGame = useCallback(() => {
    setGameState({
      bird: { x: 100, y: 250, velocity: 0, radius: 20 },
      pipes: [],
      score: 0,
      isPlaying: false,
      gameOver: false,
    });
    setShowControls(true);
    setShowShareButton(false);
  }, []);

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent): void => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (gameStateRef.current.gameOver) {
          resetGame();
        } else {
          jump();
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [jump, resetGame]);

  const handleCanvasClick = useCallback(() => {
    if (gameStateRef.current.gameOver) {
      resetGame();
    } else {
      jump();
    }
  }, [jump, resetGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const GRAVITY = 0.6;
    const PIPE_WIDTH = 60;
    const PIPE_GAP = 150;
    const PIPE_SPEED = 3;
    const SPAWN_INTERVAL = 1500;
    const TARGET_FPS = 60;
    const FIXED_TIME_STEP = 1000 / TARGET_FPS;

    let lastPipeTime = Date.now();

    const gameLoop = (): void => {
      const current = gameStateRef.current;
      if (!current.isPlaying || current.gameOver) {
        lastFrameTimeRef.current = Date.now();
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      const currentTime = Date.now();
      const deltaTime = Math.min(currentTime - lastFrameTimeRef.current, 100);
      lastFrameTimeRef.current = currentTime;
      const timeScale = deltaTime / FIXED_TIME_STEP;

      const newBird = { ...current.bird };
      newBird.velocity += GRAVITY * timeScale;
      newBird.y += newBird.velocity * timeScale;

      if (newBird.y + newBird.radius > canvas.height || newBird.y - newBird.radius < 0) {
        setGameState((prev: GameState) => {
          if (prev.score > highScore) {
            setHighScore(prev.score);
            saveScore(prev.score);
          }
          setShowShareButton(prev.score > 0);
          return { ...prev, gameOver: true };
        });
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      const newPipes: Pipe[] = [...current.pipes];
      const now = Date.now();

      if (now - lastPipeTime > SPAWN_INTERVAL) {
        const topHeight = Math.random() * (canvas.height - PIPE_GAP - 100) + 50;
        newPipes.push({
          x: canvas.width,
          topHeight,
          bottomY: topHeight + PIPE_GAP,
          gap: PIPE_GAP,
          passed: false,
        });
        lastPipeTime = now;
      }

      let newScore = current.score;
      let collision = false;

      for (let i = newPipes.length - 1; i >= 0; i--) {
        const pipe = newPipes[i];
        pipe.x -= PIPE_SPEED * timeScale;

        if (pipe.x + PIPE_WIDTH < 0) {
          newPipes.splice(i, 1);
          continue;
        }

        if (!pipe.passed && pipe.x + PIPE_WIDTH < newBird.x - newBird.radius) {
          pipe.passed = true;
          newScore++;
        }

        if (
          newBird.x + newBird.radius > pipe.x &&
          newBird.x - newBird.radius < pipe.x + PIPE_WIDTH
        ) {
          if (
            newBird.y - newBird.radius < pipe.topHeight ||
            newBird.y + newBird.radius > pipe.bottomY
          ) {
            collision = true;
          }
        }
      }

      if (collision) {
        setGameState((prev: GameState) => {
          if (prev.score > highScore) {
            setHighScore(prev.score);
            saveScore(prev.score);
          }
          setShowShareButton(prev.score > 0);
          return { ...prev, gameOver: true };
        });
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      setGameState((prev: GameState) => ({
        ...prev,
        bird: newBird,
        pipes: newPipes,
        score: newScore,
      }));

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [highScore, saveScore]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Animate wing rotation
    wingRotation.current = (wingRotation.current + 0.2) % (Math.PI * 2);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Sky gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(1, '#E0F6FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Pipes
    gameState.pipes.forEach((pipe: Pipe) => {
      ctx.fillStyle = '#2ECC71';
      ctx.fillRect(pipe.x, 0, 60, pipe.topHeight);
      ctx.fillRect(pipe.x, pipe.bottomY, 60, canvas.height - pipe.bottomY);

      ctx.fillStyle = '#27AE60';
      ctx.fillRect(pipe.x, pipe.topHeight - 20, 60, 20);
      ctx.fillRect(pipe.x, pipe.bottomY, 60, 20);
    });

    const birdX = gameState.bird.x;
    const birdY = gameState.bird.y;
    const birdRadius = gameState.bird.radius;

    // Bird shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(birdX + 2, birdY + 2, birdRadius, birdRadius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bird body - purple with gradient
    const birdGradient = ctx.createRadialGradient(
      birdX - 5,
      birdY - 5,
      birdRadius * 0.3,
      birdX,
      birdY,
      birdRadius
    );
    birdGradient.addColorStop(0, '#B794F6');
    birdGradient.addColorStop(1, '#7C3AED');
    ctx.fillStyle = birdGradient;
    ctx.beginPath();
    ctx.arc(birdX, birdY, birdRadius, 0, Math.PI * 2);
    ctx.fill();

    // Bird outline
    ctx.strokeStyle = '#5B21B6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(birdX, birdY, birdRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Left wing
    ctx.fillStyle = '#9333EA';
    ctx.save();
    ctx.translate(birdX - 8, birdY);
    ctx.rotate(Math.sin(wingRotation.current) * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right wing
    ctx.save();
    ctx.translate(birdX + 8, birdY);
    ctx.rotate(-Math.sin(wingRotation.current) * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Beak
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(birdX + birdRadius, birdY);
    ctx.lineTo(birdX + birdRadius + 12, birdY - 4);
    ctx.lineTo(birdX + birdRadius + 12, birdY + 4);
    ctx.closePath();
    ctx.fill();

    // Eye white
    ctx.fillStyle = '#FFF';
    ctx.beginPath();
    ctx.arc(birdX + 8, birdY - 5, 5, 0, Math.PI * 2);
    ctx.fill();

    // Eye pupil
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(birdX + 10, birdY - 5, 3, 0, Math.PI * 2);
    ctx.fill();

    // Eye shine
    ctx.fillStyle = '#FFF';
    ctx.beginPath();
    ctx.arc(birdX + 11, birdY - 6, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.ellipse(birdX, birdY + 8, birdRadius * 0.6, birdRadius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }, [gameState]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-blue-100 to-blue-200 p-4 pt-16">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-4">
            <div className="text-center bg-white rounded-lg px-4 py-2 shadow-md">
              <p className="text-sm text-gray-600">Score</p>
              <p className="text-2xl font-bold text-blue-600">{gameState.score}</p>
            </div>
            <div className="text-center bg-white rounded-lg px-4 py-2 shadow-md">
              <p className="text-sm text-gray-600">High Score</p>
              <p className="text-2xl font-bold text-purple-600">{highScore}</p>
            </div>
          </div>
          {user && (
            <div className="flex items-center gap-2 bg-white rounded-lg px-4 py-2 shadow-md">
              {user.pfpUrl && (
                <img
                  src={user.pfpUrl}
                  alt={user.displayName || 'User'}
                  className="w-8 h-8 rounded-full"
                />
              )}
              <div className="text-left">
                <p className="text-sm font-semibold">{user.displayName || user.username}</p>
                <p className="text-xs text-gray-600">FID: {user.fid}</p>
              </div>
            </div>
          )}
        </div>

        {showControls && !isMobile && (
          <div className="absolute top-20 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-70 text-white px-4 py-3 rounded-lg text-sm shadow-lg z-10">
            <p className="font-semibold mb-1">Controls:</p>
            <p>Space / ↑ / W - Jump</p>
            <p>Click - Jump</p>
          </div>
        )}

        {showControls && isMobile && (
          <div className="absolute top-20 left-4 bg-black bg-opacity-70 text-white px-4 py-3 rounded-lg text-sm shadow-lg z-10">
            <p className="font-semibold mb-1">Controls:</p>
            <p>Tap screen to jump</p>
          </div>
        )}

        <div className="relative">
          <canvas
            ref={canvasRef}
            width={600}
            height={500}
            onClick={handleCanvasClick}
            className="border-4 border-white rounded-lg shadow-2xl cursor-pointer w-full max-w-full h-auto"
          />

          {!gameState.isPlaying && !gameState.gameOver && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-white bg-opacity-90 rounded-lg p-8 text-center shadow-2xl">
                <h2 className="text-3xl font-bold mb-4 text-gray-800">Flappy Bird</h2>
                <p className="text-gray-600 mb-4">
                  {isMobile ? 'Tap to start!' : 'Press Space or Click to start!'}
                </p>
              </div>
            </div>
          )}

          {gameState.gameOver && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-white bg-opacity-95 rounded-lg p-8 text-center shadow-2xl max-w-sm mx-auto">
                <h2 className="text-3xl font-bold mb-2 text-red-600">Game Over!</h2>
                <p className="text-xl mb-2">Score: {gameState.score}</p>
                <p className="text-lg mb-4 text-gray-600">High Score: {highScore}</p>
                
                {isSaving && (
                  <p className="text-sm text-purple-600 mb-4">Saving score...</p>
                )}
                
                {user && gameState.score > 0 && (
                  <p className="text-sm text-green-600 mb-4">
                    ✓ Score saved to your account!
                  </p>
                )}
                
                {showShareButton && (
                  <Button
                    onClick={handleShare}
                    className="mb-4 w-full bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    Share on Farcaster
                  </Button>
                )}
                
                <p className="text-gray-600">
                  {isMobile ? 'Tap to restart' : 'Press Space or Click to restart'}
                </p>
              </div>
            </div>
          )}
        </div>

        {isMobile && (
          <div className="mt-4 flex justify-center">
            <button
              onClick={jump}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-6 px-12 rounded-full shadow-lg active:scale-95 transition-transform text-xl"
            >
              TAP TO JUMP
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
