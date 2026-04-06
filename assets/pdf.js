import { APP_CONFIG } from './app-config.js';

function euro(v) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v || 0);
}

function safe(v) {
  return String(v ?? '—');
}

function drawHeader(doc, title, subtitle = '') {
  doc.setFillColor(16, 37, 27);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(title, 18, 16);
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(subtitle, 18, 22);
  }
}

function drawFooter(doc) {
  const page = doc.getNumberOfPages();
  const current = doc.internal.getCurrentPageInfo().pageNumber;
  doc.setDrawColor(220, 232, 223);
  doc.line(18, 287, 192, 287);
  doc.setTextColor(89, 114, 101);
  doc.setFontSize(8.5);
  doc.text("EcoVertaConsul't — Pré-diagnostic Décret BACS", 18, 292);
  doc.text(`Page ${current}/${page}`, 192, 292, { align: 'right' });
}

function drawSectionTitle(doc, title, y) {
  doc.setTextColor(16, 37, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 18, y);
}

function drawKpiCard(doc, x, y, w, h, label, value) {
  doc.setFillColor(248, 251, 249);
  doc.setDrawColor(217, 232, 223);
  doc.roundedRect(x, y, w, h, 4, 4, 'FD');
  doc.setTextColor(89, 114, 101);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(label.toUpperCase(), x + 5, y + 8);
  doc.setTextColor(22, 50, 39);
  doc.setFontSize(13);
  doc.text(value, x + 5, y + 17);
}

function writeBullets(doc, bullets, x, y, width, lineHeight = 5.5) {
  let cursor = y;
  bullets.forEach(bullet => {
    const lines = doc.splitTextToSize(`• ${bullet}`, width);
    doc.text(lines, x, cursor);
    cursor += lines.length * lineHeight;
  });
  return cursor;
}

async function loadImageAsDataUrl(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Impossible de charger l'image: ${response.status}`);
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function addFooters(doc) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    drawFooter(doc);
  }
}

export async function exportPortfolioPdf(data) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const coverUrl = new URL('./img/pdf-cover.png', import.meta.url).href;

  try {
    const coverDataUrl = await loadImageAsDataUrl(coverUrl);
    doc.addImage(coverDataUrl, 'PNG', 0, 0, 210, 297);
  } catch (error) {
    console.warn('Couverture PDF non chargée, rendu de secours utilisé.', error);
    doc.setFillColor(244, 250, 247);
    doc.rect(0, 0, 210, 297, 'F');
  }

  doc.setFillColor(16, 37, 27);
  doc.roundedRect(15, 22, 180, 88, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text("EcoVertaConsul't", 22, 38);
  doc.setFontSize(18);
  doc.text('Pré-diagnostic Décret BACS', 22, 52);
  doc.setFontSize(13);
  const intro = doc.splitTextToSize('Lecture portefeuille de maturité, priorisation des actions de pilotage et aide au cadrage avant audit ou consultation détaillée.', 145);
  doc.text(intro, 22, 64);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Portefeuille : ${safe(data.portfolioName || 'Sans nom')}`, 22, 86);
  doc.text(`Date : ${new Date().toLocaleDateString('fr-FR')}`, 22, 93);
  doc.text('Document d’aide à la décision — ne vaut pas validation réglementaire.', 22, 100);
  doc.setTextColor(255, 255, 255);
  doc.setFillColor(24, 180, 91);
  doc.roundedRect(22, 118, 70, 12, 6, 6, 'F');
  doc.text(APP_CONFIG.calendlyLabel || 'Planifier un échange', 27, 126);
  doc.link(22, 118, 70, 12, { url: APP_CONFIG.calendlyUrl });

  doc.addPage();
  drawHeader(doc, '1. Synthèse exécutive', 'Lecture portefeuille dans le cadre du Décret BACS');
  const p = data.portfolio;
  const score = Math.round(p.avgLead || 0);
  drawKpiCard(doc, 18, 34, 54, 24, 'Sites', String(p.siteCount || 0));
  drawKpiCard(doc, 78, 34, 54, 24, 'Surface totale', `${Math.round(p.totalSurface || 0).toLocaleString('fr-FR')} m²`);
  drawKpiCard(doc, 138, 34, 54, 24, 'Score EcoVerta', `${score}/100`);
  drawKpiCard(doc, 18, 64, 54, 24, 'CAPEX net', euro(p.totalCapex || 0));
  drawKpiCard(doc, 78, 64, 54, 24, 'Économies/an', euro(p.totalSavings || 0));
  drawKpiCard(doc, 138, 64, 54, 24, 'Fiabilité', `${Math.round(p.avgReliability || 0)}/100`);

  drawSectionTitle(doc, 'Lecture portefeuille', 102);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const readout = [
    `Statut portefeuille : ${safe(p.status)}.`,
    p.roi != null ? `ROI portefeuille estimé à ${p.roi.toFixed(1).replace('.', ',')} ans.` : 'ROI portefeuille non calculable à ce stade.',
    `CO₂ évité estimé : ${Math.round((p.totalCo2 || 0) / 1000).toLocaleString('fr-FR')} t/an.`,
    'Le classement croise potentiel de pilotage, ROI, fiabilité des données et maturité des sites.',
    'Cette note aide à prioriser des actions BACS ; elle ne confirme pas seule l’assujettissement réglementaire de chaque site.'
  ];
  let y = writeBullets(doc, readout, 18, 110, 174, 5.7);

  doc.autoTable({
    startY: y + 6,
    head: [['Site', 'Usage', 'Surface', 'Score', 'Fiabilité', 'ROI']],
    body: (p.ranking || []).map(s => [
      safe(s.name || 'Sans nom'),
      safe(s.usage || '—'),
      `${Math.round(s.surface || 0).toLocaleString('fr-FR')} m²`,
      `${s.leadScore || 0}/100`,
      `${s.reliabilityScore || 0}/100`,
      s.roi != null ? `${s.roi.toFixed(1).replace('.', ',')} ans` : 'n/d'
    ]),
    styles: { fontSize: 9, cellPadding: 2.8 },
    headStyles: { fillColor: [24, 180, 91] },
    alternateRowStyles: { fillColor: [248, 251, 249] }
  });

  doc.addPage();
  drawHeader(doc, '2. Cadre Décret BACS et hypothèses', 'Périmètre de lecture du document');
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  y = writeBullets(doc, [
    'Le document se concentre sur des leviers de pilotage, d’automatisation, de supervision et de mise en données compatibles avec le cadre Décret BACS.',
    'L’assujettissement exact doit être confirmé pour chaque site à partir des systèmes concernés et de leur puissance nominale utile.',
    'Le calcul reste un pré-diagnostic : il ne remplace ni une visite, ni une vérification réglementaire, ni un chiffrage d’exécution.',
    'Les ROI et CAPEX sont des ordres de grandeur de cadrage destinés à prioriser, pas des prix d’engagement.'
  ], 18, 42, 174, 6);
  drawSectionTitle(doc, 'Repères de lecture', y + 8);
  y = writeBullets(doc, [
    'Maturité BACS : lecture interne EcoVerta du niveau de pilotage déclaré.',
    'Fiabilité : robustesse de la lecture en fonction des données saisies et des ratios calculés.',
    'Top actions : mesures BACS priorisées selon le ROI, l’impact et la portée réglementaire.',
    'Prochaine étape : échange de cadrage recommandé pour confirmer le périmètre et le phasage.'
  ], 18, y + 16, 174, 6);
  drawSectionTitle(doc, 'Prochaine étape recommandée', y + 16 + 32);
  doc.textWithLink(APP_CONFIG.calendlyLabel || 'Planifier un échange de cadrage', 18, y + 56, { url: APP_CONFIG.calendlyUrl });
  doc.setTextColor(89, 114, 101);
  doc.text(APP_CONFIG.calendlyHelper || '', 18, y + 63);

  (p.ranking || []).forEach((site, idx) => {
    doc.addPage();
    drawHeader(doc, `3.${idx + 1} Détail site`, safe(site.name || `Site ${idx + 1}`));
    drawKpiCard(doc, 18, 34, 40, 20, 'Score', `${site.leadScore || 0}/100`);
    drawKpiCard(doc, 62, 34, 40, 20, 'Fiabilité', `${site.reliabilityScore || 0}/100`);
    drawKpiCard(doc, 106, 34, 40, 20, 'ROI', site.roi != null ? `${site.roi.toFixed(1).replace('.', ',')} ans` : 'n/d');
    drawKpiCard(doc, 150, 34, 42, 20, 'Économies/an', euro(site.savingsEur || 0));

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('Profil du site', 18, 66);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const profileLines = [
      `Segment : ${safe(site.segment || '—')} · Usage : ${safe(site.usage || '—')} · Surface : ${Math.round(site.surface || 0).toLocaleString('fr-FR')} m²`,
      `Conso actuelle : ${Math.round(site.act || 0).toLocaleString('fr-FR')} kWh · cible : ${Math.round(site.target || 0).toLocaleString('fr-FR')} kWh`,
      `GTB / pilotage déclaré : ${safe(site.gtb || '—')} · maturité BACS : ${safe(site.bacsStage || '—')}`,
      `Intensité : ${safe(site.actualIntensity)} kWh/m² · benchmark : ${safe(site.benchmarkIntensity)} kWh/m² · aide retenue : ${safe(site.aidesPct)}%`
    ];
    let cy = 74;
    profileLines.forEach(line => { doc.text(line, 18, cy); cy += 6; });

    drawSectionTitle(doc, 'Top actions BACS', 102);
    doc.autoTable({
      startY: 108,
      head: [['Action', 'Catégorie', 'Score', 'CAPEX net', 'Économies/an', 'ROI']],
      body: (site.measures || []).map(m => [
        safe(m.label),
        safe(m.category),
        `${m.score}/100`,
        euro(m.capexNet),
        euro(m.savingsEur),
        Number.isFinite(m.payback) ? `${m.payback.toFixed(1).replace('.', ',')} ans` : 'n/d'
      ]),
      styles: { fontSize: 8.8, cellPadding: 2.3 },
      headStyles: { fillColor: [44, 123, 152] },
      alternateRowStyles: { fillColor: [248, 251, 249] }
    });

    let finalY = doc.lastAutoTable.finalY + 8;
    drawSectionTitle(doc, 'Points de vigilance', finalY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.6);
    finalY = writeBullets(doc, (site.warnings || []).slice(0, 5), 18, finalY + 8, 174, 5.3);
    drawSectionTitle(doc, 'Prochaine étape', finalY + 6);
    const next = doc.splitTextToSize(site.nextStep || 'Relire les hypothèses et organiser un échange de cadrage.', 174);
    doc.text(next, 18, finalY + 14);
  });

  doc.addPage();
  drawHeader(doc, '4. Proposition de prochaine étape', 'Transformer ce pré-diagnostic en mission concrète');
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  writeBullets(doc, [
    'Vérifier l’assujettissement et le périmètre des sites à partir des systèmes réellement présents et de leur puissance nominale utile.',
    'Valider les hypothèses de données, les schémas de pilotage et les contraintes d’exploitation.',
    'Prioriser un premier lot d’actions BACS à faible friction puis un second lot plus structurant si nécessaire.',
    'Sécuriser un cadrage d’étude, de consultation ou d’audit détaillé avec un budget et un planning plus robustes.'
  ], 18, 44, 174, 6);
  drawSectionTitle(doc, 'Planifier un échange de cadrage', 92);
  doc.setTextColor(24, 180, 91);
  doc.textWithLink(APP_CONFIG.calendlyLabel || 'Planifier un échange de cadrage', 18, 102, { url: APP_CONFIG.calendlyUrl });
  doc.setTextColor(0, 0, 0);
  doc.text(APP_CONFIG.contactEmail || 'contact@ecovertaconsult.com', 18, 114);
  doc.text("EcoVertaConsul't — La Courneuve (93)", 18, 122);

  addFooters(doc);
  doc.save(`pre-diagnostic-bacs-${safe(data.portfolioName || 'portefeuille').replace(/\s+/g, '-').toLowerCase()}.pdf`);
}
