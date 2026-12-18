import { useMemo, useEffect, useState } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  Handle,
  Position,
  Panel
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useQuery } from '@tanstack/react-query';
import { networkApi } from '../api';
import dagre from 'dagre';
import { Box, Typography, Card, CircularProgress, IconButton, Collapse, Tooltip, Select, MenuItem, FormControl } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

import CloudIcon from '@mui/icons-material/Cloud';
import DnsIcon from '@mui/icons-material/Dns';
import SettingsEthernetIcon from '@mui/icons-material/SettingsEthernet';
import HomeIcon from '@mui/icons-material/Home';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import RouterIcon from '@mui/icons-material/Router';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CloseIcon from '@mui/icons-material/Close';

// --- Custom Nodes ---

const CustomNode = ({ data }: any) => {
  const isOffline = data?.status === 'OFFLINE';
  const isWarning = data?.status === 'WARNING';
  
  // ONU Node (Leaf) - Narrow vertical layout like houses in the reference
  if (data?.type === 'onu') {
    return (
      <Box sx={{ 
        width: 100, 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center',
        gap: 1,
        opacity: isOffline ? 0.6 : 1
      }}>
        <Handle type="target" position={Position.Top} style={{ visibility: 'hidden' }} />
        
        <Box sx={{ position: 'relative' }}>
          <HomeIcon sx={{ 
            fontSize: 42, 
            color: isOffline ? '#EF4444' : 'text.primary',
            filter: isOffline ? 'drop-shadow(0 0 8px rgba(239, 68, 68, 0.6))' : 'drop-shadow(0 0 5px rgba(255, 255, 255, 0.2))'
          }} />
          
          {/* Status Indicator Dot */}
          <Box sx={{
            position: 'absolute',
            bottom: 2,
            right: 2,
            width: 10,
            height: 10,
            borderRadius: '50%',
            bgcolor: isOffline ? '#EF4444' : '#10B981',
            boxShadow: `0 0 8px ${isOffline ? '#EF4444' : '#10B981'}`
          }} />
        </Box>
        
        <Box sx={{ textAlign: 'center' }}>
          <Typography variant="caption" sx={{ color: 'text.primary', fontWeight: 600, fontSize: '0.65rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.1 }}>
            {data?.name || 'Cliente'}
          </Typography>
          {data?.rx_power !== undefined && (
            <Typography variant="caption" sx={{ color: data?.rx_power < -25 ? '#EF4444' : 'text.secondary', fontSize: '0.6rem', display: 'block', mt: 0.5 }}>
              {data?.rx_power} dBm
            </Typography>
          )}
        </Box>
        <Handle type="source" position={Position.Bottom} style={{ visibility: 'hidden' }} />
      </Box>
    );
  }

  // Standard Nodes (Router, OLT, PON) - Wide bordered box with icon on left
  let icon = <CloudIcon sx={{ fontSize: 32, color: '#3B82F6' }} />;
  let borderColor = '#3B82F6';
  let titleColor = '#60A5FA';

  if (data?.type === 'olt') {
    icon = <DnsIcon sx={{ fontSize: 32, color: '#10B981' }} />;
    borderColor = '#10B981';
    titleColor = '#34D399';
  } else if (data?.type === 'pon') {
    icon = <SettingsEthernetIcon sx={{ fontSize: 32, color: '#06B6D4' }} />;
    borderColor = '#06B6D4';
    titleColor = '#22D3EE';
  }

  if (isOffline) {
    borderColor = '#EF4444';
    titleColor = '#F87171';
    icon = <WarningAmberIcon sx={{ fontSize: 32, color: '#EF4444' }} />;
  } else if (isWarning) {
    borderColor = '#F59E0B';
    titleColor = '#FBBF24';
  }

  return (
    <>
      <Handle type="target" position={Position.Top} style={{ background: borderColor, width: 8, height: 8, border: 'none', top: -4 }} />
      <Box sx={{
        minWidth: 260,
        bgcolor: 'background.paper', 
        border: `1.5px solid ${borderColor}`,
        borderRadius: 2,
        boxShadow: `0 0 15px ${borderColor}33`,
        display: 'flex',
        alignItems: 'center',
        p: 1.5,
        gap: 2,
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Left Glowing Accent */}
        <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: borderColor, boxShadow: `0 0 10px ${borderColor}` }} />
        
        <Box sx={{ pl: 1 }}>
          {icon}
        </Box>
        
        <Box sx={{ flex: 1, overflow: 'hidden' }}>
          <Typography variant="caption" sx={{ fontWeight: 800, color: titleColor, display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em', mb: 0.5 }}>
            {data?.type === 'router' ? 'INTERNET / CORE' : String(data?.type || '').toUpperCase()}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', fontSize: '0.9rem' }} title={data?.name}>
            {data?.name}
          </Typography>
          
          <Box display="flex" alignItems="center" gap={1} mt={1}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: isOffline ? '#EF4444' : '#10B981', boxShadow: `0 0 5px ${isOffline ? '#EF4444' : '#10B981'}` }} />
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
              {data?.status}
            </Typography>
          </Box>
        </Box>
      </Box>
      <Handle type="source" position={Position.Bottom} style={{ background: borderColor, width: 8, height: 8, border: 'none', bottom: -4 }} />
    </>
  );
};

const nodeTypes = {
  custom: CustomNode,
};

// --- Dagre Layout ---

const getLayoutedElements = (nodes: Node[], edges: Edge[]) => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  
  // Top-to-Bottom layout to match the reference image
  dagreGraph.setGraph({ rankdir: 'TB', nodesep: 50, ranksep: 120 });

  nodes.forEach((node) => {
    // Dynamic dimensions based on node type
    if (node.data?.type === 'onu') {
      dagreGraph.setNode(node.id, { width: 100, height: 100 });
    } else {
      dagreGraph.setNode(node.id, { width: 280, height: 80 });
    }
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = Position.Top;
    node.sourcePosition = Position.Bottom;
    
    // Adjust anchor points based on dynamic sizes
    const width = node.data?.type === 'onu' ? 100 : 280;
    const height = node.data?.type === 'onu' ? 100 : 80;
    
    node.position = {
      x: nodeWithPosition.x - (width / 2),
      y: nodeWithPosition.y - (height / 2),
    };
    return node;
  });

  return { nodes, edges };
};

// --- Main Component ---

export function TopologyPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [showLegend, setShowLegend] = useState(false);
  const [selectedOltId, setSelectedOltId] = useState<string | 'all'>('all');
  
  const { data: topologyData, isLoading } = useQuery({
    queryKey: ['network_topology'],
    queryFn: networkApi.topology,
    refetchInterval: 30000
  });

  const [layoutError, setLayoutError] = useState<string | null>(null);

  const availableOlts = useMemo(() => {
    if (!topologyData || !topologyData.children) return [];
    return topologyData.children.filter((c: any) => c.type === 'olt').map((c: any) => ({
      id: c.id,
      name: c.name
    }));
  }, [topologyData]);

  useEffect(() => {
    if (!topologyData) return;

    try {
      const newNodes: Node[] = [];
      const newEdges: Edge[] = [];

      const traverse = (nodeData: any, parentId?: string) => {
        if (!nodeData || !nodeData.id) return;
        
        newNodes.push({
          id: nodeData.id,
          type: 'custom',
          position: { x: 0, y: 0 },
          data: { 
            name: nodeData.name, 
            status: nodeData.status, 
            rx_power: nodeData.rx_power,
            type: nodeData.type
          }
        });

        if (parentId) {
          const isOffline = nodeData.status === 'OFFLINE';
          const edgeColor = isOffline ? '#EF4444' : '#10B981';
          
          newEdges.push({
            id: `e-${parentId}-${nodeData.id}`,
            source: parentId,
            target: nodeData.id,
            type: 'step', // Step edges for perfect right angles like the reference
            animated: !isOffline,
            style: { 
              stroke: edgeColor, 
              strokeWidth: 2,
              filter: `drop-shadow(0 0 5px ${edgeColor})` // Glowing effect
            }
          });
        }

        if (nodeData.children && Array.isArray(nodeData.children)) {
          nodeData.children.forEach((child: any) => traverse(child, nodeData.id));
        }
      };

      let displayData = topologyData;
      if (selectedOltId !== 'all' && topologyData?.children) {
        displayData = {
          ...topologyData,
          children: topologyData.children.filter((child: any) => child.id === selectedOltId)
        };
      }

      traverse(displayData);

      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(newNodes, newEdges);
      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      setLayoutError(null);
    } catch (err: any) {
      console.error("Dagre Layout Error:", err);
      setLayoutError(err.message || String(err));
    }
  }, [topologyData, setNodes, setEdges, selectedOltId]);

  // Update showLegend when isMobile changes (e.g. rotating device)
  useEffect(() => {
    setShowLegend(false);
  }, [isMobile]);

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100%">
        <CircularProgress />
      </Box>
    );
  }

  if (layoutError) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="100%">
        <Typography color="error">Error al procesar la topología: {layoutError}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: 'background.default' }}>
      
      {/* Navbar overlay similar to the reference image */}
      <Box sx={{ 
        display: 'flex', 
        alignItems: { xs: 'flex-start', sm: 'center' }, 
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between',
        gap: { xs: 1.5, sm: 0 },
        p: { xs: 1.5, sm: 2 }, 
        borderBottom: '1px solid divider',
        bgcolor: 'background.paper',
        backdropFilter: 'blur(10px)'
      }}>
        <Box display="flex" alignItems="center" gap={2}>
          <RouterIcon sx={{ fontSize: { xs: 32, sm: 40 }, color: '#3B82F6' }} />
          <Box>
            <Typography variant="h5" fontWeight={800} color="text.primary" fontSize={{ xs: '1.1rem', sm: '1.5rem' }}>
              VIGÍA
            </Typography>
            <Typography variant="caption" color="text.secondary">
              ISP - Mapa de Red
            </Typography>
          </Box>
        </Box>
        
        <Box display="flex" alignItems="center" gap={3} flexWrap="wrap">
          <FormControl size="small" sx={{ 
            minWidth: 220, 
            '& .MuiOutlinedInput-root': { 
              color: 'text.primary', 
              bgcolor: 'action.hover',
              '& fieldset': { borderColor: 'divider' }, 
              '&:hover fieldset': { borderColor: 'divider' }, 
              '&.Mui-focused fieldset': { borderColor: '#3B82F6' } 
            }, 
            '& .MuiSelect-icon': { color: 'text.primary' } 
          }}>
            <Select
              value={selectedOltId}
              onChange={(e) => setSelectedOltId(e.target.value)}
              displayEmpty
            >
              <MenuItem value="all">Ver todas las OLTs</MenuItem>
              {availableOlts.map((olt: any) => (
                <MenuItem key={olt.id} value={olt.id}>{olt.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          
          <Box display="flex" gap={{ xs: 1.5, sm: 3 }} flexWrap="wrap">
          <Box display="flex" alignItems="center" gap={1}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#10B981', boxShadow: '0 0 8px #10B981' }} />
            <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>Equipos Online</Typography>
          </Box>
          <Box display="flex" alignItems="center" gap={1}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#F59E0B', boxShadow: '0 0 8px #F59E0B' }} />
            <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>Advertencias</Typography>
          </Box>
          <Box display="flex" alignItems="center" gap={1}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#EF4444', boxShadow: '0 0 8px #EF4444' }} />
            <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>Equipos Offline</Typography>
          </Box>
          </Box>
        </Box>
      </Box>

      <Box sx={{ 
        flexGrow: 1, 
        width: '100%', 
        position: 'relative',
        '& .react-flow__controls': {
          display: 'flex', 
          flexDirection: 'column', 
          gap: 0.5, 
          bgcolor: 'background.paper', 
          p: 0.5, 
          borderRadius: 2, 
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        },
        '& .react-flow__controls-button': {
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
          width: 32,
          height: 32,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          '&:hover': {
            bgcolor: 'action.hover',
          },
          '& svg': {
            fill: 'currentColor',
          },
          '&:last-of-type': {
            borderBottom: 'none'
          }
        }
      }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: isMobile ? 0.3 : 0.1 }}
          minZoom={0.01}
          maxZoom={2}
          defaultEdgeOptions={{ zIndex: 0 }}
        >
          <Background color="rgba(255,255,255,0.02)" gap={30} size={2} />
          
          <Panel position="top-right" style={{ margin: isMobile ? '8px' : '16px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', zIndex: 10 }}>
            <Box display="flex" alignItems="center" gap={1} mb={1}>
              {!showLegend && (
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, bgcolor: 'background.paper', px: 1, py: 0.5, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                  Leyenda
                </Typography>
              )}
              <Tooltip title={showLegend ? "Ocultar Leyenda" : "Mostrar Leyenda"} placement="left">
                <IconButton 
                  onClick={() => setShowLegend(!showLegend)}
                  size={isMobile ? "small" : "medium"}
                  sx={{ 
                    bgcolor: 'background.paper', 
                    border: '1px solid', borderColor: 'divider', 
                    color: 'text.primary', 
                    backdropFilter: 'blur(10px)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    '&:hover': { bgcolor: 'action.hover' } 
                  }}
                >
                  {showLegend ? <CloseIcon fontSize={isMobile ? "small" : "medium"} /> : <InfoOutlinedIcon fontSize={isMobile ? "small" : "medium"} />}
                </IconButton>
              </Tooltip>
            </Box>
            
            <Collapse in={showLegend}>
              <Card sx={{ 
                p: { xs: 1.5, sm: 2.5 }, 
                bgcolor: 'background.paper', 
                border: '1px solid', borderColor: 'divider', 
                borderRadius: 3, 
                width: { xs: 200, sm: 250 }, 
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)', 
                backdropFilter: 'blur(10px)' 
              }}>
                <Typography variant="subtitle2" fontWeight={800} gutterBottom color="text.primary" mb={2}>
                  Leyenda
                </Typography>
                <Box display="flex" flexDirection="column" gap={1.5}>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <CloudIcon sx={{ color: '#3B82F6', fontSize: 18 }} />
                    <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>Internet / Core</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <DnsIcon sx={{ color: '#10B981', fontSize: 18 }} />
                    <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>OLT</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <SettingsEthernetIcon sx={{ color: '#06B6D4', fontSize: 18 }} />
                    <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>Puerto PON</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <HomeIcon sx={{ color: 'text.primary', fontSize: 18 }} />
                    <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>ONT / CPE / Cliente</Typography>
                  </Box>
                  
                  <Box sx={{ borderTop: '1px solid divider', mt: 0.5, pt: 1.5 }} />
                  
                  <Typography variant="caption" fontWeight={700} color="text.secondary" mb={0.5} fontSize="0.65rem">ESTADO DE ENLACES</Typography>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <Box sx={{ width: 20, height: 3, bgcolor: '#10B981', boxShadow: '0 0 5px #10B981' }} />
                    <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>En línea (Fibra)</Typography>
                  </Box>
                  <Box display="flex" alignItems="center" gap={1.5}>
                    <Box sx={{ width: 20, height: 3, bgcolor: '#EF4444', boxShadow: '0 0 5px #EF4444' }} />
                    <Typography variant="body2" color="text.primary" fontSize={{ xs: '0.75rem', sm: '0.875rem' }}>Caído / Fuera de línea</Typography>
                  </Box>
                </Box>
              </Card>
            </Collapse>
          </Panel>

          <Controls style={{ opacity: isMobile ? 0.8 : 1 }} />
          {!isMobile && (
            <MiniMap 
              nodeColor={(node: any) => {
                if (node.data?.status === 'OFFLINE') return '#EF4444';
                if (node.data?.type === 'router') return '#3B82F6';
                if (node.data?.type === 'olt') return '#10B981';
                if (node.data?.type === 'pon') return '#06B6D4';
                return '#475569';
              }}
              style={{ backgroundColor: theme.palette.background.default, border: `1px solid ${theme.palette.divider}`, borderRadius: 8 }}
              maskColor={theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(241,245,249,0.7)'}
            />
          )}
        </ReactFlow>
      </Box>
    </Box>
  );
}
