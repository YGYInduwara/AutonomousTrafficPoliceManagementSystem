import { NextResponse } from 'next/server';
import { getTrafficSettingModel } from '@/models/TrafficSetting';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const key = searchParams.get('key');

    const TrafficSetting = await getTrafficSettingModel();

    let query = {};
    if (category) {
      query = { category: category.toUpperCase() };
    }
    if (key) {
      query = { ...query, settingKey: key };
    }

    const settings = await TrafficSetting.find(query).sort({ category: 1, settingKey: 1 });

    return NextResponse.json({
      success: true,
      data: settings
    });

  } catch (error) {
    console.error('GET settings error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch settings',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { key, value, category = 'GENERAL', description } = body;

    if (!key || value === undefined) {
      return NextResponse.json({
        success: false,
        error: 'key and value are required'
      }, { status: 400 });
    }

    const TrafficSetting = await getTrafficSettingModel();

    // Update or create setting
    const setting = await TrafficSetting.findOneAndUpdate(
      { settingKey: key },
      {
        settingKey: key,
        settingValue: value,
        category: category.toUpperCase(),
        description,
        updatedAt: new Date()
      },
      {
        upsert: true,
        new: true
      }
    );

    return NextResponse.json({
      success: true,
      data: setting
    });

  } catch (error) {
    console.error('POST settings error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to update setting',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');

    if (!key) {
      return NextResponse.json({
        success: false,
        error: 'key is required'
      }, { status: 400 });
    }

    const TrafficSetting = await getTrafficSettingModel();
    const deletedSetting = await TrafficSetting.findOneAndDelete({ settingKey: key });

    if (!deletedSetting) {
      return NextResponse.json({
        success: false,
        error: 'Setting not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: deletedSetting
    });

  } catch (error) {
    console.error('DELETE settings error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to delete setting',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
