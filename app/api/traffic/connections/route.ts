import { NextRequest, NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

export async function GET(request: Request) {
  try {
    const Junction = await getJunctionModel();
    
    // Get all junctions and extract their connections
    const junctions = await Junction.find({}).lean();
    const connections: any[] = [];
    
    junctions.forEach((junction: any) => {
      if (junction.connectedJunctions && Array.isArray(junction.connectedJunctions)) {
        junction.connectedJunctions.forEach((conn: any) => {
          connections.push({
            fromJunctionId: junction.junctionId,
            fromJunctionName: junction.name,
            toJunctionId: conn.junctionId,
            direction: conn.direction,
            distance: conn.distance,
            estimatedTravelTime: conn.estimatedTravelTime
          });
        });
      }
    });

    return NextResponse.json({
      success: true,
      data: connections,
      count: connections.length
    });

  } catch (error: any) {
    console.error('GET connections error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch connections' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fromJunction, toJunction, direction, distance } = body;

    if (!fromJunction || !toJunction || !direction || !distance) {
      return NextResponse.json(
        { success: false, error: 'fromJunction, toJunction, direction, and distance are required' },
        { status: 400 }
      );
    }

    // Update junction with new connection
    const Junction = await getJunctionModel();
    
    const fromJunctionDoc = await Junction.findOne({ junctionId: fromJunction });
    
    if (!fromJunctionDoc) {
      return NextResponse.json(
        { success: false, error: 'From junction not found' },
        { status: 404 }
      );
    }

    // Add connection to connectedJunctions array
    if (!fromJunctionDoc.connectedJunctions) {
      fromJunctionDoc.connectedJunctions = [];
    }
    
    // Check if connection already exists
    const connectionExists = fromJunctionDoc.connectedJunctions.some(
      (c: any) => c.junctionId === toJunction && c.direction === direction
    );
    
    if (connectionExists) {
      return NextResponse.json(
        { success: false, error: 'Connection already exists' },
        { status: 400 }
      );
    }

    fromJunctionDoc.connectedJunctions.push({
      junctionId: toJunction,
      direction,
      distance,
      estimatedTravelTime: Math.round((distance / 1000) / 40 * 3600) // ~40 km/h average
    });
    
    await fromJunctionDoc.save();

    return NextResponse.json({
      success: true,
      message: 'Connection added successfully',
      data: { fromJunction, toJunction, direction, distance }
    });

  } catch (error: any) {
    console.error('POST connections error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to add connection' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const params = new URL(request.url).searchParams;
    const fromJunction = params.get('fromJunction');
    const toJunction = params.get('toJunction');

    if (!fromJunction || !toJunction) {
      return NextResponse.json(
        { success: false, error: 'fromJunction and toJunction are required' },
        { status: 400 }
      );
    }

    const Junction = await getJunctionModel();
    const junction = await Junction.findOne({ junctionId: fromJunction });

    if (!junction) {
      return NextResponse.json(
        { success: false, error: 'Junction not found' },
        { status: 404 }
      );
    }

    // Remove connection from array
    junction.connectedJunctions = junction.connectedJunctions.filter(
      (c: any) => c.junctionId !== toJunction
    );
    await junction.save();

    return NextResponse.json({
      success: true,
      message: 'Connection deleted successfully'
    });

  } catch (error: any) {
    console.error('DELETE connections error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete connection' },
      { status: 500 }
    );
  }
}
