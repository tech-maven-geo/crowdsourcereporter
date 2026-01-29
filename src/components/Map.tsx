import 'maplibre-gl/dist/maplibre-gl.css';
import React, { useRef, useEffect, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { useDatabase } from '@/context/DatabaseContext';

export default function MapComponent() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [lng] = useState(-0.09);
  const [lat] = useState(51.505);
  const [zoom] = useState(9);

  const { db, queryBBox } = useDatabase();

  useEffect(() => {
    if (map.current || !mapContainer.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://demotiles.maplibre.org/style.json',
      center: [lng, lat],
      zoom: zoom
    });

    map.current.on('load', () => {
        if (!map.current) return;

        // Add source for incidents
        map.current.addSource('incidents', {
            type: 'geojson',
            data: {
                type: 'FeatureCollection',
                features: []
            }
        });

        // Add layer
        map.current.addLayer({
            id: 'incidents-layer',
            type: 'circle',
            source: 'incidents',
            paint: {
                'circle-radius': 6,
                'circle-color': '#B42222'
            }
        });

        // Initial load
        refreshMapData();
    });

    map.current.on('moveend', () => {
        refreshMapData();
    });

  }, [lng, lat, zoom]); // Init only

  // Function to query DB and update map source
  const refreshMapData = async () => {
      if (!map.current || !db) return;

      const bounds = map.current.getBounds();
      const bbox: [number, number, number, number] = [
          bounds.getWest(),
          bounds.getSouth(),
          bounds.getEast(),
          bounds.getNorth()
      ];

      console.log('Querying BBox:', bbox);
      const data = await queryBBox(bbox);
      console.log('Got features:', data.features.length);

      const source = map.current.getSource('incidents') as maplibregl.GeoJSONSource;
      if (source) {
          source.setData(data);
      }
  };

  // Re-run refresh if DB becomes available later
  useEffect(() => {
      if (db && map.current && map.current.loaded()) {
          refreshMapData();
      }
  }, [db]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
      <div ref={mapContainer} style={{ position: 'absolute', width: '100%', height: '100%' }} />
    </div>
  );
}
