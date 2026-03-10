'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { POLICE_STATIONS } from '@/lib/policeStations';
import { validateNIC, validateName, validatePhone, validateVehicleNumber, validateLicenceNo, firstError } from '@/lib/validate';

const OfficerDutyMap = dynamic(() => import('@/components/OfficerDutyMap'), {
  ssr: false,
  loading: () => (
    <div className="h-64 bg-gray-100 rounded-xl animate-pulse flex items-center justify-center text-gray-500 text-xs">
      Loading map…
    </div>
  ),
});

const FINE_STATUS_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  pending:  { label: 'Pending',  cls: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-500' },
  issued:   { label: 'Issued',   cls: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-500' },
  paid:     { label: 'Paid',     cls: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' },
  disputed: { label: 'Disputed', cls: 'bg-red-100 text-red-800',     dot: 'bg-red-500' },
  cancelled:{ label: 'Cancelled',cls: 'bg-gray-100 text-gray-500',   dot: 'bg-gray-400' },
};
function FineBadge({ status }: { status: string }) {
  const cfg = FINE_STATUS_CFG[status] || { label: status, cls: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

type Tab = 'overview' | 'add_fine' | 'records' | 'verify' | 'disputes' | 'payments' | 'performance' | 'my_duty' | 'profile';

const VIOLATIONS = [
  { id: 'speeding', name: 'Speeding', amount: 5000 },
  { id: 'no_helmet', name: 'No Helmet', amount: 2500 },
  { id: 'red_light', name: 'Red Light Violation', amount: 3000 },
  { id: 'no_license', name: 'No License', amount: 10000 },
  { id: 'drunk_driving', name: 'Drunk Driving', amount: 25000 },
  { id: 'no_insurance', name: 'No Insurance', amount: 5000 },
  { id: 'overloading', name: 'Overloading', amount: 4000 },
  { id: 'wrong_parking', name: 'Wrong Parking', amount: 2000 },
  { id: 'mobile_phone', name: 'Mobile Phone Use', amount: 3000 },
  { id: 'no_seatbelt', name: 'No Seatbelt', amount: 2500 },
  { id: 'reckless_driving', name: 'Reckless Driving', amount: 7500 },
  { id: 'illegal_overtaking', name: 'Illegal Overtaking', amount: 4000 },
];

export default function PoliceDashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState('');
  const [userId, setUserId] = useState('');
  const [clock, setClock] = useState('');

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Overview
  const [metrics, setMetrics] = useState<any>(null);
  const [recentFines, setRecentFines] = useState<any[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // Add Fine
  const [fineForm, setFineForm] = useState({ nic: '', driver_name: '', phone: '', vehicle_number: '', licence_no: '', violation_id: '', fine_amount: '', location_address: '', latitude: '', longitude: '', description: '' });
  const [fineLoading, setFineLoading] = useState(false);
  const [fineMsg, setFineMsg] = useState({ type: '', text: '' });

  // OCR licence scan state
  const [isScanning, setIsScanning]   = useState(false);
  const [ocrPreview, setOcrPreview]   = useState<string | null>(null);
  const [ocrFields, setOcrFields]     = useState<{ label: string; value: string }[]>([]);
  const [ocrError, setOcrError]       = useState<string | null>(null);
  const licenseInputRef = useRef<HTMLInputElement>(null);

  // GPS location state
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError]     = useState<string | null>(null);

  // Records
  const [fines, setFines] = useState<any[]>([]);
  const [finesLoading, setFinesLoading] = useState(false);
  const [fineSearch, setFineSearch] = useState('');
  const [vaults, setVaults] = useState<any[]>([]);
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const [recordsView, setRecordsView] = useState<'fines' | 'vaults'>('vaults');

  // Verify
  const [verifyType, setVerifyType] = useState<'nic' | 'license'>('nic');
  const [verifyQuery, setVerifyQuery] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [verifyError, setVerifyError] = useState('');

  // Payments (GovPay approvals)
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsFilter, setPaymentsFilter] = useState<'pending_review' | 'approved' | 'rejected' | 'all'>('pending_review');
  const [paymentActionLoading, setPaymentActionLoading] = useState('');
  const [paymentMsg, setPaymentMsg] = useState({ type: '', text: '' });
  const [rejectReason, setRejectReason] = useState('');
  const [rejectingId, setRejectingId] = useState('');

  // Emergency SOS
  const [sosAlerts, setSosAlerts] = useState<any[]>([]);

  // My Patrol Duties
  const [duties, setDuties]               = useState<any[]>([]);
  const [archivedDuties, setArchivedDuties] = useState<any[]>([]);
  const [dutiesLoading, setDutiesLoading] = useState(false);
  const [dutiesError, setDutiesError]     = useState('');
  const [expandedDutyMap, setExpandedDutyMap] = useState<string | null>(null);
  const [showDutyArchive, setShowDutyArchive] = useState(false);
  const [sosAttendLoading, setSosAttendLoading] = useState('');
  const [sosResolveLoading, setSosResolveLoading] = useState('');

  // Profile — name/email/NIC/department are read-only; phone + branch are editable; bank_account set by admin (read-only)
  const [profilePhone, setProfilePhone] = useState('');
  const [profileBranch, setProfileBranch] = useState('');
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '', nic: '', department: '', branch: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    const t = localStorage.getItem('token') || '';
    const userData = localStorage.getItem('user');
    if (!t || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'police') { router.push('/login'); return; }
      setUser(u);
      setToken(t);
      const id = u.id || u._id || '';
      setUserId(id);
      setProfileForm({ name: u.name || '', email: u.email || '', phone: u.phone || '', nic: u.nic || '', department: u.department || '', branch: u.branch || '' });
      setProfilePhone(u.phone || '');
      setProfileBranch(u.branch || '');
      // Fetch fresh profile from API (DB source of truth).
      // Merge into localStorage: only overwrite branch if DB has a real value,
      // so a racing save never gets wiped by a stale page-load GET.
      fetch('/api/police/profile/update', { headers: { Authorization: `Bearer ${t}` } })
        .then(r => r.json())
        .then(d => {
          if (d.success && d.user) {
            setUser(d.user);
            setProfileForm(prev => ({
              name: d.user.name || prev.name,
              email: d.user.email || prev.email,
              phone: d.user.phone || prev.phone,
              nic: d.user.nic || prev.nic,
              department: d.user.department || prev.department,
              branch: d.user.branch || prev.branch,
            }));
            setProfilePhone(d.user.phone || '');
            setProfileBranch(prev => d.user.branch || prev);
            // Merge: keep existing branch in localStorage if DB returned empty
            try {
              const stored = JSON.parse(localStorage.getItem('user') || '{}');
              const merged = { ...d.user, branch: d.user.branch || stored.branch || '' };
              localStorage.setItem('user', JSON.stringify(merged));
            } catch { /* silent */ }
          }
        })
        .catch(() => {/* silent */});
    } catch { router.push('/login'); }
  }, [router]);

  const fetchOverview = useCallback(async () => {
    if (!token || !userId) return;
    setOverviewLoading(true);
    try {
      const res = await fetch(`/api/police/dashboard?officerId=${encodeURIComponent(userId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        setMetrics(d.metrics);
        setRecentFines(d.recentFines || []);
      }
    } catch { /* silent */ }
    finally { setOverviewLoading(false); }
  }, [token, userId]);

  const fetchFines = useCallback(async () => {
    if (!token) return;
    setFinesLoading(true);
    try {
      const res = await fetch('/api/police/fines', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.success) setFines(d.fines || []);
    } catch { /* silent */ }
    finally { setFinesLoading(false); }
  }, [token]);

  const fetchVaults = useCallback(async () => {
    if (!token) return;
    setVaultsLoading(true);
    try {
      const res = await fetch('/api/vaults', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.success) setVaults(d.vaults || []);
    } catch { /* silent */ }
    finally { setVaultsLoading(false); }
  }, [token]);

  const fetchPayments = useCallback(async (filter = paymentsFilter) => {
    if (!token) return;
    setPaymentsLoading(true);
    try {
      const res = await fetch(`/api/police/payments?status=${filter}`, { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.success) setPayments(d.payments || []);
    } catch { /* silent */ }
    finally { setPaymentsLoading(false); }
  }, [token, paymentsFilter]);

  useEffect(() => {
    if (!token || !userId) return;
    if (tab === 'overview' || tab === 'performance') fetchOverview();
    if (tab === 'records' || tab === 'disputes') { fetchFines(); fetchVaults(); }
    if (tab === 'payments') fetchPayments();
    if (tab === 'my_duty') {
      setDutiesLoading(true);
      setDutiesError('');
      fetch('/api/police/my-duties', { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(d => { if (d.success) { setDuties(d.duties || []); setArchivedDuties(d.archived || []); } else setDutiesError(d.error || 'Failed to load.'); })
        .catch(() => setDutiesError('Network error.'))
        .finally(() => setDutiesLoading(false));
    }
  }, [tab, token, userId, fetchOverview, fetchFines, fetchVaults, fetchPayments]);

  // Poll for SOS alerts for this officer's station every 12 seconds
  useEffect(() => {
    if (!token) return;
    const fetchSOS = () => {
      fetch('/api/safety/emergency?mystation=true', { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(d => { if (d.success) setSosAlerts(d.data || []); })
        .catch(() => {});
    };
    fetchSOS();
    const id = setInterval(fetchSOS, 12000);
    return () => clearInterval(id);
  }, [token]);

  const attendSOS = async (alertId: string) => {
    setSosAttendLoading(alertId);
    try {
      const res = await fetch(`/api/safety/emergency/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'attend' }),
      });
      const d = await res.json();
      if (d.success) setSosAlerts(prev => prev.map(a => a._id === alertId ? d.data : a));
    } catch { /* silent */ }
    finally { setSosAttendLoading(''); }
  };

  const resolveSOS = async (alertId: string) => {
    setSosResolveLoading(alertId);
    try {
      const res = await fetch(`/api/safety/emergency/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'resolved' }),
      });
      const d = await res.json();
      if (d.success) setSosAlerts(prev => prev.filter(a => a._id !== alertId));
    } catch { /* silent */ }
    finally { setSosResolveLoading(''); }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  // ── GPS location helper ──────────────────────────────────────────────────
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setFineForm(prev => ({ ...prev, latitude: lat, longitude: lng }));

        // Reverse geocode via Nominatim to auto-fill location address
        try {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { 'Accept-Language': 'en', 'User-Agent': 'ATPMS/1.0' } }
          );
          const geoData = await geoRes.json();
          if (geoData?.display_name) {
            setFineForm(prev => ({
              ...prev,
              location_address: prev.location_address || geoData.display_name,
            }));
          }
        } catch { /* silent — GPS coords still saved */ }

        setGpsLoading(false);
      },
      (err) => {
        setGpsError('Could not get location: ' + err.message);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  // ────────────────────────────────────────────────────────────────────────

  // ── Fine PDF Generator ──────────────────────────────────────────────────
  const generateFinePDF = async (formSnap: typeof fineForm, apiRes: any) => {
    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const fine   = apiRes.fine   || {};
    const vault  = apiRes.vault  || {};
    const fineId = String(apiRes.fine_id || fine._id || '—');
    const now    = new Date();
    const dateStr = now.toLocaleDateString('en-LK', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' });

    const PAGE_W = 210;
    const MARGIN = 14;

    // ── Header bar ──────────────────────────────────────────────
    doc.setFillColor(10, 25, 70);
    doc.rect(0, 0, PAGE_W, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.text('AUTONOMOUS TRAFFIC POLICE MANAGEMENT SYSTEM', PAGE_W / 2, 11, { align: 'center' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Official Traffic Fine Notice — Sri Lanka', PAGE_W / 2, 18, { align: 'center' });

    doc.setFontSize(8);
    doc.text(`Issued: ${dateStr}  ${timeStr}`, PAGE_W / 2, 24, { align: 'center' });

    // ── Fine Reference box ───────────────────────────────────────
    doc.setFillColor(230, 235, 255);
    doc.roundedRect(MARGIN, 32, PAGE_W - MARGIN * 2, 14, 3, 3, 'F');
    doc.setTextColor(10, 25, 70);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`FINE REFERENCE: ${fineId}`, PAGE_W / 2, 40, { align: 'center' });
    if (vault.vault_id) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(`Evidence Vault: ${vault.vault_id}`, PAGE_W / 2, 44.5, { align: 'center' });
    }

    let y = 52;

    // ── Driver Details ───────────────────────────────────────────
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(10, 25, 70);
    doc.text('DRIVER / VEHICLE DETAILS', MARGIN, y);
    y += 2;

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [10, 25, 70], textColor: 255, fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: [245, 247, 255] },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
      head: [['Field', 'Details']],
      body: [
        ['Full Name',       formSnap.driver_name   || '—'],
        ['NIC Number',      formSnap.nic            || '—'],
        ['Phone Number',    formSnap.phone          || '—'],
        ['Vehicle Number',  formSnap.vehicle_number || '—'],
      ],
    });

    y = (doc as any).lastAutoTable.finalY + 5;

    // ── Violation Details ────────────────────────────────────────
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(10, 25, 70);
    doc.text('VIOLATION DETAILS', MARGIN, y);
    y += 2;

    const violationLabel = VIOLATIONS.find(v => v.id === formSnap.violation_id)?.name || formSnap.violation_id || '—';

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [185, 28, 28], textColor: 255, fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: [255, 248, 248] },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
      head: [['Field', 'Details']],
      body: [
        ['Violation Type',  violationLabel],
        ['Fine Amount',     `LKR ${Number(formSnap.fine_amount).toLocaleString()}`],
        ['Status',          'PENDING PAYMENT'],
        ['Description',     formSnap.description || '—'],
      ],
    });

    y = (doc as any).lastAutoTable.finalY + 5;

    // ── Location Details ─────────────────────────────────────────
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(10, 25, 70);
    doc.text('INCIDENT LOCATION', MARGIN, y);
    y += 2;

    const locationBody: string[][] = [
      ['Address', formSnap.location_address || '—'],
    ];
    if (formSnap.latitude && formSnap.longitude) {
      locationBody.push(['GPS Coordinates', `${formSnap.latitude}, ${formSnap.longitude}`]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [4, 120, 87], textColor: 255, fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: [240, 253, 244] },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
      head: [['Field', 'Details']],
      body: locationBody,
    });

    y = (doc as any).lastAutoTable.finalY + 5;

    // ── Issuing Officer ──────────────────────────────────────────
    if (user) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 25, 70);
      doc.text('ISSUING OFFICER', MARGIN, y);
      y += 2;

      autoTable(doc, {
        startY: y,
        margin: { left: MARGIN, right: MARGIN },
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 2.5 },
        headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: 'bold', fontSize: 9 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
        head: [['Field', 'Details']],
        body: [
          ['Officer Name',   user.name       || '—'],
          ['Department',     user.department || '—'],
          ['Branch',         user.branch     || '—'],
        ],
      });

      y = (doc as any).lastAutoTable.finalY + 5;
    }

    // ── Warning banner ───────────────────────────────────────────
    if (apiRes.warning?.triggered) {
      doc.setFillColor(254, 243, 199);
      doc.roundedRect(MARGIN, y, PAGE_W - MARGIN * 2, 10, 2, 2, 'F');
      doc.setTextColor(146, 64, 14);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`⚠  WARNING: Driver has ${apiRes.warning.incidentCount} incidents this month. Warning SMS sent.`, PAGE_W / 2, y + 6.5, { align: 'center' });
      y += 14;
    }

    // ── Payment & Appeal Instructions ────────────────────────────
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(MARGIN, y, PAGE_W - MARGIN * 2, 28, 3, 3, 'F');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text('PAYMENT & APPEAL INFORMATION', MARGIN + 4, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const instructions = [
      '• Payment must be made within 14 days to avoid additional penalties.',
      '• Pay online at the ATPMS Citizen Portal or at any Traffic Police Station.',
      '• To appeal, visit your nearest traffic police station with your licence and this notice.',
      '• Quote the Fine Reference number in all communications.',
    ];
    instructions.forEach((line, i) => {
      doc.text(line, MARGIN + 4, y + 12 + i * 4.5);
    });

    // ── Footer ───────────────────────────────────────────────────
    doc.setFillColor(10, 25, 70);
    doc.rect(0, 287, PAGE_W, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text('This is an officially generated document from the Autonomous Traffic Police Management System (ATPMS), Sri Lanka.', PAGE_W / 2, 293, { align: 'center' });

    // ── Save ─────────────────────────────────────────────────────
    const safeFineId = fineId.replace(/[^a-zA-Z0-9]/g, '').slice(-8);
    doc.save(`FineNotice-${safeFineId}.pdf`);
  };
  // ────────────────────────────────────────────────────────────────────────

  // ── OCR — Azure Computer Vision (server-side) ──────────────────────────
  // Parsing runs in /api/police/ocr; this function only sends the image
  // and applies the returned fields to the form.
  const handleLicenseScan = async (file: File) => {
    setIsScanning(true);
    setOcrError(null);
    setOcrFields([]);
    setOcrPreview(URL.createObjectURL(file));

    try {
      const form = new FormData();
      form.append('file', file);

      const res = await fetch('/api/police/ocr', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const d = await res.json();

      if (!d.success) {
        setOcrError(d.message || 'OCR failed — please enter details manually.');
        return;
      }

      const { nic, licenceNo, name } = d.fields as { nic: string; licenceNo: string; name: string };

      const detected: { label: string; value: string }[] = [];
      if (nic)       detected.push({ label: 'NIC Number',     value: nic });
      if (licenceNo) detected.push({ label: 'Licence Number', value: licenceNo });
      if (name)      detected.push({ label: 'Driver Name',    value: name });

      if (detected.length === 0) {
        setOcrError('Could not read fields. Ensure the image is clear and well-lit, then try again.');
      } else {
        setOcrFields(detected);
      }

      // Auto-fill NIC, licence number and driver name only.
      // Location address is filled by GPS reverse geocoding — not from the DL.
      setFineForm(prev => ({
        ...prev,
        ...(nic       && { nic }),
        ...(licenceNo && { licence_no: licenceNo }),
        ...(name      && { driver_name: name }),
      }));
    } catch (err) {
      console.error('OCR error:', err);
      setOcrError('OCR request failed — please enter details manually.');
    } finally {
      setIsScanning(false);
    }
  };
  // ────────────────────────────────────────────────────────────────────────

  const submitFine = async () => {
    const { nic, driver_name, phone, vehicle_number, licence_no, violation_id, fine_amount, location_address } = fineForm;

    // Required field presence
    if (!nic || !driver_name || !phone || !vehicle_number || !violation_id || !fine_amount || !location_address) {
      setFineMsg({ type: 'error', text: 'All required fields must be filled.' });
      return;
    }

    // Format validation
    const validationError = firstError([
      validateNIC(nic),
      validateName(driver_name),
      validatePhone(phone),
      validateVehicleNumber(vehicle_number),
      validateLicenceNo(licence_no),   // optional — returns null if empty
    ]);
    if (validationError) {
      setFineMsg({ type: 'error', text: validationError });
      return;
    }
    setFineLoading(true);
    setFineMsg({ type: '', text: '' });
    // Snapshot the form before clearing (needed for PDF after reset)
    const formSnap = { ...fineForm };
    try {
      const res = await fetch('/api/police/fines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...fineForm, fine_amount: Number(fineForm.fine_amount) }),
      });
      const d = await res.json();
      if (d.success) {
        setFineMsg({ type: 'success', text: 'Fine issued! Generating PDF receipt…' });
        setFineForm({ nic: '', driver_name: '', phone: '', vehicle_number: '', licence_no: '', violation_id: '', fine_amount: '', location_address: '', latitude: '', longitude: '', description: '' });
        setGpsError(null);
        setOcrPreview(null);
        setOcrFields([]);
        // Generate and auto-download the fine notice PDF
        try {
          await generateFinePDF(formSnap, d);
          setFineMsg({ type: 'success', text: 'Fine issued successfully! PDF receipt downloaded.' });
        } catch (pdfErr) {
          console.error('PDF generation error:', pdfErr);
          setFineMsg({ type: 'success', text: 'Fine issued successfully! (PDF generation failed — check console)' });
        }
      } else {
        setFineMsg({ type: 'error', text: d.message || 'Failed to issue fine.' });
      }
    } catch { setFineMsg({ type: 'error', text: 'Network error.' }); }
    finally { setFineLoading(false); }
  };

  const submitVerify = async () => {
    if (!verifyQuery.trim()) { setVerifyError('Enter a search query.'); return; }
    setVerifyLoading(true);
    setVerifyError('');
    setVerifyResult(null);
    try {
      const res = await fetch('/api/police/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ searchType: verifyType, searchQuery: verifyQuery.trim() }),
      });
      const d = await res.json();
      if (d.success) setVerifyResult(d.data);
      else setVerifyError(d.message || d.error || 'Not found.');
    } catch { setVerifyError('Network error.'); }
    finally { setVerifyLoading(false); }
  };

  const submitProfile = async () => {
    setProfileLoading(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/police/profile/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phone: profilePhone, branch: profileBranch }),
      });
      const d = await res.json();
      if (d.success) {
        setProfileMsg({ type: 'success', text: 'Profile updated.' });
        // PUT returns { new: true } — full updated document including bank_account
        // Use it directly; never re-fetch after a save (re-fetch may return stale/empty branch)
        if (d.user) {
          setProfilePhone(d.user.phone || '');
          setProfileBranch(d.user.branch || profileBranch);
          setProfileForm(prev => ({ ...prev, phone: d.user.phone || '', branch: d.user.branch || prev.branch }));
          setUser(d.user);
          localStorage.setItem('user', JSON.stringify(d.user));
        }
      } else {
        setProfileMsg({ type: 'error', text: d.message || 'Update failed.' });
      }
    } catch { setProfileMsg({ type: 'error', text: 'Network error.' }); }
    finally { setProfileLoading(false); }
  };

  const submitPassword = async () => {
    if (pwForm.newPassword !== pwForm.confirmPassword) { setPwMsg({ type: 'error', text: 'Passwords do not match.' }); return; }
    if (pwForm.newPassword.length < 6) { setPwMsg({ type: 'error', text: 'New password must be at least 6 characters.' }); return; }
    setPwLoading(true);
    setPwMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/police/profile/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }),
      });
      const d = await res.json();
      if (d.success) { setPwMsg({ type: 'success', text: 'Password changed.' }); setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' }); }
      else setPwMsg({ type: 'error', text: d.message || 'Failed to change password.' });
    } catch { setPwMsg({ type: 'error', text: 'Network error.' }); }
    finally { setPwLoading(false); }
  };

  const reviewPayment = async (paymentId: string, action: 'approve' | 'reject', reason?: string) => {
    setPaymentActionLoading(paymentId);
    setPaymentMsg({ type: '', text: '' });
    try {
      const res = await fetch(`/api/police/payments/${paymentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action, rejection_reason: reason }),
      });
      const d = await res.json();
      if (d.success) {
        setPaymentMsg({ type: 'success', text: d.message });
        setRejectingId('');
        setRejectReason('');
        fetchPayments();
      } else {
        setPaymentMsg({ type: 'error', text: d.message || 'Action failed.' });
      }
    } catch { setPaymentMsg({ type: 'error', text: 'Network error.' }); }
    finally { setPaymentActionLoading(''); }
  };

  const statusColor = (s: string) => {
    if (s === 'paid') return 'bg-green-100 text-green-700';
    if (s === 'pending' || s === 'issued') return 'bg-yellow-100 text-yellow-700';
    if (s === 'disputed') return 'bg-red-100 text-red-700';
    return 'bg-gray-100 text-gray-600';
  };

  const verifyStatusColor = (s: string) => {
    if (s === 'good') return 'bg-green-100 text-green-700 border-green-200';
    if (s === 'moderate') return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    if (s === 'risky') return 'bg-orange-100 text-orange-700 border-orange-200';
    return 'bg-red-100 text-red-700 border-red-200';
  };

  const filteredFines = fines.filter(f =>
    !fineSearch || f.nic?.toLowerCase().includes(fineSearch.toLowerCase()) ||
    f.driver_name?.toLowerCase().includes(fineSearch.toLowerCase()) ||
    f.vehicle_number?.toLowerCase().includes(fineSearch.toLowerCase())
  );

  const disputedFines = fines.filter(f => f.status === 'disputed');

  const NAV = [
    { id: 'overview', label: 'Overview', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { id: 'add_fine', label: 'Add Fine', icon: 'M12 4v16m8-8H4' },
    { id: 'records', label: 'Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { id: 'verify', label: 'Verify', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
    { id: 'disputes', label: 'Disputes', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
    { id: 'payments', label: 'Payment Approvals', icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
    { id: 'performance', label: 'Performance', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
    { id: 'my_duty', label: 'My Patrol Duty', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7' },
    { id: 'profile', label: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 flex flex-col z-50 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300`}>
        <div className="p-6 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <div>
              <span className="text-white font-black text-xl block">ATPMS</span>
              <span className="text-blue-200/60 text-xs">Police Portal</span>
            </div>
          </div>
        </div>
        <div className="px-5 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 bg-blue-700 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <div className="text-white font-semibold text-sm truncate">{user?.name}</div>
              <div className="text-blue-200/60 text-xs">Police Officer</div>
            </div>
          </div>
          <div className="mt-3 text-center">
            <span className="text-blue-300/70 text-xs font-mono">{clock}</span>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV.map(item => (
            <button
              key={item.id}
              onClick={() => { setTab(item.id as Tab); setSidebarOpen(false); }}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm text-left transition-all ${tab === item.id ? 'bg-white/15 text-white font-semibold shadow-sm' : 'text-blue-200/70 hover:bg-white/10 hover:text-white'}`}
            >
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
              </svg>
              <span>{item.label}</span>
              {item.id === 'overview' && sosAlerts.length > 0 && (
                <span className="ml-auto flex items-center justify-center w-5 h-5 text-xs font-bold bg-red-500 text-white rounded-full animate-pulse">{sosAlerts.length}</span>
              )}
              {item.id === 'my_duty' && duties.length > 0 && (() => {
                const uniqueCount = new Set(duties.map((d: any) => `${d.duty_location}|${d.duty_start_time}|${d.duty_end_time}`)).size;
                return <span className="ml-auto flex items-center justify-center w-5 h-5 text-xs font-bold bg-blue-500 text-white rounded-full">{uniqueCount}</span>;
              })()}
              {item.id === 'disputes' && disputedFines.length > 0 && (
                <span className="ml-auto flex items-center justify-center w-5 h-5 text-xs font-bold bg-red-500 text-white rounded-full">{disputedFines.length}</span>
              )}
              {item.id === 'payments' && payments.filter(p => p.approval_status === 'pending_review').length > 0 && (
                <span className="ml-auto flex items-center justify-center w-5 h-5 text-xs font-bold bg-orange-500 text-white rounded-full">{payments.filter(p => p.approval_status === 'pending_review').length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10 flex-shrink-0">
          <button onClick={handleLogout} className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium text-sm">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <main className="flex-1 lg:ml-72 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-4 sm:px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
              <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-black text-blue-950">{NAV.find(n => n.id === tab)?.label || 'Dashboard'}</h1>
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · Police Management Portal</p>
            </div>
          </div>
          <span className="flex items-center space-x-1.5 px-3 py-1.5 bg-green-50 rounded-full border border-green-200 text-xs font-semibold text-green-700">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            <span>On Duty</span>
          </span>
        </header>

        <div className="flex-1 p-4 sm:p-6">

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-5">

              {/* ── Active SOS Alerts for this station ── */}
              {sosAlerts.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse flex-shrink-0" />
                    <h2 className="text-sm font-extrabold text-red-700 uppercase tracking-wider">
                      Emergency SOS — Your Station ({sosAlerts.length})
                    </h2>
                  </div>
                  {sosAlerts.map(alert => {
                    const isAttending = alert.status === 'attending';
                    const isMine = alert.attending_officer_id?.toString() === userId || alert.attending_officer_id === userId;
                    return (
                      <div key={alert._id} className={`rounded-2xl border p-4 flex items-start gap-3 ${isAttending ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-300'}`}>
                        <div className="flex-shrink-0 mt-0.5">
                          {isAttending
                            ? <span className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-base">✓</span>
                            : <span className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-lg font-black">!</span>
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isAttending ? 'bg-blue-200 text-blue-800' : 'bg-red-200 text-red-800'}`}>
                              {isAttending ? 'BEING ATTENDED' : 'NEEDS RESPONSE'}
                            </span>
                            <span className="text-xs text-gray-500 font-medium uppercase">{(alert.incident_type || 'other').replace(/_/g, ' ')}</span>
                            <span className="text-xs text-gray-400">{new Date(alert.createdAt).toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                          <p className="font-bold text-sm text-gray-900">{alert.citizen_name}</p>
                          {alert.citizen_phone && <p className="text-xs text-gray-500">📞 {alert.citizen_phone}</p>}
                          <p className="text-xs text-gray-500 mt-0.5">
                            📍 {alert.location_address || `${alert.latitude?.toFixed(5)}, ${alert.longitude?.toFixed(5)}`}
                          </p>
                          {alert.description && <p className="text-xs text-gray-600 mt-1 italic">&ldquo;{alert.description}&rdquo;</p>}
                          {isAttending && alert.attending_officer_name && (
                            <p className="text-xs text-blue-700 font-semibold mt-1">
                              Officer {alert.attending_officer_name} is attending{isMine ? ' (you)' : ''}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 flex-shrink-0">
                          {!isAttending && (
                            <button
                              onClick={() => attendSOS(alert._id)}
                              disabled={!!sosAttendLoading}
                              className="px-3 py-2 bg-red-600 text-white text-xs font-bold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60 whitespace-nowrap"
                            >
                              {sosAttendLoading === alert._id ? '...' : "I'm Attending"}
                            </button>
                          )}
                          {isAttending && isMine && (
                            <button
                              onClick={() => resolveSOS(alert._id)}
                              disabled={!!sosResolveLoading}
                              className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-60 whitespace-nowrap"
                            >
                              {sosResolveLoading === alert._id ? '...' : 'Mark Resolved'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {overviewLoading ? (
                <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: "Today's Fines", value: metrics?.todayFines ?? 0, sub: `LKR ${(metrics?.todayAmount || 0).toLocaleString()}`, color: 'border-blue-500', iconCls: 'bg-blue-50 text-blue-600', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
                      { label: 'This Week', value: metrics?.weekFines ?? 0, sub: `LKR ${(metrics?.weekAmount || 0).toLocaleString()}`, color: 'border-emerald-500', iconCls: 'bg-emerald-50 text-emerald-600', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
                      { label: 'Total Issued', value: metrics?.totalFinesCount ?? 0, sub: `LKR ${(metrics?.totalAmount || 0).toLocaleString()}`, color: 'border-purple-500', iconCls: 'bg-purple-50 text-purple-600', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
                      { label: 'Disputes', value: metrics?.pendingReview ?? disputedFines.length, sub: 'Awaiting review', color: 'border-orange-500', iconCls: 'bg-orange-50 text-orange-600', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
                    ].map((s, i) => (
                      <div key={i} className={`bg-white rounded-2xl p-5 shadow-sm border-l-4 ${s.color}`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">{s.label}</p>
                            <p className="text-3xl font-black text-blue-950 mt-1">{s.value}</p>
                            <p className="text-xs text-gray-400 mt-1">{s.sub}</p>
                          </div>
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${s.iconCls}`}>
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={s.icon} />
                            </svg>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                      <h2 className="font-bold text-blue-950">Recent Fines</h2>
                      <button onClick={() => setTab('records')} className="text-sm font-semibold text-blue-600 hover:underline">View All</button>
                    </div>
                    {recentFines.length === 0 ? (
                      <p className="text-center py-10 text-gray-400 text-sm">No fines recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {recentFines.slice(0, 8).map((f: any) => (
                          <div key={f._id} className="px-5 py-3 flex items-center justify-between hover:bg-gray-50">
                            <div>
                              <p className="font-semibold text-sm text-gray-900">{f.violation_name || 'Violation'}</p>
                              <p className="text-xs text-gray-500">{f.driver_name} · {f.vehicle_number} · {f.nic}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-red-600">LKR {(f.fine_amount || 0).toLocaleString()}</p>
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(f.status)}`}>{f.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ADD FINE TAB */}
          {tab === 'add_fine' && (
            <div className="max-w-2xl mx-auto">
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-bold text-blue-950 mb-5">Issue New Fine</h2>

                {fineMsg.text && (
                  <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${fineMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                    {fineMsg.text}
                  </div>
                )}

                {/* ── OCR Licence Scanner ─────────────────────────────────── */}
                <div className="bg-gradient-to-br from-indigo-50 to-blue-50 border-2 border-dashed border-indigo-200 rounded-2xl p-4 mb-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                      <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-indigo-900">Smart Licence Scanner (Azure Vision)</p>
                      <p className="text-xs text-indigo-500">Capture or upload the driving licence to auto-fill NIC, licence no &amp; name</p>
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => licenseInputRef.current?.click()}
                      disabled={isScanning}
                      className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700 transition disabled:opacity-50"
                    >
                      {isScanning ? (
                        <><span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />Scanning…</>
                      ) : (
                        <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>Capture Licence</>
                      )}
                    </button>

                    <label className="flex items-center gap-1.5 px-3 py-2 bg-white border-2 border-indigo-200 text-indigo-700 text-xs font-semibold rounded-xl hover:bg-indigo-50 transition cursor-pointer">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                      Upload Image
                      <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleLicenseScan(f); e.target.value = ''; }} />
                    </label>

                    {/* Hidden camera input — rear camera on mobile */}
                    <input ref={licenseInputRef} type="file" accept="image/*" capture="environment" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleLicenseScan(f); e.target.value = ''; }} />
                  </div>

                  {/* Preview + results */}
                  {(ocrPreview || isScanning || ocrError || ocrFields.length > 0) && (
                    <div className="flex flex-col sm:flex-row gap-3">
                      {ocrPreview && (
                        <img src={ocrPreview} alt="Licence" className="w-full sm:w-40 h-24 object-cover rounded-xl border-2 border-indigo-200 shadow shrink-0" />
                      )}
                      <div className="flex-1">
                        {isScanning && (
                          <div className="flex items-center gap-2 text-indigo-700 text-xs font-medium">
                            <span className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                            Analysing licence with Azure Vision…
                          </div>
                        )}
                        {ocrError && (
                          <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                            <svg className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            {ocrError}
                          </div>
                        )}
                        {ocrFields.length > 0 && (
                          <div>
                            <p className="text-xs font-bold text-green-700 mb-1.5 flex items-center gap-1">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                              Auto-filled {ocrFields.length} field{ocrFields.length > 1 ? 's' : ''} — verify below
                            </p>
                            <div className="space-y-0.5">
                              {ocrFields.map(f => (
                                <div key={f.label} className="flex items-baseline gap-2 text-xs">
                                  <span className="text-gray-400 font-semibold w-24 shrink-0">{f.label}:</span>
                                  <span className="text-indigo-900 font-mono font-bold">{f.value}</span>
                                </div>
                              ))}
                            </div>
                            <p className="text-xs text-gray-400 mt-1.5">Phone, vehicle number &amp; location are not on the licence — use GPS for location.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {/* ─────────────────────────────────────────────────────────── */}

                {/* ── Incident Location ────────────────────────────────────── */}
                <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-dashed border-emerald-200 rounded-2xl p-4 mb-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 bg-emerald-600 rounded-lg flex items-center justify-center shrink-0">
                      <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-emerald-900">Incident Location</p>
                      <p className="text-xs text-emerald-600">GPS auto-captures coordinates and fills the location address via reverse geocoding</p>
                    </div>
                  </div>

                  {/* GPS button */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    <button
                      type="button"
                      onClick={handleGetLocation}
                      disabled={gpsLoading}
                      className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 transition disabled:opacity-50"
                    >
                      {gpsLoading ? (
                        <><span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />Getting Location…</>
                      ) : (
                        <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>Get Current GPS Location</>
                      )}
                    </button>
                    {(fineForm.latitude || fineForm.longitude) && (
                      <button
                        type="button"
                        onClick={() => setFineForm(prev => ({ ...prev, latitude: '', longitude: '' }))}
                        className="px-3 py-2 text-xs text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
                      >
                        Clear GPS
                      </button>
                    )}
                  </div>

                  {/* GPS error */}
                  {gpsError && (
                    <div className="mb-3 flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                      <svg className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      {gpsError}
                    </div>
                  )}

                  {/* GPS confirmation */}
                  {fineForm.latitude && fineForm.longitude && !gpsLoading && (
                    <div className="mb-3 flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
                      <svg className="w-4 h-4 shrink-0 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      GPS captured: <span className="font-mono font-bold ml-1">{fineForm.latitude}, {fineForm.longitude}</span>
                    </div>
                  )}

                  {/* Manual lat/lng inputs */}
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Latitude</label>
                      <input
                        type="text"
                        placeholder="e.g. 6.9271"
                        value={fineForm.latitude}
                        onChange={e => setFineForm(prev => ({ ...prev, latitude: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-xl text-sm font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors ${fineForm.latitude ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200'}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Longitude</label>
                      <input
                        type="text"
                        placeholder="e.g. 79.8612"
                        value={fineForm.longitude}
                        onChange={e => setFineForm(prev => ({ ...prev, longitude: e.target.value }))}
                        className={`w-full px-3 py-2 border rounded-xl text-sm font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors ${fineForm.longitude ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200'}`}
                      />
                    </div>
                  </div>

                  {/* Location address */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Location Address *</label>
                    <input
                      type="text"
                      placeholder="Where the violation occurred"
                      value={fineForm.location_address}
                      onChange={e => setFineForm(prev => ({ ...prev, location_address: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors"
                    />
                  </div>
                </div>
                {/* ─────────────────────────────────────────────────────────── */}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { key: 'nic', label: 'NIC Number *', placeholder: 'e.g. 199012345678' },
                    { key: 'driver_name', label: 'Driver Name *', placeholder: 'Full name' },
                    { key: 'phone', label: 'Phone Number *', placeholder: 'e.g. 0771234567' },
                    { key: 'vehicle_number', label: 'Vehicle Number *', placeholder: 'e.g. CAB-1234' },
                    { key: 'licence_no', label: 'Driving Licence No.', placeholder: 'e.g. B1234567' },
                    { key: 'description', label: 'Description', placeholder: 'Additional details (optional)' },
                  ].map(f => (
                    <div key={f.key} className={f.key === 'description' ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">{f.label}</label>
                      <input
                        type="text"
                        placeholder={f.placeholder}
                        value={(fineForm as any)[f.key]}
                        onChange={e => setFineForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        className={`w-full px-3 py-2.5 border rounded-xl text-sm focus:outline-none focus:border-blue-950 focus:ring-1 focus:ring-blue-950 transition-colors ${
                          (f.key === 'nic' && fineForm.nic) || (f.key === 'driver_name' && fineForm.driver_name) || (f.key === 'licence_no' && fineForm.licence_no)
                            ? 'border-indigo-300 bg-indigo-50'
                            : 'border-gray-200'
                        }`}
                      />
                    </div>
                  ))}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Violation Type *</label>
                    <select
                      value={fineForm.violation_id}
                      onChange={e => {
                        const v = VIOLATIONS.find(x => x.id === e.target.value);
                        setFineForm(prev => ({ ...prev, violation_id: e.target.value, fine_amount: v ? String(v.amount) : prev.fine_amount }));
                      }}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
                    >
                      <option value="">Select violation</option>
                      {VIOLATIONS.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Fine Amount (LKR) *</label>
                    <input
                      type="number"
                      placeholder="Amount"
                      value={fineForm.fine_amount}
                      onChange={e => setFineForm(prev => ({ ...prev, fine_amount: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
                    />
                  </div>
                </div>
                <button
                  onClick={submitFine}
                  disabled={fineLoading}
                  className="mt-5 w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-60"
                >
                  {fineLoading ? 'Issuing...' : 'Issue Fine'}
                </button>
              </div>
            </div>
          )}

          {/* RECORDS TAB */}
          {tab === 'records' && (
            <div className="space-y-4">
              {/* Sub-view toggle */}
              <div className="flex items-center gap-2">
                {(['vaults', 'fines'] as const).map(v => (
                  <button
                    key={v}
                    onClick={() => setRecordsView(v)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${recordsView === v ? 'bg-blue-950 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                  >
                    {v === 'vaults' ? 'Evidence Vaults' : 'Fine Records'}
                  </button>
                ))}
              </div>

              {/* EVIDENCE VAULTS VIEW */}
              {recordsView === 'vaults' && (
                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-blue-950">My Evidence Vaults ({vaults.length})</h2>
                      <p className="text-xs text-gray-500 mt-0.5">Each fine auto-creates an evidence vault — upload photos, videos, and documents as proof</p>
                    </div>
                    <button onClick={fetchVaults} className="text-xs font-semibold text-blue-600 hover:underline">Refresh</button>
                  </div>
                  {vaultsLoading ? (
                    <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
                  ) : vaults.length === 0 ? (
                    <p className="text-center py-12 text-gray-400 text-sm">No vaults yet. Issue a fine to auto-create a vault.</p>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {vaults.map((v: any) => (
                        <div key={v._id} className="px-4 py-2.5 flex items-center gap-3 hover:bg-gray-50 transition-colors">
                          {/* Left: vault info */}
                          <div className="flex-1 min-w-0 flex items-center gap-3">
                            {/* Status dot */}
                            <span className={`flex-shrink-0 w-2 h-2 rounded-full ${
                              v.status === 'open' ? 'bg-blue-500' :
                              v.status === 'under_review' ? 'bg-yellow-400' :
                              v.status === 'escalated_to_court' ? 'bg-purple-500' :
                              'bg-gray-400'
                            }`} />
                            <div className="min-w-0 flex-1">
                              {/* Top row */}
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-xs font-bold text-blue-950">{v.vault_id}</span>
                                <span className={`text-[10px] px-1.5 py-px rounded font-semibold capitalize leading-none ${
                                  v.status === 'open' ? 'bg-blue-100 text-blue-700' :
                                  v.status === 'under_review' ? 'bg-yellow-100 text-yellow-700' :
                                  v.status === 'escalated_to_court' ? 'bg-purple-100 text-purple-700' :
                                  'bg-gray-100 text-gray-600'
                                }`}>{v.status?.replace(/_/g, ' ')}</span>
                                {v.citizen_decision && v.citizen_decision !== 'pending' && (
                                  <span className={`text-[10px] px-1.5 py-px rounded font-semibold leading-none ${v.citizen_decision === 'dispute' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                    {v.citizen_decision}
                                  </span>
                                )}
                              </div>
                              {/* Bottom row */}
                              <p className="text-xs text-gray-500 truncate mt-0.5">
                                <span className="font-medium text-gray-700">{v.fine_id?.violation_name || '—'}</span>
                                {' · '}LKR {(v.fine_id?.fine_amount || 0).toLocaleString()}
                                {' · '}{v.fine_id?.vehicle_number || '—'}
                                {' · '}<span className="text-gray-400">{v.citizen_id?.name || v.fine_id?.driver_name || 'N/A'}</span>
                              </p>
                            </div>
                          </div>
                          {/* Right: date + button */}
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[10px] text-gray-400 hidden sm:block">
                              {v.createdAt ? new Date(v.createdAt).toLocaleDateString('en-LK', { month: 'short', day: 'numeric' }) : '—'}
                            </span>
                            <Link
                              href={`/police/vault/${v.vault_id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-950 hover:bg-blue-900 text-white text-[11px] font-bold rounded-lg transition-colors"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                              </svg>
                              Evidence
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* FINE RECORDS VIEW */}
              {recordsView === 'fines' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      placeholder="Search by NIC, name, or vehicle number..."
                      value={fineSearch}
                      onChange={e => setFineSearch(e.target.value)}
                      className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
                    />
                    <button onClick={fetchFines} className="px-4 py-2.5 bg-blue-950 text-white rounded-xl text-sm font-semibold hover:bg-blue-900">Refresh</button>
                  </div>
                  <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100">
                      <h2 className="font-bold text-blue-950">Fine Records ({filteredFines.length})</h2>
                    </div>
                    {finesLoading ? (
                      <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
                    ) : filteredFines.length === 0 ? (
                      <p className="text-center py-12 text-gray-400 text-sm">No fines found.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-blue-50">
                            <tr>
                              {['Driver', 'NIC', 'Vehicle', 'Violation', 'Amount', 'Status', 'Date'].map(h => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold text-blue-950">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-50">
                            {filteredFines.map((f: any) => (
                              <tr key={f._id} className="hover:bg-gray-50">
                                <td className="px-4 py-3 text-sm font-medium text-gray-900">{f.driver_name}</td>
                                <td className="px-4 py-3 text-sm text-gray-500 font-mono">{f.nic}</td>
                                <td className="px-4 py-3 text-sm text-gray-700">{f.vehicle_number}</td>
                                <td className="px-4 py-3 text-sm text-gray-700">{f.violation_name || '—'}</td>
                                <td className="px-4 py-3 text-sm font-bold text-red-600">LKR {(f.fine_amount || 0).toLocaleString()}</td>
                                <td className="px-4 py-3"><span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColor(f.status)}`}>{f.status}</span></td>
                                <td className="px-4 py-3 text-xs text-gray-400">{f.recorded_at ? new Date(f.recorded_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VERIFY TAB */}
          {tab === 'verify' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-bold text-blue-950 mb-4">Verify Driver Record</h2>
                <div className="flex gap-2 mb-4">
                  {(['nic', 'license'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setVerifyType(t)}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${verifyType === t ? 'bg-blue-950 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {t === 'nic' ? 'By NIC' : 'By License No.'}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={verifyType === 'nic' ? 'Enter NIC number...' : 'Enter license number...'}
                    value={verifyQuery}
                    onChange={e => setVerifyQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && submitVerify()}
                    className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
                  />
                  <button onClick={submitVerify} disabled={verifyLoading} className="px-5 py-2.5 bg-blue-950 text-white rounded-xl text-sm font-semibold hover:bg-blue-900 disabled:opacity-60">
                    {verifyLoading ? '...' : 'Search'}
                  </button>
                </div>
                {verifyError && <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">{verifyError}</p>}
              </div>

              {verifyResult && (
                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className={`px-6 py-4 border-2 rounded-t-2xl ${verifyStatusColor(verifyResult.status)}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-black text-xl">{verifyResult.driver_name}</h3>
                        <p className="text-sm opacity-80">NIC: {verifyResult.nic} · Phone: {verifyResult.phone}</p>
                      </div>
                      <div className="text-right">
                        <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold border ${verifyStatusColor(verifyResult.status)} capitalize`}>{verifyResult.status}</span>
                        <p className="text-sm font-bold mt-1">{verifyResult.penaltyPoints} / 12 pts</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="grid grid-cols-3 gap-4 mb-5">
                      {[
                        { label: 'Total Fines', value: verifyResult.totalFines },
                        { label: 'Paid', value: verifyResult.finesPaid },
                        { label: 'Unpaid', value: verifyResult.finesUnpaid },
                      ].map(s => (
                        <div key={s.label} className="text-center bg-gray-50 rounded-xl p-3">
                          <p className="text-2xl font-black text-blue-950">{s.value}</p>
                          <p className="text-xs text-gray-500">{s.label}</p>
                        </div>
                      ))}
                    </div>
                    <h4 className="font-bold text-blue-950 mb-3 text-sm">Violation History</h4>
                    <div className="space-y-2">
                      {verifyResult.violations?.map((v: any, i: number) => (
                        <div key={i} className="flex items-center justify-between px-4 py-2.5 bg-gray-50 rounded-xl">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{v.violation_name}</p>
                            <p className="text-xs text-gray-400">{v.recorded_at ? new Date(v.recorded_at).toLocaleDateString() : ''}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-red-600">LKR {(v.fine_amount || 0).toLocaleString()}</p>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${statusColor(v.status)}`}>{v.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* DISPUTES TAB */}
          {tab === 'disputes' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h2 className="font-bold text-blue-950">Disputed Fines ({disputedFines.length})</h2>
                  <p className="text-xs text-gray-500 mt-0.5">Citizens who have disputed their fines</p>
                </div>
                {finesLoading ? (
                  <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
                ) : disputedFines.length === 0 ? (
                  <div className="text-center py-16">
                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-gray-500 font-medium">No disputed fines</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {disputedFines.map((f: any) => (
                      <div key={f._id} className="px-5 py-4 hover:bg-gray-50">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold text-gray-900">{f.driver_name}</p>
                            <p className="text-xs text-gray-500 mt-0.5">NIC: {f.nic} · Vehicle: {f.vehicle_number}</p>
                            <p className="text-xs text-gray-600 mt-1">{f.violation_name || 'Violation'}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-red-600">LKR {(f.fine_amount || 0).toLocaleString()}</p>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">Disputed</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PERFORMANCE TAB */}
          {tab === 'performance' && (
            <div className="space-y-5">
              {overviewLoading ? (
                <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {[
                      { label: 'Total Fines Issued', value: metrics?.totalFinesCount ?? 0, color: 'border-blue-500' },
                      { label: 'Total Revenue', value: `LKR ${((metrics?.totalAmount || 0) / 1000).toFixed(0)}K`, color: 'border-green-500' },
                      { label: 'This Week', value: metrics?.weekFines ?? 0, color: 'border-purple-500' },
                      { label: "Today's Fines", value: metrics?.todayFines ?? 0, color: 'border-yellow-500' },
                      { label: "Today's Revenue", value: `LKR ${(metrics?.todayAmount || 0).toLocaleString()}`, color: 'border-orange-500' },
                      { label: 'Pending Review', value: metrics?.pendingReview ?? 0, color: 'border-red-500' },
                    ].map((s, i) => (
                      <div key={i} className={`bg-white rounded-2xl p-5 shadow-sm border-l-4 ${s.color}`}>
                        <p className="text-xs text-gray-500">{s.label}</p>
                        <p className="text-2xl font-black text-blue-950 mt-1">{s.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="bg-white rounded-2xl shadow-sm p-6">
                    <h3 className="font-bold text-blue-950 mb-4">Violation Breakdown</h3>
                    {fines.length === 0 ? (
                      <p className="text-gray-400 text-sm text-center py-6">Load records tab first to see breakdown.</p>
                    ) : (
                      <div className="space-y-3">
                        {Object.entries(
                          fines.reduce((acc: any, f) => {
                            const n = f.violation_name || 'Unknown';
                            acc[n] = (acc[n] || 0) + 1;
                            return acc;
                          }, {})
                        ).sort(([, a]: any, [, b]: any) => b - a).slice(0, 8).map(([name, count]: any) => (
                          <div key={name} className="flex items-center gap-3">
                            <span className="text-sm text-gray-700 w-44 truncate">{name}</span>
                            <div className="flex-1 bg-gray-100 rounded-full h-2">
                              <div className="bg-blue-950 rounded-full h-2" style={{ width: `${Math.min(100, (count / fines.length) * 100)}%` }} />
                            </div>
                            <span className="text-sm font-bold text-blue-950 w-8 text-right">{count}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* PAYMENTS TAB */}
          {tab === 'payments' && (
            <div className="space-y-4">
              {/* Filter Tabs */}
              <div className="flex items-center gap-2 flex-wrap">
                {(['pending_review', 'approved', 'rejected', 'all'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => { setPaymentsFilter(f); fetchPayments(f); }}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${paymentsFilter === f ? 'bg-blue-950 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                  >
                    {f === 'pending_review' ? 'Pending Review' : f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                    {f === 'pending_review' && payments.filter(p => p.approval_status === 'pending_review').length > 0 && paymentsFilter !== 'pending_review' && (
                      <span className="ml-1.5 inline-flex items-center justify-center w-4 h-4 text-xs font-bold bg-orange-500 text-white rounded-full">{payments.filter(p => p.approval_status === 'pending_review').length}</span>
                    )}
                  </button>
                ))}
                <button onClick={() => fetchPayments()} className="ml-auto px-4 py-2 text-xs font-semibold text-blue-600 hover:underline">Refresh</button>
              </div>

              {paymentMsg.text && (
                <div className={`px-4 py-3 rounded-xl text-sm font-medium ${paymentMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                  {paymentMsg.text}
                </div>
              )}

              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-blue-950">GovPay Payment Approvals ({payments.length})</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Review bank transfer payments submitted by citizens for your fines</p>
                  </div>
                </div>

                {paymentsLoading ? (
                  <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
                ) : payments.length === 0 ? (
                  <div className="text-center py-16">
                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <p className="text-gray-400 text-sm">No payments in this category</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {payments.map((p: any) => (
                      <div key={p._id} className="px-5 py-5 hover:bg-gray-50">
                        {/* Payment Header */}
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="font-mono text-xs font-bold text-blue-950 bg-blue-50 px-2 py-0.5 rounded-lg">{p.govpay_reference}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                                p.approval_status === 'pending_review' ? 'bg-orange-100 text-orange-700' :
                                p.approval_status === 'approved' ? 'bg-green-100 text-green-700' :
                                'bg-red-100 text-red-700'
                              }`}>
                                {p.approval_status === 'pending_review' ? 'Pending Review' : p.approval_status === 'approved' ? 'Approved' : 'Rejected'}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-gray-900">{p.fine?.driver_name || '—'}</p>
                            <p className="text-xs text-gray-500">NIC: {p.fine?.nic || '—'} · Vehicle: {p.fine?.vehicle_number || '—'}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="font-black text-lg text-green-600">LKR {(p.amount || 0).toLocaleString()}</p>
                            <p className="text-xs text-gray-400">{p.submitted_at ? new Date(p.submitted_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}</p>
                          </div>
                        </div>

                        {/* Payment Details Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3 text-xs bg-gray-50 rounded-xl p-3">
                          <div>
                            <p className="text-gray-400 font-semibold uppercase tracking-wide mb-0.5">Violation</p>
                            <p className="text-gray-800 font-medium">{p.fine?.violation_name || '—'}</p>
                          </div>
                          <div>
                            <p className="text-gray-400 font-semibold uppercase tracking-wide mb-0.5">Bank Transfer Ref</p>
                            <p className="font-mono text-gray-800 font-bold">{p.payment_proof_reference || <span className="italic text-gray-400">Not submitted yet</span>}</p>
                          </div>
                          <div>
                            <p className="text-gray-400 font-semibold uppercase tracking-wide mb-0.5">Paid To</p>
                            <p className="text-gray-800">{p.department_bank_account?.bank_name || '—'} · {p.department_bank_account?.account_number || '—'}</p>
                          </div>
                        </div>

                        {/* Rejection reason (if rejected) */}
                        {p.approval_status === 'rejected' && p.rejection_reason && (
                          <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-3 text-xs text-red-700">
                            <span className="font-semibold">Rejection Reason: </span>{p.rejection_reason}
                          </div>
                        )}

                        {/* Actions (only for pending_review) */}
                        {p.approval_status === 'pending_review' && p.payment_proof_reference && (
                          <div className="space-y-2">
                            {rejectingId === p._id ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  placeholder="Rejection reason (required)..."
                                  value={rejectReason}
                                  onChange={e => setRejectReason(e.target.value)}
                                  className="w-full px-3 py-2 border border-red-200 rounded-xl text-sm focus:outline-none focus:border-red-400"
                                />
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => reviewPayment(p._id, 'reject', rejectReason)}
                                    disabled={!rejectReason.trim() || paymentActionLoading === p._id}
                                    className="flex-1 py-2 bg-red-600 text-white text-sm font-bold rounded-xl hover:bg-red-700 disabled:opacity-50"
                                  >
                                    {paymentActionLoading === p._id ? 'Rejecting...' : 'Confirm Reject'}
                                  </button>
                                  <button onClick={() => { setRejectingId(''); setRejectReason(''); }} className="px-4 py-2 text-sm text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-100">Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => reviewPayment(p._id, 'approve')}
                                  disabled={paymentActionLoading === p._id}
                                  className="flex-1 py-2.5 bg-green-600 text-white text-sm font-bold rounded-xl hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                  {paymentActionLoading === p._id ? (
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                  Approve Payment
                                </button>
                                <button
                                  onClick={() => { setRejectingId(p._id); setPaymentMsg({ type: '', text: '' }); }}
                                  className="flex-1 py-2.5 border-2 border-red-200 text-red-600 text-sm font-bold rounded-xl hover:bg-red-50 flex items-center justify-center gap-2"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {p.approval_status === 'pending_review' && !p.payment_proof_reference && (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-3 py-2 text-xs text-yellow-700">
                            Citizen has not yet submitted their bank transfer reference. Awaiting submission.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROFILE TAB */}
          {/* MY PATROL DUTY TAB */}
          {tab === 'my_duty' && (() => {
            // Deduplicate: same location + start_time + end_time = same patrol session
            const _seenKeys = new Set<string>();
            const uniqueDuties = duties.filter((d: any) => {
              const k = `${d.duty_location}|${d.duty_start_time}|${d.duty_end_time}`;
              if (_seenKeys.has(k)) return false;
              _seenKeys.add(k);
              return true;
            });
            const dutyHighRiskCount  = uniqueDuties.filter((d: any) => d.high_risk_area).length;
            const dutyWithBuddyCount = uniqueDuties.filter((d: any) => d.buddy_officer_name).length;
            const dutyTotalSOS       = uniqueDuties.reduce((sum: number, d: any) => sum + (d.sos_in_area ?? 0), 0);
            const DUTY_AVATAR_COLORS = ['bg-indigo-600', 'bg-violet-700', 'bg-cyan-700', 'bg-teal-700', 'bg-blue-700'];
            const dutyAvatarColor = (name?: string) => {
              if (!name) return 'bg-blue-950';
              const hash = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
              return DUTY_AVATAR_COLORS[hash % DUTY_AVATAR_COLORS.length];
            };
            const dutyInitials = (name?: string) => {
              if (!name) return '?';
              return name.split(' ').map((n: string) => n[0] || '').join('').slice(0, 2).toUpperCase();
            };

            return (
              <div className="max-w-3xl mx-auto space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-blue-950">My Patrol Duties</h2>
                    <p className="text-xs text-gray-400 mt-0.5">AI-assigned patrol sessions · Buddy pair system</p>
                  </div>
                  <button
                    onClick={() => {
                      setDutiesLoading(true);
                      setDutiesError('');
                      fetch('/api/police/my-duties', { headers: { Authorization: `Bearer ${token}` } })
                        .then(r => r.json())
                        .then(d => { if (d.success) { setDuties(d.duties || []); setArchivedDuties(d.archived || []); } else setDutiesError(d.error || 'Failed.'); })
                        .catch(() => setDutiesError('Network error.'))
                        .finally(() => setDutiesLoading(false));
                    }}
                    disabled={dutiesLoading}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-white border border-blue-100 rounded-xl hover:bg-blue-50 transition disabled:opacity-50 shadow-sm"
                  >
                    <svg className={`w-3.5 h-3.5 ${dutiesLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Refresh
                  </button>
                </div>

                {dutiesError && (
                  <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-start gap-2">
                    <svg className="w-4 h-4 shrink-0 mt-0.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {dutiesError}
                  </div>
                )}

                {dutiesLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : duties.length === 0 ? (
                  <div className="bg-white rounded-2xl shadow-sm p-14 text-center border border-gray-100">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                      </svg>
                    </div>
                    <p className="text-gray-600 font-semibold">No patrol duties assigned yet.</p>
                    <p className="text-gray-400 text-sm mt-1 max-w-sm mx-auto">The admin will assign duties using the AI assignment system.</p>
                  </div>
                ) : (
                  <>
                    {/* Stats bar */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Active Sessions', value: uniqueDuties.length, color: 'text-blue-950', bg: 'bg-blue-50 border-blue-100', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7' },
                        { label: 'High Risk Zones', value: dutyHighRiskCount, color: 'text-red-600', bg: 'bg-red-50 border-red-100', icon: 'M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
                        { label: 'With Buddy', value: dutyWithBuddyCount, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
                        { label: 'Completed (30d)', value: archivedDuties.length, color: 'text-gray-500', bg: 'bg-gray-50 border-gray-200', icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8l1 12a2 2 0 002 2h8a2 2 0 002-2L19 8m-9 4v4m4-4v4' },
                      ].map(stat => (
                        <div key={stat.label} className={`${stat.bg} border rounded-2xl p-3 flex items-center gap-2.5`}>
                          <svg className={`w-7 h-7 ${stat.color} opacity-60 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={stat.icon} />
                          </svg>
                          <div>
                            <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
                            <p className="text-xs text-gray-500 font-medium leading-tight">{stat.label}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Duty cards */}
                    {uniqueDuties.map((duty: any, idx: number) => {
                      const lat        = parseFloat(duty.latitude || '');
                      const lng        = parseFloat(duty.longitude || '');
                      const hasCoords  = !isNaN(lat) && !isNaN(lng);
                      const sessionNum = duty.session_number || (idx + 1);
                      const isMapOpen  = expandedDutyMap === duty._id;
                      const startStr   = new Date(duty.duty_start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                      const endStr     = new Date(duty.duty_end_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                      const dateStr    = new Date(duty.duty_start_time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                      const fullDate   = new Date(duty.duty_start_time).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

                      return (
                        <div key={duty._id}
                          className={`bg-white rounded-2xl shadow-sm border overflow-hidden ${
                            duty.high_risk_area ? 'border-red-200' : 'border-gray-100'
                          }`}>

                          {/* Top strip */}
                          <div className={`flex items-center justify-between px-4 py-3 border-b ${
                            duty.high_risk_area
                              ? 'bg-gradient-to-r from-red-50 to-orange-50 border-red-100'
                              : 'bg-gradient-to-r from-blue-50 to-slate-50 border-blue-100'
                          }`}>
                            <div className="flex items-center gap-2.5">
                              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm ${
                                duty.high_risk_area ? 'bg-red-500' : 'bg-blue-950'
                              }`}>
                                {sessionNum}
                              </span>
                              <div>
                                <p className="font-bold text-blue-950 text-sm leading-tight">{duty.duty_location}</p>
                                <p className="text-xs text-gray-400 mt-0.5">{dateStr}</p>
                              </div>
                            </div>
                            <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border ${
                              duty.high_risk_area
                                ? 'bg-red-100 text-red-700 border-red-200'
                                : 'bg-green-50 text-green-700 border-green-200'
                            }`}>
                              {duty.high_risk_area ? 'High Risk' : 'Normal Zone'}
                            </span>
                          </div>

                          <div className="p-4">
                            {/* Stats grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                                <p className="text-xs text-gray-400 font-semibold uppercase mb-0.5">Date</p>
                                <p className="text-blue-950 font-bold text-xs leading-snug">{fullDate}</p>
                              </div>
                              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                                <p className="text-xs text-gray-400 font-semibold uppercase mb-0.5">Time</p>
                                <p className="text-blue-950 font-bold text-sm">{startStr}</p>
                                <p className="text-gray-400 text-xs">to {endStr}</p>
                              </div>
                              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100 text-center">
                                <p className="text-xs text-gray-400 font-semibold uppercase mb-1">Fines</p>
                                <p className="text-blue-950 font-bold text-lg leading-none">{duty.fines_in_area ?? 0}</p>
                              </div>
                              <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100 text-center">
                                <p className="text-xs text-gray-400 font-semibold uppercase mb-1">SOS</p>
                                <p className={`font-bold text-lg leading-none ${(duty.sos_in_area ?? 0) > 0 ? 'text-red-600' : 'text-gray-300'}`}>
                                  {duty.sos_in_area ?? 0}
                                </p>
                              </div>
                            </div>

                            {/* Patrol partner divider */}
                            <div className="flex items-center gap-2 mb-3">
                              <div className="h-px flex-1 bg-gray-100" />
                              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest px-2">Patrol Partner</span>
                              <div className="h-px flex-1 bg-gray-100" />
                            </div>

                            {duty.buddy_officer_name ? (
                              <div className="flex items-center gap-3 bg-blue-50 rounded-xl p-3 border border-blue-100 mb-3">
                                <div className={`w-10 h-10 ${dutyAvatarColor(duty.buddy_officer_name)} rounded-full flex items-center justify-center shrink-0 shadow-sm`}>
                                  <span className="text-white text-xs font-bold">{dutyInitials(duty.buddy_officer_name)}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs text-blue-400 font-semibold uppercase tracking-wide">Buddy Officer</p>
                                  <p className="text-blue-950 font-bold text-sm leading-tight">{duty.buddy_officer_name}</p>
                                  {duty.buddy_officer_phone
                                    ? <p className="text-gray-500 text-xs font-mono mt-0.5">{duty.buddy_officer_phone}</p>
                                    : <p className="text-gray-400 text-xs mt-0.5 italic">No phone on record</p>
                                  }
                                </div>
                                {duty.buddy_officer_phone && (
                                  <a
                                    href={`tel:${duty.buddy_officer_phone}`}
                                    className="shrink-0 flex items-center gap-1.5 px-3 py-2 bg-blue-950 text-white text-xs font-semibold rounded-xl hover:bg-blue-900 transition shadow-sm"
                                  >
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                    Call
                                  </a>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 bg-amber-50 rounded-xl p-3 border border-amber-100 mb-3">
                                <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <p className="text-xs text-amber-700 font-medium">
                                  No buddy partner assigned. Contact your supervisor if this is unexpected.
                                </p>
                              </div>
                            )}

                            {/* Map toggle */}
                            {hasCoords ? (
                              <>
                                <button
                                  onClick={() => setExpandedDutyMap(isMapOpen ? null : duty._id)}
                                  className="flex items-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-2 rounded-xl transition border border-blue-100 w-full justify-center"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                  </svg>
                                  {isMapOpen ? 'Hide Patrol Zone Map' : 'Show Patrol Zone Map (500 m radius)'}
                                </button>
                                {isMapOpen && (
                                  <div className="mt-3">
                                    <OfficerDutyMap latitude={lat} longitude={lng} locationLabel={duty.duty_location} />
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="p-3 text-center text-xs text-gray-400 bg-gray-50 rounded-xl border border-gray-100">
                                No GPS coordinates available for this assignment.
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* ── Archived sessions ───────────────────────────── */}
                    {archivedDuties.length > 0 && (
                      <div className="pt-2">
                        <button
                          onClick={() => setShowDutyArchive(v => !v)}
                          className="w-full flex items-center justify-between px-4 py-3 bg-white border border-gray-200 rounded-2xl shadow-sm hover:bg-gray-50 transition"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center">
                              <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                  d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8l1 12a2 2 0 002 2h8a2 2 0 002-2L19 8m-9 4v4m4-4v4" />
                              </svg>
                            </div>
                            <div className="text-left">
                              <p className="font-bold text-gray-600 text-sm">Completed Sessions Archive</p>
                              <p className="text-xs text-gray-400">{archivedDuties.length} session{archivedDuties.length !== 1 ? 's' : ''} completed in the last 30 days</p>
                            </div>
                          </div>
                          <svg className={`w-4 h-4 text-gray-400 transition-transform ${showDutyArchive ? 'rotate-180' : ''}`}
                            fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>

                        {showDutyArchive && (
                          <div className="mt-3 space-y-3">
                            {archivedDuties.map((duty: any, idx: number) => {
                              const aLat = parseFloat(duty.latitude || '');
                              const aLng = parseFloat(duty.longitude || '');
                              const aHasCoords = !isNaN(aLat) && !isNaN(aLng);
                              const aMapOpen = expandedDutyMap === `arch-${duty._id}`;
                              const startStr = new Date(duty.duty_start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                              const endStr   = new Date(duty.duty_end_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                              const dateStr  = new Date(duty.duty_start_time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                              return (
                                <div key={duty._id} className="bg-white rounded-2xl border border-gray-200 overflow-hidden opacity-80">
                                  <div className="flex items-center justify-between px-4 py-2.5 border-b bg-gray-50 border-gray-100">
                                    <div className="flex items-center gap-2">
                                      <span className="w-6 h-6 rounded-full bg-gray-400 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                        {duty.session_number || idx + 1}
                                      </span>
                                      <div>
                                        <p className="font-bold text-gray-600 text-sm leading-tight">{duty.duty_location}</p>
                                        <p className="text-xs text-gray-400">{dateStr} · {startStr} – {endStr}</p>
                                      </div>
                                    </div>
                                    <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-full border border-gray-200">
                                      Completed
                                    </span>
                                  </div>
                                  <div className="px-4 py-3">
                                    {duty.buddy_officer_name ? (
                                      <div className="flex items-center gap-2.5 bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                                        <div className={`w-8 h-8 ${dutyAvatarColor(duty.buddy_officer_name)} rounded-full flex items-center justify-center shrink-0 opacity-70`}>
                                          <span className="text-white text-xs font-bold">{dutyInitials(duty.buddy_officer_name)}</span>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs text-gray-400 font-semibold">Buddy Officer</p>
                                          <p className="text-gray-600 font-bold text-sm">{duty.buddy_officer_name}</p>
                                          {duty.buddy_officer_phone && (
                                            <p className="text-gray-400 text-xs font-mono">{duty.buddy_officer_phone}</p>
                                          )}
                                        </div>
                                      </div>
                                    ) : (
                                      <p className="text-xs text-gray-400 italic">No buddy partner was assigned.</p>
                                    )}
                                    {aHasCoords && (
                                      <div className="mt-2">
                                        <button
                                          onClick={() => setExpandedDutyMap(aMapOpen ? null : `arch-${duty._id}`)}
                                          className="text-xs text-gray-500 hover:text-blue-700 underline"
                                        >
                                          {aMapOpen ? 'Hide map' : 'View patrol zone map'}
                                        </button>
                                        {aMapOpen && (
                                          <div className="mt-2">
                                            <OfficerDutyMap latitude={aLat} longitude={aLng} locationLabel={duty.duty_location} />
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {tab === 'profile' && (
            <div className="max-w-2xl mx-auto space-y-5">

              {/* Identity — read-only */}
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-bold text-blue-950 mb-1">Identity Information</h2>
                <p className="text-xs text-gray-400 mb-4">These fields are locked and cannot be changed after registration</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: 'Full Name',  value: profileForm.name },
                    { label: 'Email',      value: profileForm.email },
                    { label: 'NIC Number', value: profileForm.nic },
                    { label: 'Department', value: profileForm.department },
                  ].map(f => (
                    <div key={f.label}>
                      <label className="block text-xs font-semibold text-gray-500 mb-1">{f.label}</label>
                      <div className="w-full px-3 py-2.5 bg-gray-100 rounded-xl text-sm text-gray-500 flex items-center justify-between">
                        <span className="truncate">{f.value || '—'}</span>
                        <span className="ml-2 text-xs bg-gray-200 text-gray-400 px-1.5 py-0.5 rounded-full flex-shrink-0">locked</span>
                      </div>
                    </div>
                  ))}
                  {/* Branch — editable but shown here as current assignment */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Current Station</label>
                    <div className="w-full px-3 py-2.5 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-900 font-medium flex items-center justify-between">
                      <span className="truncate">{profileBranch || '— Not assigned —'}</span>
                      <span className="ml-2 text-xs bg-blue-100 text-blue-500 px-1.5 py-0.5 rounded-full flex-shrink-0">editable below</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Editable: Phone + Branch */}
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-bold text-blue-950 mb-1">Contact &amp; Assignment</h2>
                <p className="text-xs text-gray-400 mb-4">Update your phone number and assigned station</p>
                {profileMsg.text && (
                  <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${profileMsg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{profileMsg.text}</div>
                )}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={e => setProfilePhone(e.target.value)}
                      placeholder="e.g. 0771234567"
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Branch / Station</label>
                    <select
                      value={profileBranch}
                      onChange={e => setProfileBranch(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950 bg-white"
                    >
                      <option value="">— Select station —</option>
                      {(() => {
                        const grouped = POLICE_STATIONS.reduce<Record<string, typeof POLICE_STATIONS>>((acc, s) => {
                          if (!acc[s.division]) acc[s.division] = [];
                          acc[s.division].push(s);
                          return acc;
                        }, {});
                        return Object.entries(grouped).map(([division, stations]) => (
                          <optgroup key={division} label={division}>
                            {stations.map(s => (
                              <option key={s.id} value={s.name}>{s.name}</option>
                            ))}
                          </optgroup>
                        ));
                      })()}
                    </select>
                  </div>
                </div>
                <button onClick={submitProfile} disabled={profileLoading} className="mt-4 px-6 py-2.5 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-60 text-sm">
                  {profileLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>

              {/* Bank Account — read-only, set by admin */}
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-bold text-blue-950 mb-1">Department Bank Account</h2>
                <p className="text-xs text-gray-400 mb-4">Set by admin — used for GovPay fine collection. Contact your administrator to update.</p>
                {(user as any)?.bank_account?.account_number ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: 'Bank Name',      value: (user as any).bank_account.bank_name },
                      { label: 'Account Number', value: (user as any).bank_account.account_number },
                      { label: 'Account Holder', value: (user as any).bank_account.account_holder },
                      { label: 'Bank Branch',    value: (user as any).bank_account.branch },
                    ].map(f => (
                      <div key={f.label}>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">{f.label}</label>
                        <div className="w-full px-3 py-2.5 bg-gray-100 rounded-xl text-sm text-gray-600 font-medium flex items-center justify-between">
                          <span className="truncate">{f.value || '—'}</span>
                          <span className="ml-2 text-xs bg-gray-200 text-gray-400 px-1.5 py-0.5 rounded-full flex-shrink-0">locked</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-xl">
                    <svg className="w-4 h-4 text-yellow-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-xs text-yellow-800">No bank account set yet. Ask your administrator to add the department bank account.</p>
                  </div>
                )}
              </div>

              {/* Change Password */}
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-bold text-blue-950 mb-1">Change Password</h2>
                <p className="text-xs text-gray-400 mb-4">Update your login password</p>
                {pwMsg.text && (
                  <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${pwMsg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{pwMsg.text}</div>
                )}
                <div className="space-y-3">
                  {[
                    { key: 'currentPassword', label: 'Current Password' },
                    { key: 'newPassword', label: 'New Password' },
                    { key: 'confirmPassword', label: 'Confirm New Password' },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">{f.label}</label>
                      <input
                        type="password"
                        value={(pwForm as any)[f.key]}
                        onChange={e => setPwForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
                      />
                    </div>
                  ))}
                </div>
                <button onClick={submitPassword} disabled={pwLoading} className="mt-4 px-6 py-2.5 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-60 text-sm">
                  {pwLoading ? 'Changing...' : 'Change Password'}
                </button>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
