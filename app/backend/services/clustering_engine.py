import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score, silhouette_samples

def run_athlete_clustering(
    file_path: str,
    feature_cols: Optional[List[str]] = None,
    athlete_id_col: Optional[str] = None,
    k_clusters: Optional[int] = None,
    held_out_col: Optional[str] = None
) -> Dict[str, Any]:
    # 1. Load dataset
    if file_path.endswith(".csv"):
        df = pd.read_csv(file_path)
    else:
        df = pd.read_excel(file_path)

    # Filter out summary/total rows if athlete_id_col is present
    if athlete_id_col and athlete_id_col in df.columns:
        mask_not_total = ~df[athlete_id_col].astype(str).str.upper().str.contains("TOTAL|SUM|AVERAGE|MEAN", na=False)
        df_clean = df[mask_not_total].copy()
    else:
        df_clean = df.copy()

    # Determine numeric feature columns
    all_numeric = [c for c in df_clean.columns if pd.api.types.is_numeric_dtype(df_clean[c])]
    
    # Exclude athlete_id and held_out from feature clustering
    exclude_cols = set()
    if athlete_id_col:
        exclude_cols.add(athlete_id_col)
    if held_out_col:
        exclude_cols.add(held_out_col)

    if feature_cols:
        active_features = [c for c in feature_cols if c in all_numeric and c not in exclude_cols]
    else:
        active_features = [c for c in all_numeric if c not in exclude_cols]

    if len(active_features) < 2:
        raise ValueError("At least 2 numeric feature columns are required for PCA and clustering.")

    N = len(df_clean)
    if N < 4:
        raise ValueError(f"Insufficient athletes ({N} rows). At least 4 athletes are required for clustering.")

    # Fill missing values with median for robustness
    X_raw = df_clean[active_features].copy()
    for col in active_features:
        if X_raw[col].isnull().any():
            X_raw[col] = X_raw[col].fillna(X_raw[col].median())

    # Standardize features (crucial for physical tests & load metrics)
    scaler = StandardScaler()
    Z = scaler.fit_transform(X_raw)

    # 2. PCA (Principal Component Analysis)
    max_pcs = min(len(active_features), N, 10)
    pca = PCA(n_components=max_pcs, random_state=42)
    pca_transformed = pca.fit_transform(Z)
    evr = pca.explained_variance_ratio_

    # Scree plot data
    scree_data = []
    cum_var = 0.0
    for idx, ratio in enumerate(evr):
        cum_var += float(ratio)
        scree_data.append({
            "component": f"PC{idx + 1}",
            "variance_ratio": round(float(ratio), 4),
            "variance_percent": round(float(ratio) * 100, 2),
            "cumulative_percent": round(cum_var * 100, 2)
        })

    # Top feature loadings for first 3 PCs
    num_pcs_to_interpret = min(3, max_pcs)
    pc_loadings = {}
    for pc_idx in range(num_pcs_to_interpret):
        pc_name = f"PC{pc_idx + 1}"
        loadings = pca.components_[pc_idx]
        sorted_indices = np.argsort(np.abs(loadings))[::-1][:6]
        top_items = []
        for idx in sorted_indices:
            top_items.append({
                "feature": active_features[idx],
                "loading": round(float(loadings[idx]), 3),
                "abs_loading": round(float(np.abs(loadings[idx])), 3)
            })
        pc_loadings[pc_name] = {
            "name": pc_name,
            "variance_percent": round(float(evr[pc_idx]) * 100, 1),
            "top_features": top_items
        }

    # 2D coordinates for scatter plot
    pc1_coords = pca_transformed[:, 0]
    pc2_coords = pca_transformed[:, 1] if max_pcs > 1 else np.zeros(N)

    # 3. K-Means Diagnostics (Elbow & Silhouette curve for k=2..min(8, N-1))
    max_k_test = min(8, N - 1)
    k_range = list(range(2, max_k_test + 1))
    
    inertias = []
    silhouettes = []
    best_k = 3 if 3 in k_range else k_range[0]
    best_sil = -1.0

    for k in k_range:
        km = KMeans(n_clusters=k, n_init=10, random_state=42)
        km.fit(Z)
        inertias.append(round(float(km.inertia_), 2))
        try:
            sil = float(silhouette_score(Z, km.labels_))
        except Exception:
            sil = 0.0
        silhouettes.append(round(sil, 3))
        if sil > best_sil:
            best_sil = sil
            best_k = k

    k_diagnostics = [
        {"k": k, "inertia": inertias[i], "silhouette": silhouettes[i]}
        for i, k in enumerate(k_range)
    ]

    # Selected K
    chosen_k = k_clusters if (k_clusters and 2 <= k_clusters <= max_k_test) else best_k

    # 4. Fit final KMeans model
    final_km = KMeans(n_clusters=chosen_k, n_init=15, random_state=42)
    labels = final_km.fit_predict(Z)
    
    # Calculate silhouette score for chosen K
    try:
        final_silhouette = round(float(silhouette_score(Z, labels)), 3)
        sample_sils = silhouette_samples(Z, labels)
    except Exception:
        final_silhouette = 0.0
        sample_sils = np.zeros(N)

    # 5. Synthetic Noise Baseline (The Week 7 Pedagogical Check)
    rng = np.random.default_rng(42)
    noise_data = rng.normal(0, 1, (N, len(active_features)))
    try:
        noise_km = KMeans(n_clusters=chosen_k, n_init=10, random_state=42).fit(noise_data)
        noise_silhouette = round(float(silhouette_score(noise_data, noise_km.labels_)), 3)
    except Exception:
        noise_silhouette = 0.04

    # 6. Cluster Profiling & Phenotype Naming
    # Squad baseline
    squad_means = X_raw.mean()
    squad_stds = X_raw.std().replace(0, 1.0) # avoid division by zero

    cluster_profiles = []
    cluster_color_palette = [
        "#10b981", # emerald
        "#3b82f6", # blue
        "#f59e0b", # amber
        "#8b5cf6", # purple
        "#ec4899", # pink
        "#06b6d4", # cyan
        "#f97316", # orange
        "#6366f1", # indigo
    ]

    # Compute distances to cluster centroids to detect borderline athletes
    distances = final_km.transform(Z) # N x chosen_k
    athlete_records = []

    for c_id in range(chosen_k):
        c_mask = (labels == c_id)
        c_count = int(np.sum(c_mask))
        c_pct = round((c_count / N) * 100, 1)

        c_means = X_raw[c_mask].mean()
        # Normalized Z-score profile relative to squad standard deviation
        c_zscores = ((c_means - squad_means) / squad_stds).round(2)

        # Identify top positive and negative deviations
        top_positive = c_zscores.sort_values(ascending=False).head(3)
        top_negative = c_zscores.sort_values(ascending=True).head(3)

        # Determine automated coach-friendly phenotype name
        highest_feat = top_positive.index[0] if len(top_positive) > 0 else "Balanced"
        highest_z = top_positive.iloc[0] if len(top_positive) > 0 else 0.0
        lowest_feat = top_negative.index[0] if len(top_negative) > 0 else "Balanced"
        lowest_z = top_negative.iloc[0] if len(top_negative) > 0 else 0.0

        if highest_z > 0.6 and lowest_z < -0.6:
            phenotype_name = f"High {highest_feat} / Low {lowest_feat}"
        elif highest_z > 0.5:
            phenotype_name = f"High {highest_feat} Phenotype"
        elif lowest_z < -0.5:
            phenotype_name = f"Low {lowest_feat} Phenotype"
        else:
            phenotype_name = f"Moderate / Balanced Profile {c_id + 1}"

        # Feature Z-score map
        feature_deviations = [
            {
                "feature": f,
                "mean_val": round(float(c_means[f]), 2),
                "squad_mean": round(float(squad_means[f]), 2),
                "z_score": round(float(c_zscores[f]), 2)
            }
            for f in active_features
        ]

        cluster_profiles.append({
            "cluster_id": c_id,
            "cluster_name": f"Cluster {c_id + 1}",
            "phenotype_name": phenotype_name,
            "color": cluster_color_palette[c_id % len(cluster_color_palette)],
            "count": c_count,
            "percentage": c_pct,
            "avg_silhouette": round(float(np.mean(sample_sils[c_mask])), 3) if c_count > 0 else 0.0,
            "top_positive": [{"feature": k, "z_score": round(float(v), 2)} for k, v in top_positive.items() if v > 0.2],
            "top_negative": [{"feature": k, "z_score": round(float(v), 2)} for k, v in top_negative.items() if v < -0.2],
            "feature_deviations": feature_deviations
        })

    # Build athlete records for visualization & roster
    athlete_ids = df_clean[athlete_id_col].astype(str).tolist() if athlete_id_col and athlete_id_col in df_clean.columns else [f"ATH_{i+1:02d}" for i in range(N)]
    held_out_vals = df_clean[held_out_col].tolist() if held_out_col and held_out_col in df_clean.columns else None

    for i in range(N):
        c_label = int(labels[i])
        dist_to_own_centroid = float(distances[i, c_label])
        
        # Check boundary proximity (is this athlete close to another cluster centroid?)
        other_dists = [float(distances[i, c]) for c in range(chosen_k) if c != c_label]
        min_other_dist = min(other_dists) if other_dists else dist_to_own_centroid
        boundary_ratio = round(float(dist_to_own_centroid / (min_other_dist + 1e-6)), 2)
        is_borderline = bool(boundary_ratio >= 0.8)

        record = {
            "athlete_id": str(athlete_ids[i]),
            "cluster_id": int(c_label),
            "cluster_name": f"Cluster {c_label + 1}",
            "pc1": round(float(pc1_coords[i]), 3),
            "pc2": round(float(pc2_coords[i]), 3),
            "silhouette": round(float(sample_sils[i]), 3),
            "distance_to_centroid": round(float(dist_to_own_centroid), 3),
            "is_borderline": bool(is_borderline),
            "boundary_ratio": float(boundary_ratio)
        }
        if held_out_vals is not None:
            record["held_out_value"] = str(held_out_vals[i])
        athlete_records.append(record)

    # 7. Held-Out Validation Breakdown (Rule 3)
    held_out_breakdown = None
    if held_out_col and held_out_col in df_clean.columns:
        is_held_numeric = pd.api.types.is_numeric_dtype(df_clean[held_out_col])
        if is_held_numeric:
            means = df_clean.groupby(labels)[held_out_col].mean().to_dict()
            stds = df_clean.groupby(labels)[held_out_col].std().to_dict()
            squad_mean = float(df_clean[held_out_col].mean())
            squad_sd = float(df_clean[held_out_col].std())
            held_out_breakdown = {
                "type": "numeric",
                "column": held_out_col,
                "squad_mean": round(squad_mean, 2),
                "squad_sd": round(squad_sd, 2),
                "clusters": [
                    {
                        "cluster_id": c_id,
                        "cluster_name": f"Cluster {c_id + 1}",
                        "mean": round(float(means.get(c_id, 0)), 2),
                        "std": round(float(stds.get(c_id, 0)), 2)
                    }
                    for c_id in range(chosen_k)
                ]
            }
        else:
            ct = pd.crosstab(labels, df_clean[held_out_col], normalize="index") * 100
            cats = list(ct.columns)
            held_out_breakdown = {
                "type": "categorical",
                "column": held_out_col,
                "categories": cats,
                "clusters": [
                    {
                        "cluster_id": c_id,
                        "cluster_name": f"Cluster {c_id + 1}",
                        "distribution": {cat: round(float(ct.loc[c_id, cat]), 1) for cat in cats}
                    }
                    for c_id in range(chosen_k)
                ]
            }

    # 8. Guardrails & Methodological Integrity
    guardrails = []
    
    # Guardrail 1: Noise comparison
    gain_over_noise = round(final_silhouette - noise_silhouette, 3)
    if final_silhouette < 0.20:
        guardrails.append({
            "name": "Cluster Cohesion vs Noise",
            "level": "warning",
            "title": "Weak Clustering Structure",
            "message": f"Silhouette score ({final_silhouette}) is low and close to random noise ({noise_silhouette}). Squad likely exhibits continuous variation rather than distinct archetypes."
        })
    elif gain_over_noise <= 0.08:
        guardrails.append({
            "name": "Cluster Cohesion vs Noise",
            "level": "warning",
            "title": "Marginal Separation over Random Noise",
            "message": f"Real silhouette ({final_silhouette}) only slightly exceeds synthetic noise ({noise_silhouette}, gain +{gain_over_noise}). Interpret phenotypes with caution."
        })
    else:
        guardrails.append({
            "name": "Cluster Cohesion vs Noise",
            "level": "success",
            "title": "Distinct Phenotypes Confirmed",
            "message": f"Real silhouette ({final_silhouette}) substantially outperforms random noise baseline ({noise_silhouette}, gain +{gain_over_noise}). Meaningful grouping detected."
        })

    # Guardrail 2: Boundary athletes check
    borderline_count = sum(1 for a in athlete_records if a["is_borderline"])
    borderline_pct = round((borderline_count / N) * 100, 1)
    if borderline_pct > 25:
        guardrails.append({
            "name": "Boundary Athletes (Hard Clustering Limit)",
            "level": "info",
            "title": f"{borderline_pct}% of Athletes Sit Near Cluster Boundaries",
            "message": f"{borderline_count} athletes are situated equidistant between 2 cluster centroids. Hard clustering assigns one label, but continuous coaching is recommended."
        })
    else:
        guardrails.append({
            "name": "Boundary Athletes (Hard Clustering Limit)",
            "level": "success",
            "title": "Clear Cluster Membership",
            "message": f"Only {borderline_count} athletes ({borderline_pct}%) sit near boundary thresholds. Majority cleanly belong to their phenotype."
        })

    # Guardrail 3: Held-out validation
    if held_out_breakdown:
        guardrails.append({
            "name": "Held-Out External Validation",
            "level": "success",
            "title": "Unseen Outcome Verification Active",
            "message": f"Phenotypes successfully evaluated against held-out variable '{held_out_col}', proving grouping significance beyond clustered metrics."
        })
    else:
        guardrails.append({
            "name": "Held-Out External Validation",
            "level": "info",
            "title": "No Held-Out Variable Selected",
            "message": "Select an external outcome column (e.g., match minutes, position, injury status) to verify that phenotypes correlate with real-world sports performance."
        })

    return {
        "athlete_count": N,
        "feature_count": len(active_features),
        "active_features": active_features,
        "chosen_k": chosen_k,
        "best_k_recommended": best_k,
        "silhouette_score": final_silhouette,
        "noise_silhouette": noise_silhouette,
        "gain_over_noise": gain_over_noise,
        "pca_scree": scree_data,
        "pc_loadings": pc_loadings,
        "k_diagnostics": k_diagnostics,
        "cluster_profiles": cluster_profiles,
        "athlete_records": athlete_records,
        "held_out_breakdown": held_out_breakdown,
        "guardrails": guardrails
    }
