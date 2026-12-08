import pandas as pd
import numpy as np
import os
from typing import Dict, Any, List

def infer_column_type(series: pd.Series) -> str:
    # Drop NAs
    clean = series.dropna()
    if clean.empty:
        return "categorical"
    
    if pd.api.types.is_numeric_dtype(clean):
        # If boolean or binary 0/1 with low unique count
        if set(clean.unique()).issubset({0, 1}) and len(clean.unique()) <= 2:
            return "categorical"
        return "numerical"
    
    if pd.api.types.is_datetime64_any_dtype(clean):
        return "datetime"
    
    # Try parsing sample as datetime if string
    sample = clean.astype(str).head(20)
    try:
        parsed = pd.to_datetime(sample, errors="coerce")
        if parsed.notna().sum() > len(sample) * 0.8:
            return "datetime"
    except Exception:
        pass

    return "categorical"

def run_eda(file_path: str) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    if file_path.lower().endswith(".xlsx") or file_path.lower().endswith(".xls"):
        df = pd.read_excel(file_path)
    else:
        try:
            df = pd.read_csv(file_path, encoding="utf-8")
        except UnicodeDecodeError:
            df = pd.read_csv(file_path, encoding="windows-1254")

    total_rows = len(df)
    total_cols = len(df.columns)
    total_cells = total_rows * total_cols if total_cols > 0 else 1
    total_missing_cells = int(df.isna().sum().sum())
    missing_percentage = round((total_missing_cells / total_cells) * 100, 2)

    column_results = []
    numerical_cols = []

    for col in df.columns:
        series = df[col]
        col_type = infer_column_type(series)
        missing_count = int(series.isna().sum())
        missing_pct = round((missing_count / total_rows) * 100, 2) if total_rows > 0 else 0.0
        unique_count = int(series.nunique(dropna=True))

        col_data: Dict[str, Any] = {
            "name": str(col),
            "inferred_type": col_type,
            "unique_count": unique_count,
            "missing_count": missing_count,
            "missing_percentage": missing_pct,
        }

        if col_type == "numerical":
            clean_num = pd.to_numeric(series, errors="coerce").dropna()
            if not clean_num.empty:
                numerical_cols.append(str(col))
                q25 = float(np.percentile(clean_num, 25))
                median = float(np.percentile(clean_num, 50))
                q75 = float(np.percentile(clean_num, 75))
                iqr = q75 - q25
                lower_bound = q25 - 1.5 * iqr
                upper_bound = q75 + 1.5 * iqr
                outliers = clean_num[(clean_num < lower_bound) | (clean_num > upper_bound)]

                # Generate 10-bin histogram data
                counts, bin_edges = np.histogram(clean_num, bins=10)
                bins_data = [
                    {
                        "bin_start": round(float(bin_edges[i]), 2),
                        "bin_end": round(float(bin_edges[i + 1]), 2),
                        "count": int(counts[i])
                    }
                    for i in range(len(counts))
                ]

                col_data["stats"] = {
                    "mean": round(float(clean_num.mean()), 2),
                    "std": round(float(clean_num.std()), 2) if len(clean_num) > 1 else 0.0,
                    "min": round(float(clean_num.min()), 2),
                    "p25": round(q25, 2),
                    "median": round(median, 2),
                    "p75": round(q75, 2),
                    "max": round(float(clean_num.max()), 2),
                    "outlier_count_iqr": int(len(outliers)),
                    "histogram": bins_data,
                }

        column_results.append(col_data)

    # Correlation Matrix for numerical columns
    correlations: Dict[str, Any] = {
        "columns": [],
        "matrix": [],
        "high_correlations": []
    }

    if len(numerical_cols) >= 2:
        num_df = df[numerical_cols].apply(pd.to_numeric, errors="coerce")
        corr_matrix = num_df.corr().fillna(0)
        correlations["columns"] = numerical_cols
        correlations["matrix"] = [
            [round(float(corr_matrix.iloc[i, j]), 2) for j in range(len(numerical_cols))]
            for i in range(len(numerical_cols))
        ]

        # Find high correlations (|r| > 0.70 and i < j)
        for i in range(len(numerical_cols)):
            for j in range(i + 1, len(numerical_cols)):
                r_val = float(corr_matrix.iloc[i, j])
                if abs(r_val) >= 0.70:
                    correlations["high_correlations"].append({
                        "col1": numerical_cols[i],
                        "col2": numerical_cols[j],
                        "r": round(r_val, 2)
                    })

    return {
        "dataset_summary": {
            "total_rows": total_rows,
            "total_columns": total_cols,
            "missing_cells_percentage": missing_percentage,
        },
        "columns": column_results,
        "correlations": correlations
    }

