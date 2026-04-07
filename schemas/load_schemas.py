import json
import os
from pathlib import Path
import requests

BASE_DIR = Path(__file__).parent          # schemas/
SCHEMAS_DIR = BASE_DIR / "avro-schemas"   # schemas/avro-schemas
SCHEMA_REGISTRY_URL = os.getenv("SCHEMA_REGISTRY_URL", "http://localhost:8081")


def register_schema(subject_name, schema_path):
	with open(schema_path, "r", encoding="utf-8") as f:
		schema_str = f.read()

	try:
		json.loads(schema_str)
	except json.JSONDecodeError as e:
		print(f"[ERROR] {schema_path} невалидный JSON: {e}")
		return

	url = f"{SCHEMA_REGISTRY_URL}/subjects/{subject_name}/versions"
	payload = {"schema": schema_str}

	resp = requests.post(url, json=payload)
	if resp.status_code == 200:
		print(f"[OK] {subject_name} загружена, id={resp.json()['id']}")
	else:
		print(f"[FAIL] {subject_name} → {resp.status_code}: {resp.text}")


def main():
	for root, _, files in os.walk(SCHEMAS_DIR):
		for filename in files:
			if filename.endswith(".avsc"):
				subject = filename.replace(".avsc", "") + "-value"
				path = os.path.join(root, filename)
				register_schema(subject, path)


if __name__ == "__main__":
	main()
