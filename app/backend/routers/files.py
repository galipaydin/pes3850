from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import pandas as pd
import numpy as np
import os
from datetime import datetime

router = APIRouter(prefix="/api/files", tags=["files"])

class SliceRequest(BaseModel):
    file_path: str
    offset: int = 0
    limit: int = 50
    sort_column: Optional[str] = None
    sort_direction: Optional[str] = "asc"

class CellUpdate(BaseModel):
    row_index: int
    column: str
    new_value: Any

class SaveRequest(BaseModel):
    file_path: str
    rename_columns: Optional[Dict[str, str]] = None
    drop_row_indices: Optional[List[int]] = None
    cell_updates: Optional[List[CellUpdate]] = None

def load_dataframe(file_path: str) -> pd.DataFrame:
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail=f"File not found: {file_path}")
    
    if file_path.lower().endswith(".xlsx") or file_path.lower().endswith(".xls"):
        return pd.read_excel(file_path)
    else:
        # CSV with encoding fallback
        try:
            return pd.read_csv(file_path, encoding="utf-8")
        except UnicodeDecodeError:
            return pd.read_csv(file_path, encoding="windows-1254")

@router.post("/slice")
def get_file_slice(req: SliceRequest):
    df = load_dataframe(req.file_path)
    total_rows = len(df)
    columns = [str(c) for c in df.columns]

    # Assign internal row index if not present
    df["_row_index"] = range(1, total_rows + 1)

    # Sorting
    if req.sort_column and req.sort_column in df.columns:
        ascending = (req.sort_direction.lower() == "asc") if req.sort_direction else True
        df = df.sort_values(by=req.sort_column, ascending=ascending)

    # Paging slice
    sliced = df.iloc[req.offset : req.offset + req.limit]

    # Convert NaNs to null / empty strings for JSON compatibility
    records = sliced.replace({np.nan: None}).to_dict(orient="records")

    return {
        "total_rows": total_rows,
        "offset": req.offset,
        "limit": req.limit,
        "columns": columns,
        "rows": records
    }

@router.post("/save")
def save_file_modifications(req: SaveRequest):
    df = load_dataframe(req.file_path)

    # 1. Rename columns
    if req.rename_columns:
        df = df.rename(columns=req.rename_columns)

    # 2. Update cells
    if req.cell_updates:
        for update in req.cell_updates:
            # row_index is 1-based data row (matching _row_index) or 0-based
            r_idx = update.row_index
            if 0 <= r_idx < len(df) and update.column in df.columns:
                df.at[r_idx, update.column] = update.new_value

    # 3. Drop rows
    if req.drop_row_indices:
        valid_indices = [idx for idx in req.drop_row_indices if 0 <= idx < len(df)]
        if valid_indices:
            df = df.drop(index=valid_indices).reset_index(drop=True)

    # Save back to disk
    if req.file_path.lower().endswith(".xlsx") or req.file_path.lower().endswith(".xls"):
        df.to_excel(req.file_path, index=False)
    else:
        df.to_csv(req.file_path, index=False, encoding="utf-8")

    return {
        "success": True,
        "new_row_count": len(df),
        "new_column_count": len(df.columns),
        "updated_at": datetime.utcnow().isoformat() + "Z"
    }

@router.post("/inspect")
def inspect_file(payload: Dict[str, str]):
    file_path = payload.get("file_path")
    if not file_path:
        raise HTTPException(status_code=400, detail="file_path is required")
    df = load_dataframe(file_path)
    return {
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": [str(c) for c in df.columns]
    }

