from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
import pandas as pd
import io
import os
from backend.services.pdf_builder import generate_risk_report_pdf

router = APIRouter(prefix="/api/export", tags=["export"])

class PdfExportRequest(BaseModel):
    filename: str
    target_column: str
    algorithm: str
    model_metrics: Dict[str, Any]
    baseline_metrics: Dict[str, Any]
    guardrails: List[Dict[str, Any]]

class CsvExportRequest(BaseModel):
    file_path: str
    predictions: List[Dict[str, Any]]

@router.post("/pdf")
def export_pdf_report(req: PdfExportRequest):
    try:
        pdf_bytes = generate_risk_report_pdf(
            filename=req.filename,
            target_column=req.target_column,
            algorithm=req.algorithm,
            model_metrics=req.model_metrics,
            baseline_metrics=req.baseline_metrics,
            guardrails=req.guardrails
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=Risk_Evaluation_{req.filename}.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")

@router.post("/csv")
def export_enriched_csv(req: CsvExportRequest):
    if not os.path.exists(req.file_path):
        raise HTTPException(status_code=404, detail="Original dataset file not found")

    try:
        df = pd.read_csv(req.file_path) if req.file_path.endswith(".csv") else pd.read_excel(req.file_path)

        # Append prediction columns
        pred_classes = [p.get("predicted_class") for p in req.predictions]
        pred_probs = [p.get("predicted_risk_probability") for p in req.predictions]

        if len(pred_classes) == len(df):
            df["predicted_class"] = pred_classes
            df["predicted_risk_probability"] = pred_probs

        out_buffer = io.StringIO()
        df.to_csv(out_buffer, index=False)
        csv_bytes = out_buffer.getvalue().encode("utf-8")

        return Response(
            content=csv_bytes,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=predictions_enriched.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CSV enrichment failed: {str(e)}")

