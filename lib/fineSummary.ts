/**
 * Fine Summary Generator
 * Generates formatted SMS-ready summaries of traffic fines
 */

export interface FineSummaryData {
  driverName: string;
  nicNumber: string;
  vehicleNumber: string;
  vehicleType: string;
  violations: Array<{
    id: string;
    name: string;
    amount: number;
    points: number;
  }>;
  totalAmount: number;
  totalPoints: number;
  location: string;
  latitude?: string;
  longitude?: string;
  fineId?: string;
<<<<<<< HEAD
  vaultId?: string;
=======
>>>>>>> origin/development
  issueDate?: Date;
}

/**
 * Generates a brief SMS summary (within 160 character SMS limit)
 * Perfect for quick notifications
 */
export function generateBriefSMSSummary(data: FineSummaryData): string {
  const violations = data.violations.map(v => v.name).join(', ');
  const briefSummary = `ATPMS Fine Notice: ${data.driverName} (${data.vehicleNumber}) - ${violations} - Total: Rs.${data.totalAmount}. Report to the traffic office within 7 days.`;
  return briefSummary.substring(0, 160); // Ensure within SMS limit
}

/**
 * Generates a detailed SMS summary (split into multiple messages if needed)
 * Comprehensive information about the fine
 */
export function generateDetailedSMSSummary(data: FineSummaryData): string {
  const date = data.issueDate ? new Date(data.issueDate).toLocaleDateString() : new Date().toLocaleDateString();
<<<<<<< HEAD

=======
  
>>>>>>> origin/development
  const summary = `ATPMS TRAFFIC FINE NOTICE
Date: ${date}
${data.fineId ? `Fine ID: ${data.fineId}` : ''}

DRIVER INFORMATION
Name: ${data.driverName}
NIC: ${data.nicNumber}
Vehicle: ${data.vehicleNumber} (${data.vehicleType})

VIOLATIONS (${data.violations.length})
${data.violations.map(v => `• ${v.name}: Rs.${v.amount.toLocaleString()} (+${v.points}pts)`).join('\n')}

LOCATION
${data.location}
${data.latitude && data.longitude ? `Coordinates: ${data.latitude}, ${data.longitude}` : ''}

TOTAL PENALTY: Rs.${data.totalAmount.toLocaleString()}
PENALTY POINTS: ${data.totalPoints}

⚠️ IMPORTANT: Report to the traffic office within 7 days to pay the fine and avoid additional penalties.

Contact: Traffic Management Center
Phone: 119
Website: www.atpms.gov.lk`;

  return summary;
}

/**
 * Generates a concise multi-line SMS summary (optimized for single message)
 * Balances detail and brevity
 */
export function generateConciseSMSSummary(data: FineSummaryData): string {
  const violations = data.violations.map(v => v.name).join(', ');
<<<<<<< HEAD

  const summary = `TRAFFIC FINE ISSUED
    Vehicle: ${data.vehicleNumber}
    Violations: ${violations}
    Total Fine: Rs.${data.totalAmount.toLocaleString()}
    Penalty Pts: ${data.totalPoints}
    Location: ${data.location}
    Evidence Vault ID: ${data.vaultId || 'N/A'}
    
    Report within 7 days. Call 119 for assistance.`;
=======
  
  const summary = `TRAFFIC FINE ISSUED
Vehicle: ${data.vehicleNumber}
Violations: ${violations}
Total Fine: Rs.${data.totalAmount.toLocaleString()}
Penalty Pts: ${data.totalPoints}
Location: ${data.location}

Report within 7 days. Call 119 for assistance.`;
>>>>>>> origin/development

  return summary;
}

/**
 * Generates a formatted summary for display/printing
 * HTML-ready format for web display
 */
export function generateFormattedSummary(data: FineSummaryData): string {
  const date = data.issueDate ? new Date(data.issueDate).toLocaleDateString() : new Date().toLocaleDateString();
<<<<<<< HEAD

=======
  
>>>>>>> origin/development
  return `
═════════════════════════════════════════════════════
        AUTONOMOUS TRAFFIC POLICE MANAGEMENT SYSTEM
                    FINE NOTICE SUMMARY
═════════════════════════════════════════════════════

ISSUED DATE: ${date}
${data.fineId ? `FINE ID: ${data.fineId}` : ''}

─────────────────────────────────────────────────────
DRIVER DETAILS
─────────────────────────────────────────────────────
Name:              ${data.driverName}
NIC Number:        ${data.nicNumber}
Vehicle Number:    ${data.vehicleNumber}
Vehicle Type:      ${data.vehicleType}

─────────────────────────────────────────────────────
VIOLATIONS RECORDED (${data.violations.length})
─────────────────────────────────────────────────────
<<<<<<< HEAD
${data.violations.map((v, i) =>
    `${i + 1}. ${v.name}
   Fine Amount: Rs.${v.amount.toLocaleString()}
   Penalty Points: ${v.points} points`
  ).join('\n\n')}
=======
${data.violations.map((v, i) => 
  `${i + 1}. ${v.name}
   Fine Amount: Rs.${v.amount.toLocaleString()}
   Penalty Points: ${v.points} points`
).join('\n\n')}
>>>>>>> origin/development

─────────────────────────────────────────────────────
LOCATION INFORMATION
─────────────────────────────────────────────────────
Address: ${data.location}
${data.latitude && data.longitude ? `Coordinates: ${data.latitude}, ${data.longitude}` : ''}

─────────────────────────────────────────────────────
PENALTY SUMMARY
─────────────────────────────────────────────────────
Total Fine Amount:     Rs.${data.totalAmount.toLocaleString()}
Total Penalty Points:  ${data.totalPoints} points

─────────────────────────────────────────────────────
⚠️  IMPORTANT INSTRUCTIONS
─────────────────────────────────────────────────────
1. You are required to report to the nearest traffic
   office WITHIN 7 DAYS to settle this fine.

2. Payment methods accepted at traffic office:
   • Cash
   • Cheque
   • Card (where available)

3. Failure to pay within specified period may result
   in additional penalties and license suspension.

4. Keep this notice as your receipt of the fine notice.

For assistance: Call 119 or visit www.atpms.gov.lk

═════════════════════════════════════════════════════
  This is an official notice. Please preserve it.
═════════════════════════════════════════════════════`;
}

/**
 * Determines which summary type to use based on message requirements
 */
export function selectSummaryType(
  type: 'brief' | 'concise' | 'detailed' | 'formatted',
  data: FineSummaryData
): string {
  switch (type) {
    case 'brief':
      return generateBriefSMSSummary(data);
    case 'concise':
      return generateConciseSMSSummary(data);
    case 'detailed':
      return generateDetailedSMSSummary(data);
    case 'formatted':
      return generateFormattedSummary(data);
    default:
      return generateConciseSMSSummary(data);
  }
}
