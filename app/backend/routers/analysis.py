from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from backend.services.eda_engine import run_eda
from backend.services.ml_engine import train_risk_model, suggest_algorithm
from backend.services.clustering_engine import run_athlete_clustering
import pandas as pd
import os

router = APIRouter(prefix="/api/analysis", tags=["analysis"])

class EdaRequest(BaseModel):
    file_path: str

class SuggestRequest(BaseModel):
    file_path: str
    target_column: str
    feature_columns: Optional[List[str]] = None

class PredictRequest(BaseModel):
    file_path: str
    target_column: str
    athlete_id_column: Optional[str] = None
    algorithm: Optional[str] = "leaderboard"
    feature_columns: Optional[List[str]] = None
    test_split_ratio: Optional[float] = 0.20
    balance_classes: Optional[bool] = True
    target_threshold: Optional[float] = None
    target_threshold_type: Optional[str] = None

class ClusteringRequest(BaseModel):
    file_path: str
    feature_columns: Optional[List[str]] = None
    athlete_id_column: Optional[str] = None
    k_clusters: Optional[int] = None
    held_out_column: Optional[str] = None

@router.post("/eda")
def get_eda_analysis(req: EdaRequest):
    try:
        return run_eda(req.file_path)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset file not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"EDA computation failed: {str(e)}")

@router.post("/suggest")
def get_algorithm_suggestion(req: SuggestRequest):
    if not os.path.exists(req.file_path):
        raise HTTPException(status_code=404, detail="Dataset file not found")
    
    try:
        df = pd.read_csv(req.file_path) if req.file_path.endswith(".csv") else pd.read_excel(req.file_path)
        feature_cols = req.feature_columns or [c for c in df.columns if c != req.target_column]
        return suggest_algorithm(df, req.target_column, feature_cols)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/predict")
def run_risk_prediction(req: PredictRequest):
    try:
        result = train_risk_model(
            file_path=req.file_path,
            target_col=req.target_column,
            athlete_id_col=req.athlete_id_column,
            algorithm=req.algorithm or "leaderboard",
            feature_cols=req.feature_columns,
            test_split_ratio=req.test_split_ratio or 0.20,
            balance_classes=req.balance_classes if req.balance_classes is not None else True,
            target_threshold=req.target_threshold,
            target_threshold_type=req.target_threshold_type
        )
        return result
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset file not found")
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Risk prediction failed: {str(e)}")

@router.post("/clustering")
def run_clustering_endpoint(req: ClusteringRequest):
    try:
        result = run_athlete_clustering(
            file_path=req.file_path,
            feature_cols=req.feature_columns,
            athlete_id_col=req.athlete_id_column,
            k_clusters=req.k_clusters,
            held_out_col=req.held_out_column
        )
        return result
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Dataset file not found")
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Clustering analysis failed: {str(e)}")


