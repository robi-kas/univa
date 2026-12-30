#!/bin/sh
# Refreshes public/map/hawassa.pmtiles: OpenStreetMap data (ODbL, credited on every map) for the delivery area,
# cut from Protomaps' free daily build. Needs the pmtiles tool (https://github.com/protomaps/go-pmtiles, BSD) on PATH.
# Only the area's tiles are downloaded (about 9 MB), never the whole world file. Area must match src/geo.ts AREA.
set -eu
latest=$(curl -fsS https://build-metadata.protomaps.dev/builds.json | grep -o '"key":"[0-9]*\.pmtiles"' | tail -1 | cut -d'"' -f4)
pmtiles extract "https://build.protomaps.com/$latest" public/map/hawassa.pmtiles --bbox=38.2,6.6,38.8,7.35 --maxzoom=15
echo "public/map/hawassa.pmtiles updated from $latest"
