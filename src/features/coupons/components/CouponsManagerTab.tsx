import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Tag, Trash2 } from 'lucide-react';
import {
  WjgBadge,
  WjgButton,
  WjgConfirmModal,
  WjgModal,
  WjgNumberInput,
  WjgSearchInput,
  WjgSelect,
  WjgStatCard,
  WjgSwitch,
  WjgTextInput,
  toast,
} from '../../../components/ui';
import type { CuponDescuento, TipoCupon } from '../types/coupons.types';
import { normalizeCouponCode } from '../utils/couponHelper';
import { ensureValidUuid } from '../../../services/cloudSyncService';

interface CouponsManagerTabProps {
  cupones: CuponDescuento[];
  onSaveCupon: (cupon: CuponDescuento) => Promise<void> | void;
  onDeleteCupon: (id: string) => Promise<void> | void;
}

export const CouponsManagerTab: React.FC<CouponsManagerTabProps> = ({
  cupones,
  onSaveCupon,
  onDeleteCupon,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CuponDescuento | null>(null);

  const [codigo, setCodigo] = useState('');
  const [tipo, setTipo] = useState<TipoCupon>('porcentaje');
  const [valor, setValor] = useState<number>(10);
  const [minCompra, setMinCompra] = useState<number>(0);
  const [maxUsos, setMaxUsos] = useState<number>(0);
  const [fechaExpiracion, setFechaExpiracion] = useState<string>('');
  const [descripcion, setDescripcion] = useState('');
  const [activo, setActivo] = useState(true);

  const stats = useMemo(() => {
    const activos = cupones.filter(c => c.activo).length;
    const totalUsos = cupones.reduce((s, c) => s + (Number(c.usos_actuales) || 0), 0);
    return { total: cupones.length, activos, totalUsos };
  }, [cupones]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...cupones]
      .filter(c => !q || c.codigo.toLowerCase().includes(q) || (c.notas || '').toLowerCase().includes(q))
      .sort((a, b) => a.codigo.localeCompare(b.codigo));
  }, [cupones, searchQuery]);

  const openCreateModal = () => {
    setEditingId(null);
    setCodigo('');
    setTipo('porcentaje');
    setValor(10);
    setMinCompra(0);
    setMaxUsos(0);
    setFechaExpiracion('');
    setDescripcion('');
    setActivo(true);
    setShowModal(true);
  };

  const openEditModal = (c: CuponDescuento) => {
    setEditingId(c.id);
    setCodigo(c.codigo);
    setTipo(c.tipo);
    setValor(Number(c.valor) || 0);
    setMinCompra(Number(c.minimo_compra) || 0);
    setMaxUsos(Number(c.usos_maximos) || 0);
    setFechaExpiracion(c.fecha_expiracion ? c.fecha_expiracion.slice(0, 10) : '');
    setDescripcion(c.notas || '');
    setActivo(Boolean(c.activo));
    setShowModal(true);
  };

  const handleSubmit = async () => {
    const cleanCode = normalizeCouponCode(codigo);
    if (!cleanCode || cleanCode.length < 3) {
      toast.warning('Ingresa un código válido de al menos 3 caracteres (ej. BIENVENIDO10).');
      return;
    }
    if (valor <= 0) {
      toast.warning('El valor del descuento debe ser mayor a 0.');
      return;
    }
    if (tipo === 'porcentaje' && valor > 100) {
      toast.warning('Un cupón porcentual no puede superar el 100%.');
      return;
    }
    const duplicated = cupones.some(c => normalizeCouponCode(c.codigo) === cleanCode && c.id !== editingId);
    if (duplicated) {
      toast.warning(`Ya existe un cupón con el código ${cleanCode}.`);
      return;
    }

    const existing = editingId ? cupones.find(c => c.id === editingId) : undefined;
    const payload: CuponDescuento = {
      id: existing ? existing.id : ensureValidUuid(),
      codigo: cleanCode,
      tipo,
      valor,
      minimo_compra: Math.max(0, Number(minCompra) || 0),
      usos_maximos: maxUsos > 0 ? Math.round(maxUsos) : null,
      usos_actuales: existing?.usos_actuales ?? 0,
      fecha_expiracion: fechaExpiracion.trim() || null,
      activo,
      notas: descripcion.trim() || undefined,
      created_at: existing?.created_at || new Date().toISOString(),
    };

    await onSaveCupon(payload);
    setShowModal(false);
    toast.success(`Cupón ${cleanCode} ${editingId ? 'actualizado' : 'creado'} correctamente.`);
  };

  const handleToggleActivo = async (c: CuponDescuento, next: boolean) => {
    await onSaveCupon({ ...c, activo: next });
    toast.info(`Cupón ${c.codigo} ${next ? 'activado' : 'pausado'}.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
        <WjgStatCard label="Total Cupones" value={stats.total} accentColor="#38bdf8" icon={<Tag size={15} />} />
        <WjgStatCard label="Cupones Activos" value={stats.activos} accentColor="#34d399" />
        <WjgStatCard label="Usos Acumulados" value={stats.totalUsos} accentColor="#a855f7" />
      </div>

      <div className="glass-card" style={{ margin: 0, padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Códigos Promocionales &amp; Cupones ({filtered.length})
            </h3>
            <WjgButton variant="save" size="sm" leftIcon={<Plus size={14} />} onClick={openCreateModal}>
              Nuevo Cupón
            </WjgButton>
          </div>
          <WjgSearchInput
            compact
            placeholder="Buscar código o campaña..."
            value={searchQuery}
            onChange={setSearchQuery}
            style={{ width: '240px' }}
          />
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: '26px', textAlign: 'center', color: 'var(--text-subtle)', fontSize: '0.84rem' }}>
            No hay cupones registrados aún. Crea tu primer código promocional para usarlo en POS Express y Cotizaciones.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {filtered.map(c => (
              <div
                key={c.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'rgba(148, 163, 184, 0.06)',
                  border: c.activo ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Tag size={14} color="#38bdf8" />
                    <span style={{ fontWeight: 900, fontSize: '0.96rem', letterSpacing: '0.5px', color: 'var(--text-main)' }}>
                      {c.codigo}
                    </span>
                  </div>
                  <WjgBadge variant={c.activo ? 'success' : 'neutral'}>
                    {c.activo ? 'Activo' : 'Inactivo'}
                  </WjgBadge>
                </div>

                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#34d399' }}>
                  {c.tipo === 'porcentaje' ? `${c.valor}% de descuento` : `$${Number(c.valor).toLocaleString('es-CO')} COP de descuento`}
                </div>

                {c.notas && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{c.notas}</div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                  <span>Usos: {c.usos_actuales}{c.usos_maximos ? ` / ${c.usos_maximos}` : ' (ilimitado)'}</span>
                  {c.minimo_compra > 0 && <span>· Mín: ${c.minimo_compra.toLocaleString('es-CO')}</span>}
                  {c.fecha_expiracion && <span>· Vence: {c.fecha_expiracion.slice(0, 10)}</span>}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginTop: '4px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                  <WjgSwitch
                    checked={c.activo}
                    onChange={val => handleToggleActivo(c, val)}
                    label={c.activo ? 'Habilitado' : 'Pausado'}
                  />
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <WjgButton size="sm" variant="secondary" leftIcon={<Edit3 size={13} />} onClick={() => openEditModal(c)}>
                      Editar
                    </WjgButton>
                    <WjgButton size="sm" variant="danger" leftIcon={<Trash2 size={13} />} onClick={() => setConfirmDelete(c)}>
                      Eliminar
                    </WjgButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Crear / Editar Cupón */}
      <WjgModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? `Editar Cupón ${codigo}` : 'Nuevo Código Promocional'}
        maxWidth="460px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
            <WjgButton variant="secondary" onClick={() => setShowModal(false)}>Cancelar</WjgButton>
            <WjgButton variant="save" onClick={handleSubmit}>Guardar Cupón</WjgButton>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label className="form-label">Código del Cupón *</label>
            <WjgTextInput
              value={codigo}
              onChange={v => setCodigo(normalizeCouponCode(v))}
              placeholder="Ej. WJG10 o PROMOCLIENTE"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label className="form-label">Tipo de Descuento</label>
              <WjgSelect
                value={tipo}
                onChange={v => setTipo(v as TipoCupon)}
                options={[
                  { value: 'porcentaje', label: 'Porcentaje (%)' },
                  { value: 'monto_fijo', label: 'Monto Fijo ($ COP)' },
                ]}
              />
            </div>
            <div>
              <label className="form-label">{tipo === 'porcentaje' ? 'Porcentaje (%)' : 'Descuento ($ COP)'}</label>
              <WjgNumberInput
                value={valor}
                onChange={setValor}
                min={1}
                max={tipo === 'porcentaje' ? 100 : undefined}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label className="form-label">Compra Mínima ($ COP)</label>
              <WjgNumberInput value={minCompra} onChange={setMinCompra} min={0} />
            </div>
            <div>
              <label className="form-label">Límite Usos (0 = ∞)</label>
              <WjgNumberInput value={maxUsos} onChange={setMaxUsos} min={0} />
            </div>
          </div>

          <div>
            <label className="form-label">Fecha de Expiración (opcional)</label>
            <input
              type="date"
              className="form-input"
              value={fechaExpiracion}
              onChange={e => setFechaExpiracion(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">Descripción / Campaña</label>
            <WjgTextInput
              value={descripcion}
              onChange={setDescripcion}
              placeholder="Ej. Descuento clientes VIP o feria 3D"
            />
          </div>

          <WjgSwitch checked={activo} onChange={setActivo} label="Cupón activo inmediatamente" />
        </div>
      </WjgModal>

      <WjgConfirmModal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (confirmDelete) {
            await onDeleteCupon(confirmDelete.id);
            toast.success(`Cupón ${confirmDelete.codigo} eliminado.`);
            setConfirmDelete(null);
          }
        }}
        title="Eliminar Cupón"
        message={`¿Seguro que deseas eliminar permanentemente el cupón "${confirmDelete?.codigo}"? Esta acción lo borrará también de Supabase.`}
        confirmText="Eliminar"
        variant="danger"
      />
    </div>
  );
};
