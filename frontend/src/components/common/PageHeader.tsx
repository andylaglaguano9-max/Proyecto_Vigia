import { Box, Typography, Button } from '@mui/material';
import { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actionButton?: {
    label: string;
    icon?: ReactNode;
    onClick: () => void;
    color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  };
}

export function PageHeader({ title, subtitle, icon, actionButton }: PageHeaderProps) {
  return (
    <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <Box>
        <Typography variant="h4" fontWeight={800} display="flex" alignItems="center" gap={1}>
          {icon && <Box component="span" sx={{ display: 'flex', color: 'primary.main' }}>{icon}</Box>}
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Box>
      {actionButton && (
        <Button 
          variant="contained" 
          color={actionButton.color || 'primary'}
          startIcon={actionButton.icon} 
          onClick={actionButton.onClick}
          sx={{ borderRadius: 2 }}
        >
          {actionButton.label}
        </Button>
      )}
    </Box>
  );
}
