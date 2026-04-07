#!/bin/sh

uvicorn serving.web_app:app --host 0.0.0.0 --port 8001 --loop uvloop
