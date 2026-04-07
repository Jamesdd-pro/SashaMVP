import requests
import json
from typing import Dict, Any

class GeminiClient:
	def __init__(self, api_key: str, model: str = "gemini-2.0-flash"):
		self.api_key = api_key
		self.model = model
		self.url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"

	def generate(self, text: str) -> str:
		payload = {
			"contents": [
				{
					"parts": [
						{"text": text}
					]
				}
			]
		}

		headers = {
			"Content-Type": "application/json",
			"X-goog-api-key": self.api_key
		}

		r = requests.post(self.url, headers=headers, json=payload, timeout=180)
		r.raise_for_status()
		data = r.json()

		# Gemini always returns text chunks
		return data["candidates"][0]["content"]["parts"][0]["text"]
