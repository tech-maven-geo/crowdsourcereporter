'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

// Types for Pyodide
declare global {
  interface Window {
    loadPyodide: (config: any) => Promise<any>;
  }
}

interface PyodideContextType {
  pyodide: any;
  loading: boolean;
  uploadAttachment: (file: File) => Promise<string>;
}

const PyodideContext = createContext<PyodideContextType>({
  pyodide: null,
  loading: true,
  uploadAttachment: async () => '',
});

export const PyodideProvider = ({ children }: { children: React.ReactNode }) => {
  const [pyodide, setPyodide] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadScript = async () => {
      // Load Pyodide script
      if (!document.getElementById('pyodide-script')) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js';
        script.id = 'pyodide-script';
        script.onload = initPyodide;
        document.body.appendChild(script);
      } else {
        initPyodide();
      }
    };

    const initPyodide = async () => {
      try {
        console.log('Loading Pyodide...');
        const py = await window.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/'
        });

        console.log('Installing dependencies...');
        // We need pyodide-http to patch fetch if we used requests, but we used pyodide.http.pyfetch directly.
        // If we want boto3, we need 'micropip'.
        // await py.loadPackage('micropip');
        // const micropip = py.pyimport('micropip');
        // await micropip.install('boto3'); // boto3 on pyodide is tricky, usually requires patching.

        // For now, loading our local script
        const response = await fetch('/upload_handler.py');
        const scriptText = await response.text();
        await py.runPythonAsync(scriptText);

        setPyodide(py);
        setLoading(false);
        console.log('Pyodide Ready');
      } catch (e) {
        console.error('Pyodide Init Failed:', e);
        setLoading(false);
      }
    };

    loadScript();
  }, []);

  const uploadAttachment = async (file: File) => {
    if (!pyodide) {
      throw new Error('Pyodide not loaded');
    }

    try {
        console.log('Calling Python upload...');
        // We access the function defined in global scope
        const globals = pyodide.globals;
        const uploadFunc = globals.get('upload_to_s3');

        // Call it
        const result = await uploadFunc(file, file.name, file.type);
        console.log('Python Result:', result);
        return result;
    } catch (e) {
        console.error('Upload failed:', e);
        throw e;
    }
  };

  return (
    <PyodideContext.Provider value={{ pyodide, loading, uploadAttachment }}>
      {children}
    </PyodideContext.Provider>
  );
};

export const usePyodide = () => useContext(PyodideContext);
