from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.routers import health, files, analysis, exports

app = FastAPI(
    title="PES 3850 Sports Analytics Engine",
    description="Statistical & Machine Learning Engine for Sports Science & Injury Risk Prediction",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(files.router)
app.include_router(analysis.router)
app.include_router(exports.router)
