import io
from typing import Dict, Any, List
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from datetime import datetime

def generate_risk_report_pdf(
    filename: str,
    target_column: str,
    algorithm: str,
    model_metrics: Dict[str, Any],
    baseline_metrics: Dict[str, Any],
    guardrails: List[Dict[str, Any]]
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#065f46")
    )
    subtitle_style = ParagraphStyle(
        "DocSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#4b5563")
    )
    h2_style = ParagraphStyle(
        "H2",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=13,
        leading=16,
        textColor=colors.HexColor("#1f2937"),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#374151")
    )

    elements = []

    # Title & Metadata
    elements.append(Paragraph("PES 3850 — Sports Analytics Risk Report", title_style))
    elements.append(Paragraph(f"Executive Evaluation Summary • Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}", subtitle_style))
    elements.append(Spacer(1, 8))
    elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#10b981"), spaceBefore=2, spaceAfter=12))

    # Context Details
    meta_data = [
        [Paragraph("<b>Dataset:</b>", body_style), Paragraph(str(filename), body_style),
         Paragraph("<b>Target Outcome:</b>", body_style), Paragraph(str(target_column), body_style)],
        [Paragraph("<b>Primary Algorithm:</b>", body_style), Paragraph(algorithm.replace("_", " ").title(), body_style),
         Paragraph("<b>Evaluation Protocol:</b>", body_style), Paragraph("Honest Baseline Comparison", body_style)]
    ]
    t_meta = Table(meta_data, colWidths=[100, 170, 110, 160])
    t_meta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f9fafb")),
        ("PADDING", (0, 0), (-1, -1), 5),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
    ]))
    elements.append(t_meta)
    elements.append(Spacer(1, 14))

    # Metrics Comparison Table
    elements.append(Paragraph("Model vs. Dummy (Majority Class) Baseline", h2_style))
    metrics_data = [
        ["Metric", f"Primary Model ({algorithm.replace('_', ' ').title()})", "Majority Baseline", "Gain / Lift"],
        ["PR-AUC (Primary)", f"{model_metrics.get('pr_auc', 0):.3f}", f"{baseline_metrics.get('pr_auc', 0):.3f}", f"+{model_metrics.get('pr_auc', 0) - baseline_metrics.get('pr_auc', 0):.3f}"],
        ["F1-Score", f"{model_metrics.get('f1_score', 0):.3f}", f"{baseline_metrics.get('f1_score', 0):.3f}", f"+{model_metrics.get('f1_score', 0) - baseline_metrics.get('f1_score', 0):.3f}"],
        ["Recall (Sensitivity)", f"{model_metrics.get('recall', 0):.3f}", f"{baseline_metrics.get('recall', 0):.3f}", f"+{model_metrics.get('recall', 0) - baseline_metrics.get('recall', 0):.3f}"],
        ["Precision", f"{model_metrics.get('precision', 0):.3f}", f"{baseline_metrics.get('precision', 0):.3f}", f"+{model_metrics.get('precision', 0) - baseline_metrics.get('precision', 0):.3f}"],
        ["Raw Accuracy", f"{model_metrics.get('raw_accuracy', 0):.3f}", f"{baseline_metrics.get('raw_accuracy', 0):.3f}", "-"]
    ]
    t_metrics = Table(metrics_data, colWidths=[140, 130, 130, 140])
    t_metrics.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#065f46")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("ALIGN", (1, 0), (-1, -1), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f3f4f6")]),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    elements.append(t_metrics)
    elements.append(Spacer(1, 14))

    # Guardrails Table
    elements.append(Paragraph("Automated Methodology Guardrails", h2_style))
    g_rows = [["#", "Guardrail Rule", "Status", "Evaluation Details"]]
    for g in guardrails:
        status_label = g.get("level", "info").upper()
        g_rows.append([
            str(g.get("id", "")),
            g.get("name", ""),
            status_label,
            Paragraph(f"<b>{g.get('title', '')}</b>: {g.get('message', '')}", body_style)
        ])

    t_guardrails = Table(g_rows, colWidths=[25, 125, 65, 325])
    t_guardrails.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#374151")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
        ("PADDING", (0, 0), (-1, -1), 5),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    elements.append(t_guardrails)

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()

