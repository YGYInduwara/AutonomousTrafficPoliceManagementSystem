import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const junctionId = searchParams.get('junctionId');

  if (!junctionId) {
    return NextResponse.json({ success: false, error: 'junctionId is required' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: any) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      // Send initial data
      try {
        const VehicleCount = await getVehicleCountModel();
        const latest = await VehicleCount.find({ junctionId })
          .sort({ timestamp: -1 })
          .limit(20);
        sendEvent({ type: 'initial', data: latest });
      } catch (err: any) {
        sendEvent({ type: 'error', message: err.message });
      }

      // Poll every 5 seconds for new data
      let lastTimestamp = new Date();
      const interval = setInterval(async () => {
        if (closed) {
          clearInterval(interval);
          return;
        }
        try {
          const VehicleCount = await getVehicleCountModel();
          const newCounts = await VehicleCount.find({
            junctionId,
            timestamp: { $gt: lastTimestamp }
          }).sort({ timestamp: -1 });

          if (newCounts.length > 0) {
            lastTimestamp = newCounts[0].timestamp;
            sendEvent({ type: 'update', data: newCounts });
          } else {
            sendEvent({ type: 'heartbeat', timestamp: new Date().toISOString() });
          }
        } catch {
          // ignore polling errors
        }
      }, 5000);

      // Cleanup on abort
      request.signal.addEventListener('abort', () => {
        closed = true;
        clearInterval(interval);
        try { controller.close(); } catch {}
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
