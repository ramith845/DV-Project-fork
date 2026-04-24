"""
EIA Capacity Factor Data Cleaner
---------------------------------
Extracts only the relevant annual capacity factor series for the
nuclear vs. renewables scrollytelling argument (Argument 1: Grid Reliability).

Relevant series kept:
  - TOTAL.NUCASUS.A  → Nuclear (all units), Annual
  - TOTAL.WYCASUS.A  → Wind (all units), Annual
  - TOTAL.SPCASUS.A  → Solar PV (all units), Annual
  - TOTAL.CLCASUS.A  → Coal (all units), Annual
  - TOTAL.CYL9SUS.M  → Natural Gas Combined Cycle, Monthly
                        (averaged to annual for consistency)

Output: clean_capacity_factors.json  — structured, ready for D3/JS use
        clean_capacity_factors.csv   — flat table, easy to inspect
"""

import json
import csv
from collections import defaultdict

# ── Config ──────────────────────────────────────────────────────────────────

INPUT_FILE = "TOTAL.txt"   # path to your uploaded file

# Series to keep — maps series_id → friendly label
TARGET_SERIES = {
    "TOTAL.NUCASUS.A": "Nuclear",
    "TOTAL.WYCASUS.A": "Wind",
    "TOTAL.SPCASUS.A": "Solar PV",
    "TOTAL.CLCASUS.A": "Coal",
    "TOTAL.CYL9SUS.M": "Natural Gas CC (monthly→annual)",  # will be averaged
}

# Only keep data from this year onward (annual series start from 2008)
START_YEAR = 2008

# ── Helpers ─────────────────────────────────────────────────────────────────

def parse_value(v):
    """Convert data value to float, return None if missing/invalid."""
    if v in ("-", "NA", None, ""):
        return None
    try:
        return float(v)
    except (ValueError, TypeError):
        return None


def monthly_to_annual(data):
    """
    Average monthly values (format YYYYMM) into annual values (YYYY).
    Only includes years where all 12 months have valid data.
    """
    yearly = defaultdict(list)
    for period, value in data:
        v = parse_value(value)
        if v is not None and len(period) == 6:
            year = int(period[:4])
            if year >= START_YEAR:
                yearly[year].append(v)

    annual = {}
    for year, values in yearly.items():
        if len(values) == 12:          # full year only
            annual[year] = round(sum(values) / len(values), 1)
    return annual


def parse_annual(data):
    """Parse annual series (format YYYY) into {year: value} dict."""
    annual = {}
    for period, value in data:
        v = parse_value(value)
        if v is not None:
            try:
                year = int(period)
                if year >= START_YEAR:
                    annual[year] = v
            except ValueError:
                continue
    return annual


# ── Main ─────────────────────────────────────────────────────────────────────

def main():
    found = {}

    print(f"Reading {INPUT_FILE} ...")
    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue

            series_id = obj.get("series_id", "")
            if series_id not in TARGET_SERIES:
                continue

            label   = TARGET_SERIES[series_id]
            freq    = obj.get("f", "")
            rawdata = obj.get("data", [])

            if freq == "A":
                annual = parse_annual(rawdata)
            elif freq == "M":
                annual = monthly_to_annual(rawdata)
            else:
                print(f"  Skipping unknown frequency '{freq}' for {series_id}")
                continue

            # Strip the "(monthly→annual)" note from the label for clean output
            clean_label = label.replace(" (monthly→annual)", "")
            found[clean_label] = {
                "series_id": series_id,
                "source_frequency": freq,
                "unit": "Percent (annual average capacity factor)",
                "data": annual,
            }
            print(f"  ✓ {series_id} — {clean_label} ({len(annual)} years)")

    if not found:
        print("\n⚠️  No matching series found. Check that INPUT_FILE path is correct.")
        return

    # ── Collect all years present across all series ──────────────────────────
    all_years = sorted(
        set(yr for s in found.values() for yr in s["data"].keys())
    )

    # ── Write JSON ────────────────────────────────────────────────────────────
    out_json = {
        "description": (
            "Annual average capacity factors (%) by energy source. "
            "Source: U.S. Energy Information Administration (EIA) bulk data export."
        ),
        "unit": "Percent",
        "years": all_years,
        "series": found,
    }

    json_path = "clean_capacity_factors.json"
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(out_json, f, indent=2)
    print(f"\n✅ JSON written → {json_path}")

    # ── Write CSV ─────────────────────────────────────────────────────────────
    sources = list(found.keys())
    csv_path = "clean_capacity_factors.csv"
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["Year"] + sources)
        for yr in all_years:
            row = [yr] + [found[s]["data"].get(yr, "") for s in sources]
            writer.writerow(row)
    print(f"✅ CSV  written → {csv_path}")

    # ── Quick summary table ───────────────────────────────────────────────────
    print("\n── 2024 Capacity Factors ──────────────────────────────────────")
    for label, info in found.items():
        val = info["data"].get(2024, "N/A")
        print(f"  {label:<25} {val}%")
    print("───────────────────────────────────────────────────────────────")
    print(f"\nYears covered: {all_years[0]} – {all_years[-1]}")


if __name__ == "__main__":
    main()