# Ontario Forest Monitoring Dashboard (OPS‑Ready Student Portfolio)

A lightweight **GIS-style dashboard** built to demonstrate:
- **structured data** handling
- basic **spatial thinking** (map layers + regions)
- **data validation** before analysis
- simple **trend summaries** and **report exports**

> Boundaries and indicator values are **illustrative mock data** for learning/portfolio use.

---

## What it shows (why this fits OPS roles)
- **Data quality first:** detects missing/invalid fields and flags them clearly
- **Analysis:** calculates average risk and a simple “review needed” flag
- **Communication:** clean UI + readable outputs
- **Reporting:** exports a summary CSV (region-level) for the selected year

---

## Features
- 🗺️ Leaflet map with clickable regions (filters the dashboard)
- 📈 Chart.js trend line (average risk over time)
- 🔎 Filters: Region / Year / Risk
- ✅ Data validation + highlighted rows
- 📤 Export summary CSV

---

## Run locally

### Recommended (avoids browser file restrictions)
**Windows PowerShell**
```powershell
cd "path\to\ontario-forest-monitoring-dashboard"
python -m http.server 5500
```

Open:
- http://localhost:5500

---

## Project structure
```
ontario-forest-monitoring-dashboard/
  index.html
  assets/
    styles.css
    favicon.svg
  scripts/
    app.js
  data/
    forest-monitoring.json
    regions.geojson
```

---

## 2-minute interview walkthrough (script)
1. “I load a structured dataset (region/year indicators) and a GeoJSON region layer.”
2. “I validate data first and highlight anything missing or typed incorrectly.”
3. “I summarize risk + show a trend line over time.”
4. “I export a CSV summary so the work can be attached to reports or shared.”

---

## License
MIT
