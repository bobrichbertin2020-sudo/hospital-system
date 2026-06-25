"use client";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

interface StaffLocation {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  latitude: number;
  longitude: number;
  isOnline: boolean;
}

interface StaffLocationMapProps {
  staff: StaffLocation[];
}

export default function StaffLocationMap({ staff }: StaffLocationMapProps) {
  const [selected, setSelected] = useState<string | null>(null);

  // Normalize coordinates for SVG viewbox (around Kibagabaga -1.936, 30.117)
  // Scale them to fit 800x400 area
  const normalize = (lat: number, lon: number) => {
    const minLat = -1.940, maxLat = -1.930;
    const minLon = 30.110, maxLon = 30.125;
    
    const x = ((lon - minLon) / (maxLon - minLon)) * 800;
    const y = ((lat - minLat) / (maxLat - minLat)) * 400;
    
    return { x, y };
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'DOCTOR': return '#3b82f6';
      case 'NURSE': return '#10b981';
      case 'PHARMACIST': return '#f59e0b';
      case 'RECEPTIONIST': return '#8b5cf6';
      default: return '#94a3b8';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'DOCTOR': return '🩺';
      case 'NURSE': return '💊';
      case 'PHARMACIST': return '🧴';
      case 'RECEPTIONIST': return '📋';
      default: return '👤';
    }
  };

  return (
    <div className="location-map-container" style={{
      position: 'relative',
      background: 'var(--surface-hover)',
      borderRadius: '20px',
      overflow: 'hidden',
      border: '1px solid var(--border)',
      height: '450px',
      boxShadow: 'inset 0 0 40px rgba(0,0,0,0.05)'
    }}>
      <div className="map-grid-overlay" style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: 'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        opacity: 0.1
      }}></div>

      <svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%' }}>
        {/* Hospital Schematic Outline */}
        <rect x="100" y="50" width="600" height="300" rx="20" fill="none" stroke="var(--border)" strokeWidth="2" strokeDasharray="8 8" />
        <text x="400" y="30" textAnchor="middle" fill="var(--text-muted)" fontSize="12" fontWeight="600">HOSPITAL PERIMETER MONITOR</text>
        
        {/* Connection lines for selected */}
        {selected && staff.find(s => s.id === selected) && (() => {
          const s = staff.find(staffMember => staffMember.id === selected)!;
          const pos = normalize(s.latitude, s.longitude);
          return (
            <motion.line 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 0.2 }}
              x1="400" y1="200" x2={pos.x} y2={pos.y} 
              stroke={getRoleColor(s.role)} strokeWidth="1" strokeDasharray="4 4" 
            />
          );
        })()}

        {/* Staff Markers */}
        <AnimatePresence>
          {staff.filter(s => s.latitude && s.longitude).map(s => {
            const { x, y } = normalize(s.latitude, s.longitude);
            const isSelected = selected === s.id;
            const color = getRoleColor(s.role);

            return (
              <motion.g
                key={s.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, x, y }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 100, damping: 15 }}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelected(isSelected ? null : s.id)}
              >
                {/* Active Pulse */}
                {s.isOnline && (
                  <motion.circle
                    r="15"
                    fill={color}
                    initial={{ scale: 0.8, opacity: 0.5 }}
                    animate={{ scale: [0.8, 2], opacity: [0.5, 0] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                )}

                {/* Main Marker */}
                <circle r="10" fill="var(--surface)" stroke={color} strokeWidth="2" />
                <text y="4" textAnchor="middle" fontSize="10">{getRoleIcon(s.role)}</text>

                {/* Name Label */}
                <motion.g animate={{ opacity: isSelected ? 1 : 0.4 }}>
                  <text y="22" textAnchor="middle" fill="var(--text)" fontSize="8" fontWeight="600">
                    {s.firstName}
                  </text>
                </motion.g>
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>

      {/* Info Overlay */}
      <AnimatePresence>
        {selected && (() => {
          const s = staff.find(staffMember => staffMember.id === selected)!;
          return (
            <motion.div
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 20, opacity: 0 }}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'var(--surface)',
                padding: '1rem',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                width: '180px',
                zIndex: 10
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '0.5rem' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: s.isOnline ? '#22c55e' : '#94a3b8' }} />
                <span style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.05em' }}>{s.isOnline ? 'TRACKING LIVE' : 'OFFLINE'}</span>
              </div>
              <h4 style={{ fontSize: '0.9rem', margin: 0 }}>{s.firstName} {s.lastName}</h4>
              <p style={{ fontSize: '0.75rem', opacity: 0.6, margin: '2px 0 10px 0' }}>{s.role}</p>
              
              <div style={{ fontSize: '0.7rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                <div style={{ opacity: 0.5 }}>Lat:</div><div>{s.latitude.toFixed(4)}</div>
                <div style={{ opacity: 0.5 }}>Lon:</div><div>{s.longitude.toFixed(4)}</div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Legend */}
      <div style={{
        position: 'absolute',
        bottom: '20px',
        left: '20px',
        display: 'flex',
        gap: '15px',
        background: 'rgba(255,255,255,0.8)',
        backdropFilter: 'blur(10px)',
        padding: '8px 15px',
        borderRadius: '30px',
        border: '1px solid var(--border)',
        fontSize: '0.7rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#3b82f6' }}/> Doctor</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }}/> Nurse</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b' }}/> Pharm</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#8b5cf6' }}/> Recep</div>
      </div>
    </div>
  );
}
