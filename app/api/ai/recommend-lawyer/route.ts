import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

// Maps violation keywords → relevant specialization keywords
const SPECIALIZATION_MAP: { keywords: string[]; specs: string[] }[] = [
  {
    keywords: ['drunk', 'dui', 'alcohol', 'intoxicat'],
    specs: ['criminal', 'dui', 'drug'],
  },
  {
    keywords: ['speed', 'reckless', 'dangerous driving'],
    specs: ['traffic', 'motor vehicle', 'road'],
  },
  {
    keywords: ['accident', 'collision', 'hit and run', 'crash'],
    specs: ['personal injury', 'civil', 'accident', 'tort'],
  },
  {
    keywords: ['license', 'registration', 'document', 'permit'],
    specs: ['traffic', 'administrative', 'regulatory'],
  },
  {
    keywords: ['parking', 'fine', 'violation', 'infraction'],
    specs: ['traffic', 'general', 'administrative'],
  },
];

function specializationScore(violationName: string, severity: string, specialization: string): number {
  const vLower = (violationName || '').toLowerCase();
  const sLower = (specialization || '').toLowerCase();

  // Check matched category
  for (const entry of SPECIALIZATION_MAP) {
    const violationMatch = entry.keywords.some((k) => vLower.includes(k));
    if (violationMatch) {
      const specMatch = entry.specs.some((s) => sLower.includes(s));
      if (specMatch) return 20;
    }
  }

  // Fallback: traffic law is always somewhat relevant
  if (sLower.includes('traffic') || sLower.includes('motor') || sLower.includes('general')) {
    return severity === 'high' ? 8 : 12;
  }

  return 5; // Any lawyer has some value
}

function budgetScore(hourlyRate: number | undefined, budget: number): number {
  if (!hourlyRate) return 15; // unknown rate — neutral
  if (hourlyRate <= budget) return 40;
  if (hourlyRate <= budget * 1.1) return 20; // within 10% over budget
  return 0; // over budget
}

function buildExplanation(
  lawyer: any,
  budget: number,
  violationName: string,
  severity: string,
  genderMatch: boolean
): string {
  const rate = lawyer.hourlyRate ? `LKR ${lawyer.hourlyRate.toLocaleString()}/hr` : 'rate not listed';
  const withinBudget = lawyer.hourlyRate ? lawyer.hourlyRate <= budget : true;
  const budgetNote = withinBudget
    ? `fits within your budget`
    : `slightly exceeds your budget but may be negotiable`;
  const spec = lawyer.specialization || 'General Law';
  const ratingNote = lawyer.rating >= 4 ? 'highly rated' : lawyer.rating >= 3 ? 'well rated' : 'available';
  const genderNote = genderMatch ? ' Matches your gender preference.' : '';
  const severityNote =
    severity === 'high'
      ? 'Suitable for a serious violation like this.'
      : severity === 'medium'
      ? 'Good fit for a moderate violation.'
      : 'Appropriate for this minor violation.';

  return `${spec} specialist, ${ratingNote} at ${lawyer.rating?.toFixed(1) ?? 'N/A'}/5. Hourly rate of ${rate} ${budgetNote}. ${severityNote}${genderNote}`;
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const { violation_name, fine_amount, case_status, budget, case_severity } = await request.json();

    const budgetNum = Number(budget);
    if (!budgetNum || budgetNum <= 0) {
      return NextResponse.json(
        { success: false, message: 'Please provide a valid hourly budget (LKR > 0)' },
        { status: 400 }
      );
    }

    const severity: string = (case_severity || 'medium').toLowerCase();

    // Fetch citizen's gender
    const citizen = await User.findById(decoded.userId).select('gender').lean() as any;
    const citizenGender: string | null = citizen?.gender ?? null;

    // Fetch all lawyers
    const lawyers = await User.find({ role: 'lawyer' })
      .select('_id name specialization rating hourlyRate barCouncilId phone email gender')
      .lean() as any[];

    if (lawyers.length === 0) {
      return NextResponse.json(
        { success: false, message: 'No lawyers are currently registered in the system' },
        { status: 404 }
      );
    }

    // Score each lawyer
    const scored = lawyers.map((lawyer: any) => {
      const bScore = budgetScore(lawyer.hourlyRate, budgetNum);           // 0–40
      const rScore = ((lawyer.rating ?? 0) / 5) * 30;                    // 0–30
      const sScore = specializationScore(violation_name, severity, lawyer.specialization); // 0–20
      const genderMatch = citizenGender != null && lawyer.gender === citizenGender;
      const gScore = genderMatch ? 10 : 0;                               // 0–10

      const totalScore = bScore + rScore + sScore + gScore;

      return {
        lawyer,
        totalScore,
        within_budget: lawyer.hourlyRate ? lawyer.hourlyRate <= budgetNum : true,
        genderMatch,
      };
    });

    // Sort descending by score, take top 3
    scored.sort((a, b) => b.totalScore - a.totalScore);
    const top3 = scored.slice(0, 3);

    const recommendations = top3.map((item, idx) => ({
      rank: idx + 1,
      _id: item.lawyer._id?.toString(),
      name: item.lawyer.name,
      specialization: item.lawyer.specialization || 'General',
      rating: item.lawyer.rating ?? 0,
      hourlyRate: item.lawyer.hourlyRate ?? null,
      phone: item.lawyer.phone || null,
      email: item.lawyer.email || null,
      within_budget: item.within_budget,
      match_score: Math.round((item.totalScore / 100) * 10 * 10) / 10, // scale to /10
      explanation: buildExplanation(
        item.lawyer,
        budgetNum,
        violation_name,
        severity,
        item.genderMatch
      ),
    }));

    return NextResponse.json({ success: true, recommendations }, { status: 200 });
  } catch (error) {
    console.error('recommend-lawyer error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to get recommendations. Please try again.' },
      { status: 500 }
    );
  }
}
