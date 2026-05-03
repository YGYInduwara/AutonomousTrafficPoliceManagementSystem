'use client';

import React from 'react';
import jsPDF from 'jspdf';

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

export function exportToPdf({
  conversation,
  officerName,
  caseNumber,
  location,
  sessionId,
}: ConversationExportProps) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('POLICE INQUIRY RECORD', pageWidth / 2, 20, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 35);
  doc.text(`Officer: ${officerName}`, 14, 42);
  if (caseNumber) doc.text(`Case No: ${caseNumber}`, 14, 49);
  if (location) doc.text(`Location: ${location}`, 14, 56);
  doc.text(`Session: ${sessionId}`, 14, 63);

  // Divider
  doc.setLineWidth(0.5);
  doc.line(14, 68, pageWidth - 14, 68);

  // Conversation
  let y = 78;
  doc.setFontSize(10);

  conversation.forEach((msg) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }

    const speakerLabel = msg.speaker === 'Speaker 1' ? 'Officer' : 'Civilian';
    const time = new Date(msg.timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    doc.setFont('helvetica', 'bold');
    doc.text(`${speakerLabel} [${time}]:`, 14, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(msg.text, pageWidth - 28);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 6;
  });

  // Signature lines
  y += 15;
  if (y > 250) {
    doc.addPage();
    y = 30;
  }
  doc.line(14, y, 80, y);
  doc.text('Officer Signature', 14, y + 6);
  doc.line(pageWidth - 80, y, pageWidth - 14, y);
  doc.text('Declarant Signature', pageWidth - 80, y + 6);

  doc.save(`police-entry-${sessionId}.pdf`);
}

export function printConversation() {
  window.print();
}
