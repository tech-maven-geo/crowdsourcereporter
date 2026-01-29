'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Fab, Dialog, DialogContent, Paper, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useDatabase } from '@/context/DatabaseContext';
import { usePyodide } from '@/context/PyodideContext';
import FormRenderer, { FormConfig } from '@/components/FormBuilder/FormRenderer';

// Dynamically import Map to avoid SSR issues
const MapComponent = dynamic(() => import('@/components/Map'), {
    ssr: false,
    loading: () => <p>Loading Map...</p>
});

const incidentFormConfig: FormConfig = {
    fields: [
      { id: 'title', label: 'Incident Title', type: 'text', required: true },
      { id: 'date', label: 'Date', type: 'date', required: true },
      { id: 'description', label: 'Description', type: 'text' },
      { id: 'attachment', label: 'Attachment', type: 'file' }
    ]
};

export default function Home() {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { saveIncident } = useDatabase();
  const { uploadAttachment } = usePyodide();

  const handleOpen = () => setOpen(true);
  const handleClose = () => setOpen(false);

  const handleSubmit = async (data: any) => {
    setSubmitting(true);
    try {
        console.log('Submitting incident:', data);

        // 1. Handle Attachment Upload
        let attachmentUrl = null;
        if (data._attachments && data._attachments.attachment) {
            const file = data._attachments.attachment;
            console.log('Uploading attachment...', file.name);
            const result = await uploadAttachment(file);
            attachmentUrl = result; // In real app, this would be the S3 URL
        }

        // 2. Prepare Data
        const properties = {
            title: data.title,
            date: data.date,
            description: data.description,
            attachment: attachmentUrl,
            timestamp: new Date().toISOString()
        };

        // 3. Create Geometry (Random point around London for demo)
        // In real app, user would pick location or use geolocation.
        const lng = -0.1276 + (Math.random() - 0.5) * 0.1;
        const lat = 51.5072 + (Math.random() - 0.5) * 0.1;

        const geometry = {
            type: 'Point',
            coordinates: [lng, lat]
        };

        // 4. Save to DB
        await saveIncident(geometry, properties);

        alert('Incident Reported Successfully!');
        handleClose();

        // Map will auto-refresh due to its internal listener or we could force it.
        // But for now, moving the map usually triggers refresh.
        // Ideally, we trigger a refresh event.
        // We can force reload the page or use a context event.
        // For this demo, simply closing is enough, user pans map to see new point.

    } catch (e: any) {
        console.error('Submission failed', e);
        alert(`Failed to submit: ${e.message}`);
    } finally {
        setSubmitting(false);
    }
  };

  return (
    <main style={{ position: 'relative', width: '100%', height: '100vh' }}>
      <MapComponent />

      {/* Floating Action Button */}
      <Fab
        color="primary"
        aria-label="add"
        style={{ position: 'absolute', bottom: 20, right: 20, zIndex: 1000 }}
        onClick={handleOpen}
      >
        <AddIcon />
      </Fab>

      {/* Form Dialog */}
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogContent>
            {submitting ? (
                <Typography>Submitting...</Typography>
            ) : (
                <FormRenderer
                    config={incidentFormConfig}
                    onSubmit={handleSubmit}
                    onCancel={handleClose}
                />
            )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
