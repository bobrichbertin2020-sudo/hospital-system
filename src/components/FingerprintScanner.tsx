'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from './LanguageContext';

interface Props {
  mode: 'register' | 'verify';
  targetHash?: string; // If mode is verify, this is the hash to compare against
  onComplete: (hash: string, success: boolean) => void;
  onCancel: () => void;
  onSkip?: () => void;
  title?: string;
  subtitle?: string;
}

export default function FingerprintScanner({ mode, targetHash, onComplete, onCancel, onSkip, title, subtitle }: Props) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<'idle' | 'scanning' | 'success' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const handleScanClick = () => {
    if (status === 'scanning' || status === 'success') return;
    setStatus('scanning');
    setProgress(0);
  };

  useEffect(() => {
    if (status === 'scanning') {
      const interval = setInterval(() => {
        setProgress(p => {
          if (p >= 100) {
            clearInterval(interval);
            finishScan();
            return 100;
          }
          return p + 5;
        });
      }, 100);
      return () => clearInterval(interval);
    }
  }, [status]);

  const finishScan = () => {
    // Simulate processing
    setTimeout(() => {
      if (mode === 'register') {
        setStatus('success');
        const newHash = "FP-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).substring(2, 8).toUpperCase();
        setTimeout(() => onComplete(newHash, true), 1000);
      } else {
        // Verify mode
        // In this simulation, we'll pretend the user scanned the correct finger 95% of the time,
        // but since we are doing manual testing, we always want it to succeed if they click scan,
        // UNLESS targetHash is missing or invalid.
        if (targetHash) {
          setStatus('success');
          setTimeout(() => onComplete(targetHash, true), 1000);
        } else {
          setStatus('error');
          setErrorMessage('No fingerprint registered for this patient.');
          setTimeout(() => onComplete('', false), 2000);
        }
      }
    }, 500);
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 9999 }}>
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="modal" 
        style={{ maxWidth: '400px', textAlign: 'center', overflow: 'hidden' }}
      >
        <h2 className="modal-title" style={{ marginBottom: '0.5rem' }}>
          {title || (mode === 'register' ? 'Register Biometrics' : 'Verify Identity')}
        </h2>
        <p style={{ opacity: 0.6, fontSize: '0.9rem', marginBottom: '2rem' }}>
          {subtitle || 'Place finger on the scanner'}
        </p>

        <div style={{ position: 'relative', width: '120px', height: '150px', margin: '0 auto 2rem' }}>
          {/* Fingerprint Icon SVG */}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" 
               style={{ width: '100%', height: '100%', opacity: status === 'idle' ? 0.3 : 0.8, color: status === 'success' ? '#10b981' : status === 'error' ? '#ef4444' : 'var(--primary)' }}>
            <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
            <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
            <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
            <path d="M2 12a10 10 0 0 1 18-6" />
            <path d="M2 16h.01" />
            <path d="M21.8 16c.2-2 .131-5.354 0-6" />
            <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
            <path d="M8.65 22c.21-.66.45-1.32.57-2" />
            <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
          </svg>

          {/* Scanning Laser Animation */}
          {status === 'scanning' && (
            <motion.div
              initial={{ top: 0 }}
              animate={{ top: ['0%', '100%', '0%'] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                height: '4px',
                background: 'var(--primary)',
                boxShadow: '0 0 8px var(--primary)',
                borderRadius: '4px'
              }}
            />
          )}
        </div>

        {status === 'scanning' && (
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ width: '100%', height: '8px', background: 'var(--border)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: 'var(--primary)', transition: 'width 0.1s linear' }} />
            </div>
            <div style={{ fontSize: '0.8rem', opacity: 0.6, marginTop: '0.5rem', fontWeight: 600 }}>SCANNING...</div>
          </div>
        )}

        {status === 'success' && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#10b981', fontWeight: 800, marginBottom: '1rem' }}>
            ✅ VERIFIED
          </motion.div>
        )}

        {status === 'error' && (
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#ef4444', fontWeight: 800, marginBottom: '1rem', fontSize: '0.9rem' }}>
            ❌ {errorMessage || 'VERIFICATION FAILED'}
          </motion.div>
        )}

        <div className="form-actions" style={{ marginTop: '2rem' }}>
          <button className="btn btn-secondary" onClick={onCancel} disabled={status === 'scanning' || status === 'success'}>Cancel</button>
          {onSkip && (
            <button 
              className="btn btn-secondary" 
              onClick={onSkip} 
              disabled={status === 'scanning' || status === 'success'}
            >
              {t('skip')}
            </button>
          )}
          <button 
            className={`btn ${status === 'success' ? 'btn-success' : 'btn-primary'}`} 
            onClick={handleScanClick} 
            disabled={status === 'scanning' || status === 'success'}
            style={{ minWidth: '150px' }}
          >
            {status === 'idle' ? (mode === 'register' ? 'Start Scan' : 'Touch Sensor') : (status === 'success' ? 'Processing...' : 'Scanning...')}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
