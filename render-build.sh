#!/usr/bin/env bash
set -e

echo "Installing yt-dlp via pip..."
pip install -U yt-dlp

echo "yt-dlp version:"
yt-dlp --version

echo "Installing node deps..."
npm install
