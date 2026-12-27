/**
 * Genera y exporta el reporte clínico de MiDosis en PDF.
 * Funciona en navegador web y en Android (Capacitor) sin bundler.
 */
async function exportarReportePDF(data, tituloPeriodo = 'Reporte General') {
  const { jsPDF } = window.jspdf;
  if (!jsPDF) {
    throw new Error('No se cargó la librería jsPDF.');
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const fechaEmision = new Date().toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Encabezado
  doc.setFillColor(20, 163, 156); // #14a39c
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('MiDosis — Reporte Clínico', 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${tituloPeriodo}  |  Generado el ${fechaEmision}`, 14, 18);

  let yPos = 32;

  // 1. Medicamentos
  doc.setTextColor(20, 36, 36);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Medicamentos configurados', 14, yPos);

  const medsRows = (data.meds || []).map((m) => [
    m.name || '',
    m.concentration || '-',
    `${m.qty} ${m.unit || ''}`.trim(),
    (m.times || []).join(', '),
    `${m.stock ?? '-'} ${m.presentation || ''}`.trim(),
  ]);

  doc.autoTable({
    startY: yPos + 3,
    head: [['Medicamento', 'Concentración', 'Dosis', 'Horarios', 'Inventario']],
    body: medsRows.length ? medsRows : [['Sin medicamentos registrados', '', '', '', '']],
    headStyles: { fillColor: [20, 163, 156] },
    styles: { fontSize: 9, cellPadding: 2.5 },
  });

  yPos = doc.lastAutoTable.finalY + 10;

  // 2. Historial de tomas
  const medNameById = Object.fromEntries((data.meds || []).map((m) => [m.id, m.name]));

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Historial de tomas', 14, yPos);

  const logsRows = [...(data.logs || [])]
    .sort((a, b) => (b.date + b.scheduledTime).localeCompare(a.date + a.scheduledTime))
    .slice(0, 50)
    .map((l) => [
      l.date || '',
      l.scheduledTime || '',
      l.actualTime || '-',
      medNameById[l.medId] || 'Desconocido',
      l.status === 'taken' ? 'Tomada' : l.status,
    ]);

  doc.autoTable({
    startY: yPos + 3,
    head: [['Fecha', 'Programada', 'Real', 'Medicamento', 'Estado']],
    body: logsRows.length ? logsRows : [['Sin tomas registradas', '', '', '', '']],
    headStyles: { fillColor: [16, 133, 127] },
    styles: { fontSize: 8.5, cellPadding: 2 },
  });

  yPos = doc.lastAutoTable.finalY + 10;

  if (yPos > 240) {
    doc.addPage();
    yPos = 20;
  }

  // 3. Mediciones
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Mediciones (Presión arterial y Pulso)', 14, yPos);

  const measRows = [...(data.measurements || [])]
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    .slice(0, 50)
    .map((m) => {
      const valor =
        m.type === 'presion'
          ? `${m.systolic}/${m.diastolic} ${m.unit || 'mmHg'}`
          : `${m.value} ${m.unit || 'lpm'}`;
      const tipo = m.type === 'presion' ? 'Presión arterial' : 'Pulso';
      return [m.date || '', m.time || '', tipo, valor];
    });

  doc.autoTable({
    startY: yPos + 3,
    head: [['Fecha', 'Hora', 'Tipo', 'Resultado']],
    body: measRows.length ? measRows : [['Sin mediciones registradas', '', '', '']],
    headStyles: { fillColor: [20, 163, 156] },
    styles: { fontSize: 8.5, cellPadding: 2 },
  });

  // Pie de página
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(130, 140, 140);
    doc.text(`Página ${i} de ${totalPages} — Generado desde MiDosis`, 105, 290, {
      align: 'center',
    });
  }

  const fileName = `Reporte-MiDosis-${new Date().toISOString().slice(0, 10)}.pdf`;

  // En Android (Capacitor) usamos Filesystem + Share nativos
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
    const { Filesystem, Share } = cap.Plugins;
    const base64Data = doc.output('datauristring').split(',')[1];

    const savedFile = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: 'CACHE',
    });

    await Share.share({
      title: 'Reporte MiDosis',
      text: 'Aquí tienes el reporte clínico exportado desde MiDosis.',
      url: savedFile.uri,
      dialogTitle: 'Guardar o compartir PDF',
    });
  } else {
    doc.save(fileName);
  }
}

window.exportarReportePDF = exportarReportePDF;
