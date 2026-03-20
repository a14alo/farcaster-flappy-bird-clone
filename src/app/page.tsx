'use client';

import React, { useEffect, useState } from 'react';
import { sdk } from '@farcaster/miniapp-sdk';
import { FlappyBird } from '@/components/FlappyBird';
import type { FarcasterUser } from '@/lib/game-state';
import { Button } from '@/components/ui/button';

export default function Home(): JSX.Element {
  const [user, setUser] = useState<FarcasterUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState<boolean>(false);

  useEffect(() => {
    const initSDK = async (): Promise<void> => {
      try {
        await sdk.actions.ready();
        setSdkReady(true);
        
        // Try to get user data if already authenticated
        try {
          // First try to get context from Farcaster
          const context = await sdk.context;
          if (context?.user?.fid) {
            setUser({
              fid: context.user.fid,
              username: context.user.username || `user-${context.user.fid}`,
              displayName: context.user.displayName || `User ${context.user.fid}`,
              pfpUrl: context.user.pfpUrl,
            });
            return;
          }
          
          // Fallback to Quick Auth
          const res = await sdk.quickAuth.fetch('/api/auth/me');
          if (res.ok) {
            const userData = await res.json() as FarcasterUser;
            setUser(userData);
          }
        } catch (err) {
          // Silent fail - user just not authenticated
          console.log('Not authenticated');
        }
      } catch (err) {
        console.error('SDK init error:', err);
        setSdkReady(true); // Still allow game to load
      }
    };

    initSDK();
  }, []);

  const handleConnect = async (): Promise<void> => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Check if already signed in
      const context = await sdk.context;
      if (context?.user?.fid) {
        // User is already signed in through Farcaster
        setUser({
          fid: context.user.fid,
          username: context.user.username || `user-${context.user.fid}`,
          displayName: context.user.displayName || `User ${context.user.fid}`,
          pfpUrl: context.user.pfpUrl,
        });
        setIsLoading(false);
        return;
      }
      
      // Try Quick Auth
      const res = await sdk.quickAuth.fetch('/api/auth/me');
      if (res.ok) {
        const userData = await res.json() as FarcasterUser;
        setUser(userData);
      } else {
        setError('Please open this app in Farcaster to connect your wallet');
      }
    } catch (err) {
      console.error('Connection error:', err);
      setError('Please open this app in Farcaster to connect your wallet');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-100 to-blue-200">
      {!user && sdkReady && (
        <div className="fixed top-4 right-4 z-20">
          <Button
            onClick={handleConnect}
            disabled={isLoading}
            className="bg-purple-600 hover:bg-purple-700 text-white font-semibold"
          >
            {isLoading ? 'Connecting...' : 'Connect Wallet'}
          </Button>
        </div>
      )}
      {error && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded z-20">
          {error}
        </div>
      )}
      <FlappyBird user={user} />
    </div>
  );
}
