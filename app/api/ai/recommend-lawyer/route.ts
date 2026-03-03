import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    // Auth check — citizens only
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const { violation_name, fine_amount, case_status, budget } = await request.json();

    // Validate budget
    const budgetNum = Number(budget);
    if (!budgetNum || budgetNum <= 0) {
      return NextResponse.json(
        { success: false, message: 'Please provide a valid hourly budget (LKR > 0)' },
        { status: 400 }
      );
    }

    // Fetch all lawyers from DB
    const lawyers = await User.find({ role: 'lawyer' })
      .select('_id name specialization rating hourlyRate barCouncilId phone email')
      .lean();

    if (lawyers.length === 0) {
      return NextResponse.json(
        { success: false, message: 'No lawyers are currently registered in the system' },
        { status: 404 }
      );
    }

    // Build lawyer list string for the prompt
    const lawyerList = lawyers
      .map(
        (l: any, i: number) =>
          `${i + 1}. Name: "${l.name}", Specialization: "${l.specialization || 'General'}", Rating: ${l.rating ?? 'N/A'}/5, Hourly Rate: LKR ${l.hourlyRate ?? 'N/A'}`
      )
      .join('\n');

    const prompt = `You are a legal advisor assistant for Sri Lanka's Autonomous Traffic Police Management System.

A citizen needs a lawyer for their traffic violation case. Analyse the available lawyers and recommend the TOP 3 most suitable ones.

CASE DETAILS:
- Violation: ${violation_name || 'Traffic violation'}
- Fine Amount: LKR ${Number(fine_amount).toLocaleString()}
- Case Status: ${case_status || 'Unknown'}
- Citizen's Hourly Budget: LKR ${budgetNum.toLocaleString()}

AVAILABLE LAWYERS:
${lawyerList}

RANKING CRITERIA (in order of priority):
1. Specialization relevance to the violation type
2. Hourly rate fits within the citizen's budget (LKR ${budgetNum})
3. Rating (higher is better)

Return ONLY a valid JSON array with exactly 3 objects (or fewer if less than 3 lawyers available). No extra text, no markdown.

Format:
[
  {
    "rank": 1,
    "name": "Exact lawyer name from the list",
    "match_score": 9,
    "within_budget": true,
    "explanation": "2-3 sentence explanation of why this lawyer suits this case and budget"
  }
]`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 900,
    });

    const aiText = completion.choices[0]?.message?.content?.trim() || '[]';

    // Parse and enrich with DB data
    let recommendations: any[] = [];
    try {
      recommendations = JSON.parse(aiText);
    } catch {
      return NextResponse.json(
        { success: false, message: 'AI returned an unexpected response. Please try again.' },
        { status: 500 }
      );
    }

    const enriched = recommendations.map((rec: any) => {
      const lawyerData = lawyers.find((l: any) => l.name === rec.name) as any;
      return {
        rank: rec.rank,
        name: rec.name,
        match_score: rec.match_score,
        within_budget: rec.within_budget,
        explanation: rec.explanation,
        _id: lawyerData?._id?.toString(),
        specialization: lawyerData?.specialization || 'General',
        rating: lawyerData?.rating ?? 0,
        hourlyRate: lawyerData?.hourlyRate ?? 0,
        phone: lawyerData?.phone || null,
        email: lawyerData?.email || null,
      };
    });

    return NextResponse.json({ success: true, recommendations: enriched }, { status: 200 });
  } catch (error) {
    console.error('AI recommend-lawyer error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to get AI recommendations. Please try again.',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
