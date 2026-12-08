import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, UserCheck, AlertCircle } from 'lucide-react';
import type { UsuarioTaller } from '../../types/usuarios.types';
import {
  getAssignableOwners,
  resolveOwnerMeta,
  UNASSIGNED_OWNER_LABEL
} from '../../utils/salesOwnership';

export interface OwnerBadgeSelectorProps {
  owner?: string | null;
  usuarios?: UsuarioTaller[];
  prefix?: string;
  readOnly?: boolean;
  compact?: boolean;
  onReassign?: (nuevoResponsable: string | null) => void;
}

export const OwnerBadgeSelector: React.FC<OwnerBadgeSelectorProps> = ({
  owner,
  usuarios,
  prefix = 'Resp',
  readOnly = false,
  compact = false,
  onReassign
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const meta = resolveOwnerMeta(owner);
  const canEdit = !readOnly && Boolean(onReassign);
  const owners = getAssignableOwners(usuarios);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleSelect = (e: React.MouseEvent, nextOwner: string | null) => {
    e.stopPropagation();
    setOpen(false);
    if (onReassign) {
      onReassign(nextOwner);
    }
  };

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        disabled={!canEdit}
        onClick={(e) => {
          e.stopPropagation();
          if (canEdit) setOpen(prev => !prev);
        }}
        title={
          canEdit
            ? `Responsable: ${meta.label}. Clic para reasignar.`
            : `Responsable: ${meta.label}`
        }
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: compact ? '2px 7px' : '3px 9px',
          borderRadius: '999px',
          background: meta.bg,
          border: `1px solid ${meta.border}`,
          color: meta.color,
          fontSize: compact ? '0.68rem' : '0.72rem',
          fontWeight: 700,
          lineHeight: 1.2,
          cursor: canEdit ? 'pointer' : 'default',
          whiteSpace: 'nowrap',
          transition: 'transform 0.12s ease, filter 0.12s ease'
        }}
      >
        <span
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: meta.color,
            flexShrink: 0
          }}
        />
        <span>
          {prefix ? `${prefix}: ` : ''}
          {meta.shortLabel}
        </span>
        {canEdit && <ChevronDown size={11} style={{ opacity: 0.85 }} />}
      </button>

      {open && canEdit && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            zIndex: 60,
            minWidth: '175px',
            background: '#0f172a',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            borderRadius: '10px',
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.65)',
            padding: '4px',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              fontSize: '0.64rem',
              fontWeight: 800,
              color: '#94a3b8',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              padding: '4px 8px'
            }}
          >
            Asignar responsable
          </div>
          {owners.map(item => {
            const itemMeta = resolveOwnerMeta(item.name);
            const isSelected = meta.canonical === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={(e) => handleSelect(e, item.name)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: '7px',
                  border: 'none',
                  background: isSelected ? itemMeta.bg : 'transparent',
                  color: isSelected ? itemMeta.color : '#e2e8f0',
                  fontSize: '0.75rem',
                  fontWeight: isSelected ? 800 : 600,
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: itemMeta.color
                    }}
                  />
                  <span>{item.name}</span>
                </span>
                {isSelected && <UserCheck size={12} />}
              </button>
            );
          })}
          <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '2px 4px' }} />
          <button
            type="button"
            onClick={(e) => handleSelect(e, null)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              width: '100%',
              padding: '6px 8px',
              borderRadius: '7px',
              border: 'none',
              background: meta.isUnassigned ? 'rgba(245, 158, 11, 0.14)' : 'transparent',
              color: '#fbbf24',
              fontSize: '0.74rem',
              fontWeight: meta.isUnassigned ? 800 : 600,
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <AlertCircle size={12} />
              <span>{UNASSIGNED_OWNER_LABEL}</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
