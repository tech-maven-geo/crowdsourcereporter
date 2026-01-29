'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
// @ts-ignore - spl.js types might not be perfectly resolved in this environment
import SPL, { type Spl, type Db } from 'spl.js';

interface DatabaseContextType {
  db: Db | null;
  loading: boolean;
  error: Error | null;
  saveIncident: (geometry: any, properties: any) => Promise<void>;
  queryBBox: (bbox: [number, number, number, number]) => Promise<any>;
}

const DatabaseContext = createContext<DatabaseContextType>({
  db: null,
  loading: true,
  error: null,
  saveIncident: async () => {},
  queryBBox: async () => ({ type: 'FeatureCollection', features: [] }),
});

export const DatabaseProvider = ({ children }: { children: React.ReactNode }) => {
  const [db, setDb] = useState<Db | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let splInstance: Spl | null = null;
    const initDB = async () => {
      try {
        console.log('Initializing SPL.js...');
        const spl = await SPL().catch((e: any) => {
            throw new Error(`SPL Init failed: ${e.message}`);
        });
        splInstance = spl;

        console.log('Creating DB instance...');
        const database = spl.db();

        // --- SPATIALITE INITIALIZATION ---
        console.log('Checking Spatial Metadata...');
        try {
            const metadataCheck = await database.exec("SELECT CheckSpatialMetadata()").get.first;

            if (metadataCheck !== 1) {
                 console.log('Initializing Spatial Metadata...');
                 await database.exec('SELECT InitSpatialMetadata(1)');
            }
        } catch (e) {
            console.warn('Metadata check/init failed', e);
        }

        // Create Incidents Table
        const tableExists = await database.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='incidents'").get.first;
        if (!tableExists) {
            console.log('Creating incidents table...');
            await database.exec(`
              CREATE TABLE incidents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                data TEXT
              );
            `);

            console.log('Adding Geometry Column (SpatiaLite)...');
            try {
                await database.exec("SELECT AddGeometryColumn('incidents', 'geom', 4326, 'POINT', 'XY')");
                console.log('Geometry Column Added.');
            } catch (e) {
                 console.error('AddGeometryColumn failed', e);
            }

            // Spatial Index
            try {
                await database.exec("SELECT CreateSpatialIndex('incidents', 'geom')");
                console.log('Spatial Index Created.');
            } catch (e) {
                console.warn('CreateSpatialIndex failed', e);
            }
        }

        setDb(database);
        setLoading(false);
      } catch (err) {
        console.error('Failed to initialize database:', err);
        setError(err instanceof Error ? err : new Error('Unknown error initializing database'));
        setLoading(false);
      }
    };

    initDB();
  }, []);

  const saveIncident = useCallback(async (geometry: any, properties: any) => {
    if (!db) {
        console.error('DB not initialized');
        return;
    }
    try {
        const dataStr = JSON.stringify(properties);
        const geoJsonGeom = JSON.stringify(geometry);

        console.log('Inserting incident...');
        await db.exec(`
            INSERT INTO incidents (geom, data)
            VALUES (SetSRID(GeomFromGeoJSON(?), 4326), ?)
        `, [geoJsonGeom, dataStr]);

        console.log('Incident saved successfully');
    } catch (e) {
        console.error('Failed to save incident:', e);
        throw e;
    }
  }, [db]);

  const queryBBox = useCallback(async (bbox: [number, number, number, number]) => {
    if (!db) return { type: 'FeatureCollection', features: [] };
    try {
        // SpatiaLite query
        const query = `
            SELECT AsGeoJSON(geom) as geometry, data, id
            FROM incidents
            WHERE MbrIntersects(geom, BuildMbr(?, ?, ?, ?, 4326))
        `;

        const results = await db.exec(query, [bbox[0], bbox[1], bbox[2], bbox[3]]).get.objs;

        const features = results.map((row: any) => {
            let geom = row.geometry;
            let props = row.data;

            // Handle parsing if it's a string, otherwise assume it's already an object (spl.js autoJSON)
            if (typeof geom === 'string') {
                try { geom = JSON.parse(geom); } catch (e) { console.warn('Failed to parse geometry', e); }
            }

            if (typeof props === 'string') {
                try { props = JSON.parse(props); } catch (e) { console.warn('Failed to parse data', e); }
            }

            return {
                type: 'Feature',
                id: row.id,
                geometry: geom,
                properties: { ...props, id: row.id }
            };
        });

        return { type: 'FeatureCollection', features };
    } catch (e) {
        console.error('Query BBox failed:', e);
        return { type: 'FeatureCollection', features: [] };
    }
  }, [db]);

  return (
    <DatabaseContext.Provider value={{ db, loading, error, saveIncident, queryBBox }}>
      {children}
    </DatabaseContext.Provider>
  );
};

export const useDatabase = () => useContext(DatabaseContext);
