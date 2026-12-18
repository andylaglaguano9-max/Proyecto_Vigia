import { Card, Box, Typography } from '@mui/material';
import { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  color: string;
  icon: ReactNode;
}

export function StatCard({ label, value, color, icon }: StatCardProps) {
  return (
    <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: '1px solid', borderColor: 'divider', boxShadow: 'none' }}>
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ 
          width: 42, 
          height: 42, 
          borderRadius: 2, 
          bgcolor: `${color}15`, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          color: color
        }}>
          {icon}
        </Box>
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1, display: 'block', mb: 0.5 }}>
            {label}
          </Typography>
          <Typography variant="h5" fontWeight={700} color={color}>
            {value}
          </Typography>
        </Box>
      </Box>
    </Card>
  );
}
