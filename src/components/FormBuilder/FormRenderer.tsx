import React, { useState } from 'react';
import { TextField, Button, Box, Typography, Paper } from '@mui/material';

export type FieldType = 'text' | 'number' | 'date' | 'file';

export interface FormField {
  id: string;
  label: string;
  type: FieldType;
  required?: boolean;
}

export interface FormConfig {
  fields: FormField[];
}

interface FormRendererProps {
  config: FormConfig;
  onSubmit: (data: any) => void;
  onCancel: () => void;
}

export default function FormRenderer({ config, onSubmit, onCancel }: FormRendererProps) {
  const [formData, setFormData] = useState<any>({});
  const [files, setFiles] = useState<any>({});

  const handleChange = (id: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [id]: value }));
  };

  const handleFileChange = (id: string, file: File | null) => {
    if (file) {
        setFiles((prev: any) => ({ ...prev, [id]: file }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Merge files into data or handle separately.
    // For now, we pass them together.
    onSubmit({ ...formData, _attachments: files });
  };

  return (
    <Paper elevation={3} style={{ padding: 20, maxWidth: 500, margin: '20px auto' }}>
      <Typography variant="h6" gutterBottom>New Report</Typography>
      <form onSubmit={handleSubmit}>
        {config.fields.map((field) => (
          <Box key={field.id} mb={2}>
            {field.type === 'file' ? (
                <>
                    <Typography variant="body2">{field.label}</Typography>
                    <input
                        type="file"
                        accept="*/*"
                        onChange={(e) => handleFileChange(field.id, e.target.files ? e.target.files[0] : null)}
                    />
                </>
            ) : (
                <TextField
                  fullWidth
                  label={field.label}
                  type={field.type}
                  required={field.required}
                  value={formData[field.id] || ''}
                  onChange={(e) => handleChange(field.id, e.target.value)}
                  InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
                />
            )}
          </Box>
        ))}
        <Box mt={3} display="flex" justifyContent="flex-end" gap={2}>
            <Button variant="outlined" onClick={onCancel}>Cancel</Button>
            <Button variant="contained" color="primary" type="submit">Submit</Button>
        </Box>
      </form>
    </Paper>
  );
}
