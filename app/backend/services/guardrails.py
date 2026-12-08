from typing import Dict, Any, List, Optional
import numpy as np
import pandas as pd

def check_guardrails(
    df: pd.DataFrame,
    target_col: str,
    athlete_id_col: Optional[str],
    feature_cols: List[str],
    y_train: np.ndarray,
    y_test: np.ndarray,
    train_athletes: Optional[set],
    test_athletes: Optional[set],
    model_pr_auc: float,
    baseline_pr_auc: float
) -> List[Dict[str, Any]]:
    guardrails = []

    # Guardrail 1: Baseline Comparison
    gain = model_pr_auc - baseline_pr_auc
    if gain <= 0.02:
        guardrails.append({
            "id": 1,
            "name": "Baseline Comparison",
            "level": "warning",
            "title": "Low Predictive Utility over Baseline",
            "message": f"Model PR-AUC ({model_pr_auc:.3f}) shows minimal improvement over trivial majority-class baseline ({baseline_pr_auc:.3f}). The model has not learned reliable risk signals."
        })
    else:
        guardrails.append({
            "id": 1,
            "name": "Baseline Comparison",
            "level": "info",
            "title": "Predictive Utility Confirmed",
            "message": f"Model outperforms majority baseline by +{gain:.3f} PR-AUC ({model_pr_auc:.3f} vs {baseline_pr_auc:.3f})."
        })

    # Guardrail 2: Athlete Group Splitting
    if athlete_id_col and train_athletes is not None and test_athletes is not None and len(train_athletes) > 0:
        overlap = set(train_athletes).intersection(set(test_athletes))
        if len(overlap) == 0:
            guardrails.append({
                "id": 2,
                "name": "Athlete Group Splitting",
                "level": "success",
                "title": "Honest Athlete Split Enforced",
                "message": f"Data partitioned strictly by '{athlete_id_col}'. Exactly 0 athletes share records across training ({len(train_athletes)}) and testing ({len(test_athletes)}) sets."
            })
        else:
            guardrails.append({
                "id": 2,
                "name": "Athlete Group Splitting",
                "level": "danger",
                "title": "Athlete Contamination Detected",
                "message": f"{len(overlap)} athletes appear in both train and test splits! Memorization leakage is present."
            })
    else:
        guardrails.append({
            "id": 2,
            "name": "Athlete Group Splitting",
            "level": "warning",
            "title": "No Athlete ID Designated",
            "message": "Random train/test splitting was used. If athletes have multiple records, the model may memorize athlete identities rather than learning risk patterns."
        })

    # Guardrail 3: Target Leakage Warning
    y_numeric = pd.to_numeric(df[target_col], errors="coerce")
    if y_numeric.notna().sum() > 5:
        leaky_features = []
        for f in feature_cols:
            x_num = pd.to_numeric(df[f], errors="coerce")
            if x_num.notna().sum() > 5:
                corr = x_num.corr(y_numeric)
                if abs(corr) >= 0.90:
                    leaky_features.append((f, round(corr, 3)))
        
        if leaky_features:
            leak_details = ", ".join([f"'{name}' (r = {r})" for name, r in leaky_features])
            guardrails.append({
                "id": 3,
                "name": "Target Leakage Warning",
                "level": "danger",
                "title": "Severe Target Leakage Detected",
                "message": f"Features {leak_details} show near-perfect association with the outcome and likely encode post-event information. Exclude these features to prevent false accuracy."
            })

    # Guardrail 4: Rare Outcome Evaluation
    pos_rate = float(np.mean(y_test == 1)) if len(y_test) > 0 else 0.0
    if pos_rate < 0.15:
        guardrails.append({
            "id": 4,
            "name": "Rare Outcome Evaluation",
            "level": "warning",
            "title": f"Rare Outcome Detected ({pos_rate * 100:.1f}% positive rate)",
            "message": "Raw accuracy is deceptive on heavily imbalanced outcomes. Primary evaluation has automatically shifted to Precision-Recall AUC and F1-score."
        })

    # Guardrail 5: Underpowered Test Set
    test_pos_count = int(np.sum(y_test == 1))
    if test_pos_count < 10:
        guardrails.append({
            "id": 5,
            "name": "Underpowered Test Set Warning",
            "level": "warning",
            "title": f"Small Positive Test Sample ({test_pos_count} positive cases)",
            "message": f"The test split contains only {test_pos_count} positive events (< 10). Metric estimates have high statistical variance; interpret results with caution."
        })

    return guardrails

