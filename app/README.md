# The course project app: a sports analytics platform

This is the app built for the course project in the Week 5 extra session on vibe coding.
An agent wrote it from the three documents in
[`lectures/week05/vibe-coding/`](../lectures/week05/vibe-coding): the
[PRD](../lectures/week05/vibe-coding/PRD.md), the
[DESIGN](../lectures/week05/vibe-coding/DESIGN.md) and the
[PLAN](../lectures/week05/vibe-coding/PLAN.md). Copies of the three are in [`docs/`](docs).
Read them side by side with the code to see how a written plan becomes a working tool.

## What it does

| Screen | What you can do |
|---|---|
| Files | Upload a CSV or Excel file (up to 50 MB and 50,000 rows), see its size, delete it |
| Spreadsheet | Open a file in the browser, sort it, edit cells, rename columns, drop rows, save |
| Know Your Data | Column types, missing values, summary statistics, outliers, histograms, a correlation heatmap |
| Predict a Risk | Choose an outcome column. The app trains a model and compares it with a baseline that always guesses the most common answer |
| Athlete Profiling | Group athletes with similar test results |
| History and exports | Past analyses, a one-page PDF summary, and the data with the predictions added as new columns |

**Predict a Risk** has the safeguards from Weeks 5 and 6 built in:

- Athletes are split by ID, so the same athlete never appears in both the training and the test data.
- The app warns you when a column looks like it already contains the answer (leakage).
- When the outcome is rare, it hides plain accuracy and shows PR-AUC and F1 instead.
- It warns you when the test data has too few positive cases to trust the result.

Two sample files to try it with sit in this folder: `athlete_battery_18tests.xlsx` (250 athletes,
18 tests) and `coach_training_load.xlsx` (weekly training load, 31 athletes). Both are synthetic.
No real athlete is in them.

## Running it on your own computer

The app has two parts: the screens (Next.js) and the analysis engine (Python). You need
[Node.js](https://nodejs.org) 20 or later and Python 3.11 or later. Open two terminal windows in this folder.

**Terminal 1: the analysis engine**

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --port 8000
```

**Terminal 2: the screens**

```bash
npm install
npm run dev
```

Then open <http://localhost:3000> and sign in with the demo account,
`coach@club.com` / `password123`, or click the one-click demo login.

Everything stays on your computer. Uploaded files and the database are written to a `data/`
folder that the app creates the first time it runs.

## If something goes wrong

| | |
|---|---|
| "Unable to connect to the FastAPI Python Analytics Engine" | Terminal 1 is not running. Start it and reload the page. |
| `npm install` fails on `better-sqlite3` | Your Node.js is too old. Install the current LTS version and try again. |
| Anything else | Paste the whole error message into your agent and ask it to explain and fix it. That is the vibe coding loop from Week 5. |
