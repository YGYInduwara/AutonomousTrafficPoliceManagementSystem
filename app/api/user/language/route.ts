import { NextRequest, NextResponse } from 'next/server'
import connectDB from '@/lib/db'
import User from '@/models/User'
import AuditLog from '@/models/AuditLog'
import { verifyToken } from '@/lib/auth'
import mongoose from 'mongoose'

/**
 * PATCH /api/user/language
 * Update user's language preference
 */
export async function PATCH(request: NextRequest) {
  try {
    await connectDB()

    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      )
    }

    const decoded = verifyToken(token)
    if (!decoded || !decoded.userId) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { language_preference } = body

    // Validate language preference
    const validLanguages = ['en', 'si', 'ta']
    if (!language_preference || !validLanguages.includes(language_preference)) {
      return NextResponse.json(
        { success: false, message: 'Invalid language preference' },
        { status: 400 }
      )
    }

    // Update user's language preference
    const user = await User.findByIdAndUpdate(
      new mongoose.Types.ObjectId(decoded.userId),
      { language_preference },
      { new: true }
    )

    if (!user) {
      return NextResponse.json(
        { success: false, message: 'User not found' },
        { status: 404 }
      )
    }

    // Log the action
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'update',
      resource_type: 'user_language',
      resource_id: new mongoose.Types.ObjectId(decoded.userId),
      description: `Language preference changed to ${language_preference}`,
    }).save()

    return NextResponse.json(
      {
        success: true,
        message: 'Language preference updated successfully',
        data: {
          language_preference: user.language_preference,
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('PATCH /api/user/language error:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update language preference',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
