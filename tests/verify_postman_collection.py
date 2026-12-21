"""
Automated verifier for the Postman v2.1 collection and API-vs-CSV consistency.
Run: python tests/verify_postman_collection.py
"""
import csv
import json
import os
import re
import sys
import requests

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COLLECTION_PATH = os.path.join(
    REPO_ROOT, "postman", "polska-ict-przemysl-worldbank-api.postman_collection.json"
)
CSV_PATH = os.path.join(REPO_ROOT, "data", "polska_ict_przemysl_2015_2025.csv")


def resolve_vars(raw_url: str, variables: dict) -> str:
    result = raw_url
    for k, v in variables.items():
        result = result.replace("{{" + k + "}}", str(v))
    return result


def main():
    with open(COLLECTION_PATH, "r", encoding="utf-8") as f:
        col = json.load(f)

    assert col["info"]["schema"] == "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
    assert len(col["item"]) == 4, f"Expected 4 items, got {len(col['item'])}"

    variables = {v["key"]: v["value"] for v in col.get("variable", [])}
    api_values = {}

    for item in col["item"]:
        name = item["name"]
        raw_url = item["request"]["url"]["raw"]
        url = resolve_vars(raw_url, variables)

        assert item["request"].get("description"), f"Missing description on {name}"
        assert len(item.get("response", [])) >= 1, f"Missing saved example response on {name}"
        test_events = [e for e in item.get("event", []) if e.get("listen") == "test"]
        assert test_events and test_events[0]["script"]["exec"], f"Missing test script on {name}"

        r = requests.get(url, headers={"Origin": "https://budyni20.github.io"}, timeout=20)
        assert r.status_code == 200, f"{name}: HTTP {r.status_code}"
        assert "application/json" in r.headers.get("Content-Type", "").lower()
        assert r.headers.get("Access-Control-Allow-Origin") == "*", f"{name}: missing CORS *"

        payload = r.json()
        assert isinstance(payload, list) and len(payload) == 2, f"{name}: invalid root array"
        meta, rows = payload
        assert isinstance(meta, dict)

        if "BX.GSR.CCIS.ZS" in url and "/country/" in url:
            for k in ("page", "pages", "per_page", "total", "lastupdated"):
                assert k in meta
            assert meta["pages"] == 1
            assert len(rows) == 11
            for obs in rows:
                assert obs["indicator"]["id"] == "BX.GSR.CCIS.ZS"
                assert obs["countryiso3code"] == "POL"
                assert re.match(r"^\d{4}$", obs["date"])
                assert 2015 <= int(obs["date"]) <= 2025
                assert obs["value"] is None or isinstance(obs["value"], (int, float))
                if obs["value"] is not None:
                    assert 0 <= obs["value"] <= 60
                    api_values[("Eksport usług ICT", obs["date"])] = obs["value"]
            assert abs(api_values[("Eksport usług ICT", "2024")] - 16.72) < 0.05

        elif "NV.IND.MANF.ZS" in url and "/country/" in url:
            for k in ("page", "pages", "per_page", "total", "lastupdated"):
                assert k in meta
            assert meta["pages"] == 1
            assert len(rows) == 11
            for obs in rows:
                assert obs["indicator"]["id"] == "NV.IND.MANF.ZS"
                assert obs["countryiso3code"] == "POL"
                assert re.match(r"^\d{4}$", obs["date"])
                assert 2015 <= int(obs["date"]) <= 2025
                assert obs["value"] is None or isinstance(obs["value"], (int, float))
                if obs["value"] is not None:
                    assert 0 <= obs["value"] <= 50
                    api_values[("Przetwórstwo przemysłowe", obs["date"])] = obs["value"]
            assert abs(api_values[("Przetwórstwo przemysłowe", "2024")] - 15.40) < 0.05

        else:
            ind = rows[0]
            assert ind.get("name") and ind.get("sourceNote") and ind.get("sourceOrganization")

        print(f"[PASS] {name}")

    with open(CSV_PATH, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        compared = 0
        for row in reader:
            key = (row["wskaznik"], row["data"])
            assert key in api_values, f"Missing API observation for {key}"
            csv_val = float(row["wartosc"])
            diff = abs(csv_val - api_values[key])
            assert diff < 0.001, f"Mismatch for {key}: CSV={csv_val} vs API={api_values[key]}"
            compared += 1

    print(f"[PASS] Porównanie arkusza z API: {compared}/22 obserwacji zgodnych (tolerancja < 0.001 p.p.)")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        sys.exit(1)
