import { NextResponse } from 'next/server';
import { getPoliceContactModel } from '@/models/PoliceContact';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const isOnDuty = searchParams.get('isOnDuty');

    const PoliceContact = await getPoliceContactModel();

    let query = {};
    if (junctionId) {
      query = { assignedJunctions: junctionId };
    }
    if (isOnDuty !== null) {
      query = { ...query, isOnDuty: isOnDuty === 'true' };
    }

    const policeContacts = await PoliceContact.find(query).sort({ name: 1 });

    return NextResponse.json({
      success: true,
      data: policeContacts
    });

  } catch (error) {
    console.error('GET police error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch police contacts',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, phone, email, shift, assignedJunctions, isOnDuty = true } = body;

    if (!name || !phone) {
      return NextResponse.json({
        success: false,
        error: 'name and phone are required'
      }, { status: 400 });
    }

    const PoliceContact = await getPoliceContactModel();
    const policeContact = new PoliceContact({
      name,
      phone,
      email,
      shift: shift?.toUpperCase() || 'MORNING',
      assignedJunctions: assignedJunctions || [],
      isOnDuty
    });

    await policeContact.save();

    return NextResponse.json({
      success: true,
      data: policeContact
    });

  } catch (error) {
    console.error('POST police error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to create police contact',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({
        success: false,
        error: 'id is required'
      }, { status: 400 });
    }

    const PoliceContact = await getPoliceContactModel();
    const updatedContact = await PoliceContact.findByIdAndUpdate(
      id,
      { ...updates, updatedAt: new Date() },
      { new: true }
    );

    if (!updatedContact) {
      return NextResponse.json({
        success: false,
        error: 'Police contact not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: updatedContact
    });

  } catch (error) {
    console.error('PUT police error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to update police contact',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({
        success: false,
        error: 'id is required'
      }, { status: 400 });
    }

    const PoliceContact = await getPoliceContactModel();
    const deletedContact = await PoliceContact.findByIdAndDelete(id);

    if (!deletedContact) {
      return NextResponse.json({
        success: false,
        error: 'Police contact not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: deletedContact
    });

  } catch (error) {
    console.error('DELETE police error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to delete police contact',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
