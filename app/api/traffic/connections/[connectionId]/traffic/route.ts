import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ connectionId: string }> }
) {
  try {
    const { connectionId } = await params;

    if (!connectionId) {
      return NextResponse.json(
        { success: false, error: 'Connection ID is required' },
        { status: 400 }
      );
    }

    const Junction = await getJunctionModel();
    
    // connectionId is expected to be in format "fromId-toId"
    const [fromId, toId] = connectionId.split('-');
    
    const junction = await Junction.findOne({ junctionId: fromId });
    if (!junction) {
      return NextResponse.json(
        { success: false, error: 'Junction not found' },
        { status: 404 }
      );
    }
    
    const connection = junction.connectedJunctions?.find(
      (c: any) => c.junctionId === toId
    );
    
    if (!connection) {
      return NextResponse.json(
        { success: false, error: 'Connection not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        fromJunctionId: fromId,
        toJunctionId: toId,
        ...connection
      }
    });

  } catch (error: any) {
    console.error('GET connection error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch connection' },
      { status: 500 }
    );
  }
}