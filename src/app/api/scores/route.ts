import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// In-memory storage for scores (in production, use a real database)
const userScores = new Map<number, { highScore: number; lastUpdated: number }>();

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json() as { fid: number; score: number };
    const { fid, score } = body;

    if (!fid || typeof score !== 'number') {
      return NextResponse.json({ error: 'Invalid data' }, { status: 400 });
    }

    const currentData = userScores.get(fid);
    
    // Only update if it's a new high score
    if (!currentData || score > currentData.highScore) {
      userScores.set(fid, {
        highScore: score,
        lastUpdated: Date.now(),
      });

      return NextResponse.json({
        success: true,
        highScore: score,
        isNewRecord: true,
      });
    }

    return NextResponse.json({
      success: true,
      highScore: currentData.highScore,
      isNewRecord: false,
    });
  } catch (error) {
    console.error('Error saving score:', error);
    return NextResponse.json({ error: 'Failed to save score' }, { status: 500 });
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fidParam = searchParams.get('fid');

    if (!fidParam) {
      return NextResponse.json({ error: 'FID required' }, { status: 400 });
    }

    const fid = parseInt(fidParam, 10);
    const data = userScores.get(fid);

    if (!data) {
      return NextResponse.json({ highScore: 0 });
    }

    return NextResponse.json({ highScore: data.highScore });
  } catch (error) {
    console.error('Error fetching score:', error);
    return NextResponse.json({ error: 'Failed to fetch score' }, { status: 500 });
  }
}
