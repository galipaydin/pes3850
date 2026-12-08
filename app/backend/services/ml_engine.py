import pandas as pd
import numpy as np
import os
from typing import Dict, Any, List, Optional
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.linear_model import LogisticRegression, RidgeClassifier
from sklearn.tree import DecisionTreeClassifier, export_text
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.dummy import DummyClassifier
from sklearn.metrics import (
    precision_score, recall_score, f1_score, accuracy_score,
    average_precision_score, confusion_matrix
)
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from backend.services.guardrails import check_guardrails

MODEL_DESCRIPTIONS = {
    "random_forest": "Ensemble of 100 decorrelated decision trees voting together. Robust against non-linear interactions.",
    "gradient_boosting": "Trees built sequentially, each minimizing residuals of prior trees. High tabular performance.",
    "decision_tree": "Single transparent flowchart of yes/no threshold questions learned directly from data.",
    "logistic_regression": "Linear decision boundary with log-odds probabilities. Transparent benchmark model.",
    "ridge": "L2-regularized linear model preventing individual correlated features from dominating.",
}

def suggest_algorithm(df: pd.DataFrame, target_col: str, feature_cols: List[str]) -> Dict[str, str]:
    num_features = len(feature_cols)
    num_rows = len(df)
    
    cat_count = sum(1 for c in feature_cols if c in df.columns and (df[c].dtype == "object" or df[c].nunique() < 5))
    
    if num_features > 5 or cat_count > 1 or num_rows > 300:
        return {
            "algorithm": "leaderboard",
            "reason": "Tabular athlete dataset with multiple predictors. Running the 5-Model Leaderboard is recommended to honestly compare linear vs non-linear algorithms."
        }
    else:
        return {
            "algorithm": "leaderboard",
            "reason": "Compact dataset. Running the Leaderboard will test whether a simple Linear or Decision Tree outperforms complex ensembles."
        }

def train_risk_model(
    file_path: str,
    target_col: str,
    athlete_id_col: Optional[str],
    algorithm: str = "leaderboard",
    feature_cols: Optional[List[str]] = None,
    test_split_ratio: float = 0.20,
    balance_classes: bool = True,
    target_threshold: Optional[float] = None,
    target_threshold_type: Optional[str] = None
) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"File not found: {file_path}")

    if file_path.lower().endswith(".xlsx") or file_path.lower().endswith(".xls"):
        df = pd.read_excel(file_path)
    else:
        try:
            df = pd.read_csv(file_path, encoding="utf-8")
        except UnicodeDecodeError:
            df = pd.read_csv(file_path, encoding="windows-1254")

    if target_col not in df.columns:
        raise ValueError(f"Target column '{target_col}' not found in dataset.")

    # Drop summary rows if present (e.g. 'TOTAL (first 15)' in athlete column)
    if athlete_id_col and athlete_id_col in df.columns:
        is_summary = df[athlete_id_col].astype(str).str.contains(r"TOTAL|SUM|AVERAGE|MEAN", case=False, na=False)
        if is_summary.any():
            df = df[~is_summary].copy()

    # Drop rows where target is missing
    df_clean = df.dropna(subset=[target_col]).copy()

    # Automatically identify feature columns if not provided
    if not feature_cols:
        exclude = {target_col}
        if athlete_id_col:
            exclude.add(athlete_id_col)
        feature_cols = [c for c in df_clean.columns if c not in exclude]

    if not feature_cols:
        raise ValueError("No feature columns available for modeling.")

    # Encode target to binary (0 and 1)
    y_raw = df_clean[target_col]
    unique_vals = y_raw.unique()
    
    threshold_applied_note = None

    # 1. User provided explicit cutoff threshold
    if target_threshold is not None:
        numeric_target = pd.to_numeric(y_raw, errors="coerce").fillna(0)
        y = (numeric_target >= target_threshold).astype(int).to_numpy()
        pos_cnt = int(np.sum(y == 1))
        neg_cnt = len(y) - pos_cnt
        threshold_applied_note = f"Target '{target_col}' binarized into High Risk (1) for values ≥ {target_threshold} (Positive: {pos_cnt}, Baseline: {neg_cnt})."
    # 2. Target is already binary (e.g. 0/1 or Yes/No)
    elif len(unique_vals) == 2:
        val_map = {unique_vals[0]: 0, unique_vals[1]: 1}
        for v in unique_vals:
            if str(v).lower() in ["0", "no", "false", "uninjured", "none", "healthy"]:
                val_map = {v: 0, [x for x in unique_vals if x != v][0]: 1}
                break
        y = y_raw.map(val_map).to_numpy()
    # 3. Continuous numeric target without threshold: auto-binarize at 75th percentile (Top 25% spike)
    elif pd.api.types.is_numeric_dtype(y_raw):
        numeric_target = pd.to_numeric(y_raw, errors="coerce").dropna()
        cutoff = float(np.percentile(numeric_target, 75)) if len(numeric_target) > 0 else 0.0
        y = (pd.to_numeric(y_raw, errors="coerce").fillna(0) >= cutoff).astype(int).to_numpy()
        pos_cnt = int(np.sum(y == 1))
        neg_cnt = len(y) - pos_cnt
        threshold_applied_note = f"Continuous target '{target_col}' was automatically binarized at the 75th percentile cutoff ≥ {round(cutoff, 2)} (Top 25% High Risk: {pos_cnt}, Baseline: {neg_cnt})."
    else:
        y = pd.factorize(y_raw)[0]

    X = df_clean[feature_cols]

    # Preprocessing Pipeline
    num_cols = [c for c in feature_cols if pd.api.types.is_numeric_dtype(X[c])]
    cat_cols = [c for c in feature_cols if c not in num_cols]

    transformers = []
    if num_cols:
        transformers.append((
            "num",
            Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler())
            ]),
            num_cols
        ))
    if cat_cols:
        transformers.append((
            "cat",
            Pipeline([
                ("imputer", SimpleImputer(strategy="most_frequent")),
                ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False))
            ]),
            cat_cols
        ))

    preprocessor = ColumnTransformer(transformers=transformers)

    # Train / Test Splitting
    test_size = max(0.10, min(0.40, test_split_ratio))
    train_athletes: List[Any] = []
    test_athletes: List[Any] = []

    if athlete_id_col and athlete_id_col in df_clean.columns:
        groups = df_clean[athlete_id_col].astype(str).values
        unique_groups = np.unique(groups)

        if len(unique_groups) > 2:
            gss = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=42)
            train_idx, test_idx = next(gss.split(X, y, groups=groups))
            X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
            y_train, y_test = y[train_idx], y[test_idx]
            train_athletes = list(set(groups[train_idx]))
            test_athletes = list(set(groups[test_idx]))
        else:
            X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_size, random_state=42)
    else:
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_size, random_state=42)

    # Transform features
    X_train_proc = preprocessor.fit_transform(X_train)
    X_test_proc = preprocessor.transform(X_test)
    X_all_proc = preprocessor.transform(X)

    # Feature names
    feat_names = []
    if hasattr(preprocessor, "get_feature_names_out"):
        try:
            feat_names = [name.split("__")[-1] for name in preprocessor.get_feature_names_out()]
        except Exception:
            feat_names = feature_cols
    else:
        feat_names = feature_cols

    # Helper function for metrics
    def compute_metrics(y_true, y_pred, y_prob):
        pos_rate = float(np.mean(y_true == 1)) if len(y_true) > 0 else 0.0
        unique_classes = np.unique(y_true)
        is_binary = len(unique_classes) <= 2
        avg_mode = "binary" if is_binary else "macro"

        try:
            if is_binary and len(y_prob.shape) == 1:
                pr_auc = float(average_precision_score(y_true, y_prob))
            else:
                pr_auc = pos_rate
        except Exception:
            pr_auc = pos_rate

        try:
            cm = confusion_matrix(y_true, y_pred).tolist()
        except Exception:
            cm = [[len(y_true), 0], [0, 0]]

        return {
            "pr_auc": round(pr_auc, 3),
            "f1_score": round(float(f1_score(y_true, y_pred, average=avg_mode, zero_division=0)), 3),
            "precision": round(float(precision_score(y_true, y_pred, average=avg_mode, zero_division=0)), 3),
            "recall": round(float(recall_score(y_true, y_pred, average=avg_mode, zero_division=0)), 3),
            "raw_accuracy": round(float(accuracy_score(y_true, y_pred)), 3),
            "confusion_matrix": cm
        }

    # Dummy baseline
    dummy = DummyClassifier(strategy="most_frequent")
    dummy.fit(X_train_proc, y_train)
    y_dummy_pred = dummy.predict(X_test_proc)
    dummy_prob = np.full(len(y_test), fill_value=float(np.mean(y_train == 1))) if len(y_train) > 0 else np.zeros(len(y_test))
    baseline_metrics = compute_metrics(y_test, y_dummy_pred, dummy_prob)

    class_weight = "balanced" if balance_classes else None

    # Model definitions for the 5 Week-4 families
    def build_model(m_id: str):
        if m_id == "decision_tree":
            return DecisionTreeClassifier(max_depth=4, class_weight=class_weight, random_state=42)
        elif m_id == "gradient_boosting":
            return HistGradientBoostingClassifier(max_iter=80, class_weight=class_weight, random_state=42)
        elif m_id == "logistic_regression":
            return LogisticRegression(max_iter=1000, class_weight=class_weight, random_state=42)
        elif m_id == "ridge":
            return RidgeClassifier(class_weight=class_weight, random_state=42)
        else: # random_forest
            return RandomForestClassifier(n_estimators=100, max_depth=8, class_weight=class_weight, random_state=42)

    # Determine which models to evaluate
    is_leaderboard = (algorithm == "leaderboard" or algorithm == "all")
    model_ids = ["decision_tree", "random_forest", "gradient_boosting", "logistic_regression", "ridge"] if is_leaderboard else [algorithm]

    models_detail = {}
    leaderboard_rows = []
    tree_rules_text = None

    for m_id in model_ids:
        m = build_model(m_id)
        m.fit(X_train_proc, y_train)

        pred_test = m.predict(X_test_proc)
        pred_all = m.predict(X_all_proc)

        if hasattr(m, "predict_proba"):
            prob_test = m.predict_proba(X_test_proc)[:, 1] if m.classes_.shape[0] == 2 else np.max(m.predict_proba(X_test_proc), axis=1)
            prob_all = m.predict_proba(X_all_proc)[:, 1] if m.classes_.shape[0] == 2 else np.max(m.predict_proba(X_all_proc), axis=1)
        elif hasattr(m, "decision_function"):
            dfn_test = m.decision_function(X_test_proc)
            dfn_all = m.decision_function(X_all_proc)
            prob_test = 1.0 / (1.0 + np.exp(-dfn_test))
            prob_all = 1.0 / (1.0 + np.exp(-dfn_all))
        else:
            prob_test = pred_test.astype(float)
            prob_all = pred_all.astype(float)

        metrics = compute_metrics(y_test, pred_test, prob_test)

        # Feature importances
        f_imps = []
        if hasattr(m, "feature_importances_"):
            importances = m.feature_importances_
            if len(feat_names) == len(importances):
                s_idx = np.argsort(importances)[::-1][:10]
                f_imps = [{"feature": feat_names[i], "importance": round(float(importances[i]), 3)} for i in s_idx]
        elif hasattr(m, "coef_"):
            coef = np.abs(m.coef_[0] if m.coef_.ndim > 1 else m.coef_)
            if len(feat_names) == len(coef):
                denom = np.sum(coef) if np.sum(coef) > 0 else 1.0
                norm_coef = coef / denom
                s_idx = np.argsort(norm_coef)[::-1][:10]
                f_imps = [{"feature": feat_names[i], "importance": round(float(norm_coef[i]), 3)} for i in s_idx]

        # Decision tree text rules
        if m_id == "decision_tree":
            try:
                tree_rules_text = export_text(m, feature_names=list(feat_names), max_depth=3)
            except Exception:
                pass

        model_name = {
            "decision_tree": "Decision Tree",
            "random_forest": "Random Forest",
            "gradient_boosting": "Gradient Boosting (HGB)",
            "logistic_regression": "Logistic Regression",
            "ridge": "Ridge Classifier"
        }.get(m_id, m_id.replace("_", " ").title())

        models_detail[m_id] = {
            "model_id": m_id,
            "model_name": model_name,
            "description": MODEL_DESCRIPTIONS.get(m_id, ""),
            "model_metrics": metrics,
            "feature_importances": f_imps,
            "predictions": [
                {
                    "predicted_class": int(pred_all[i]),
                    "predicted_risk_probability": round(float(prob_all[i]), 3)
                }
                for i in range(len(df_clean))
            ]
        }

        leaderboard_rows.append({
            "model_id": m_id,
            "model_name": model_name,
            "description": MODEL_DESCRIPTIONS.get(m_id, ""),
            "pr_auc": metrics["pr_auc"],
            "f1_score": metrics["f1_score"],
            "recall": metrics["recall"],
            "precision": metrics["precision"],
            "raw_accuracy": metrics["raw_accuracy"],
            "confusion_matrix": metrics["confusion_matrix"]
        })

    # Sort leaderboard by PR-AUC descending, then F1-score
    leaderboard_rows.sort(key=lambda x: (x["pr_auc"], x["f1_score"]), reverse=True)
    for rank, item in enumerate(leaderboard_rows, 1):
        item["rank"] = rank

    # Winner model
    winner_id = leaderboard_rows[0]["model_id"]
    winner_detail = models_detail[winner_id]

    # Evaluate 5 Guardrails against the winning model
    guardrails = check_guardrails(
        df=df_clean,
        target_col=target_col,
        athlete_id_col=athlete_id_col,
        feature_cols=feature_cols,
        y_train=y_train,
        y_test=y_test,
        train_athletes=train_athletes,
        test_athletes=test_athletes,
        model_pr_auc=winner_detail["model_metrics"]["pr_auc"],
        baseline_pr_auc=baseline_metrics["pr_auc"]
    )

    if threshold_applied_note:
        guardrails.insert(0, {
            "id": 99,
            "name": "Target Binarization",
            "level": "info",
            "title": "Continuous Target Binarized for Risk Classification",
            "message": threshold_applied_note
        })

    # Guardrail 4: Hide raw accuracy if rare outcome
    pos_rate = float(np.mean(y_test == 1)) if len(y_test) > 0 else 0.0
    hide_raw_accuracy = pos_rate < 0.15

    return {
        "algorithm_used": "leaderboard" if is_leaderboard else algorithm,
        "is_leaderboard": is_leaderboard,
        "winner_model_id": winner_id,
        "winner_model_name": winner_detail["model_name"],
        "target_column": target_col,
        "athlete_id_column": athlete_id_col,
        "feature_columns": feature_cols,
        "train_rows": len(X_train),
        "test_rows": len(X_test),
        "leaderboard": leaderboard_rows,
        "models_detail": models_detail,
        "decision_tree_rules": tree_rules_text,
        "evaluation": {
            "model_metrics": winner_detail["model_metrics"],
            "baseline_metrics": baseline_metrics,
            "hide_raw_accuracy": hide_raw_accuracy,
            "feature_importances": winner_detail["feature_importances"],
        },
        "guardrails": guardrails,
        "predictions": winner_detail["predictions"]
    }
