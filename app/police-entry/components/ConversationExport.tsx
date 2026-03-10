'use client';

import React from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface ConversationMessage {
  speaker: string;
  text: string;
  language: string;
  timestamp: Date;
}

interface ConversationExportProps {
  conversation: ConversationMessage[];
  officerName: string;
  caseNumber: string;
  location: string;
  sessionId: string;
}

export async function exportToPdf({
  conversation,
  officerName,
  caseNumber,
  location,
  sessionId,
}: ConversationExportProps) {
  // Build an off-screen HTML container that the browser will render with proper Unicode / Sinhala glyphs
  const container = document.createElement('div');
  container.style.cssText =
    'position:fixed;left:-9999px;top:0;width:794px;padding:40px 50px;background:#fff;font-family:"Noto Sans Sinhala",sans-serif;color:#000;';

  const date = new Date().toLocaleDateString();

  const rows = conversation
    .map((msg) => {
      const label = msg.speaker === 'Speaker 1' ? 'Officer' : 'Civilian';
      const time = new Date(msg.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const bgColor = msg.speaker === 'Speaker 1' ? '#e0edff' : '#e0faf0';
      return `
        <div style="margin-bottom:10px;padding:10px 14px;border-radius:8px;background:${bgColor};">
          <div style="font-weight:700;font-size:12px;margin-bottom:4px;">${label} <span style="font-weight:400;color:#666;">[${time}]</span></div>
          <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;">${msg.text}</div>
        </div>`;
    })
    .join('');

  container.innerHTML = `
    <div style="text-align:center;margin-bottom:24px;">
      <h1 style="font-size:22px;font-weight:800;margin:0 0 4px;">POLICE INQUIRY RECORD</h1>
      <p style="font-size:11px;color:#666;margin:0;">පොලිස් විමර්ශන වාර්තාව</p>
    </div>
    <div style="font-size:12px;line-height:1.8;margin-bottom:16px;">
      <div><strong>Date / දිනය:</strong> ${date}</div>
      <div><strong>Officer / නිලධාරියා:</strong> ${officerName}</div>
      ${caseNumber ? `<div><strong>Case No / නඩු අංකය:</strong> ${caseNumber}</div>` : ''}
      ${location ? `<div><strong>Location / ස්ථානය:</strong> ${location}</div>` : ''}
      <div><strong>Session:</strong> ${sessionId}</div>
    </div>
    <hr style="border:none;border-top:1px solid #ccc;margin-bottom:16px;" />
    ${rows}
    <div style="margin-top:40px;display:flex;justify-content:space-between;font-size:12px;">
      <div style="text-align:center;">
        <div style="border-top:1px solid #000;width:180px;padding-top:6px;">Officer Signature<br/>නිලධාරියාගේ අත්සන</div>
      </div>
      <div style="text-align:center;">
        <div style="border-top:1px solid #000;width:180px;padding-top:6px;">Declarant Signature<br/>ප්‍රකාශකයාගේ අත්සන</div>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
    });

    const imgWidth = 210; // A4 mm
    const pageHeight = 297;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const doc = new jsPDF('p', 'mm', 'a4');

    let heightLeft = imgHeight;
    let position = 0;

    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position -= pageHeight;
      doc.addPage();
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    doc.save(`police-entry-${sessionId}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}

export function printConversation() {
  window.print();
}
