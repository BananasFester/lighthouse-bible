#!/usr/bin/env bash
# Download the public-domain Bible sources into data_raw/ (git-ignored, about 230 MB).
# Only needed to regenerate public/bible/ with scripts/build_bible.py; the generated
# JSON is already committed, so a normal build never needs this.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data_raw && cd data_raw

# World English Bible with paragraph and poetry layout (npm package world-english-bible 1.0.1)
if [ ! -d web/package/json ]; then
  npm pack world-english-bible@1.0.1 --silent
  mkdir -p web && tar -xzf world-english-bible-1.0.1.tgz -C web
fi

# Berean Standard Bible and King James Version CSVs (scrollmapper/bible_databases).
# Pinned to the commit the committed data was built from. Only the two CSVs are checked out.
SM_COMMIT=59b18c5af5845728c275d5b7178ad0d024172b1f
if [ ! -f sm/formats/csv/BSB.csv ]; then
  git clone --filter=blob:none --no-checkout https://github.com/scrollmapper/bible_databases sm
  git -C sm checkout "$SM_COMMIT" -- formats/csv/BSB.csv formats/csv/KJV.csv
fi

echo "Sources ready in data_raw/. Next: python3 scripts/build_bible.py"
