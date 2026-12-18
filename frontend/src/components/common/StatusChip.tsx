import { Chip } from '@mui/material';
import { ReactNode } from 'react';

interface StatusChipProps {
  label: string;
  color: string;
  icon?: ReactNode;
}

export function StatusChip({ label, color, icon }: StatusChipProps) {
  return (
    <Chip
      icon={icon as any}
      label={label}
      size="small"
      sx={{ 
        bgcolor: `${color}15`, 
        color: color, 
        fontWeight: 600,
        border: `1px solid ${color}30`
      }}
    />
  );
}
