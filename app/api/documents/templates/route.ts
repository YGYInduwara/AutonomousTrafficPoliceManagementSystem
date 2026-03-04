import { NextResponse } from 'next/server';

// GET /api/documents/templates — return available document templates (no auth required)
export async function GET() {
  return NextResponse.json(
    {
      success: true,
      data: [
        {
          id: 'appeal_letter',
          label: 'Appeal Letter',
          description: 'Formal letter appealing a traffic fine to the magistrate court.',
        },
        {
          id: 'statement',
          label: 'Written Statement',
          description: 'Formal incident statement for court submission.',
        },
        {
          id: 'consent_form',
          label: 'Legal Representation Consent',
          description: 'Client consent form authorising a lawyer to represent them.',
        },
        {
          id: 'complaint',
          label: 'Complaint Letter',
          description: 'Formal complaint regarding a traffic enforcement action.',
        },
      ],
    },
    { status: 200 }
  );
}
