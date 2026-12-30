import React, { useRef, useState } from 'react';
import { 
  Sparkles, 
  Box, 
  Info, 
  Camera, 
  Image as ImageIcon,
  Eye, 
  Check, 
  Trash2,
  Search,
  ExternalLink
} from 'lucide-react';
import { getQuickSearchUrls } from '../../../services/platformUtils';
import { WjgButton, WjgNumberInput } from '../../../components/ui';

interface CotizadorDimensionsCardProps {
  altoMm: number;
  setAltoMm: (val: number | ((prev: number) => number)) => void;
  anchoMm: number;
  setAnchoMm: (val: number | ((prev: number) => number)) => void;
  profundidadMm: number;
  setProfundidadMm: (val: number | ((prev: number) => number)) => void;
  esParcial: boolean;
  tarifaAplicada: { altura_cm: number; precio_sugerido: number } | null;
  precioFijadoTarifa: boolean;
  precioUnitarioManual: number;
  onOpenTarifario: () => void;
  onQuitarTarifa: () => void;
  onOpenSTLViewer?: () => void;
  imagenUrl: string;
  tipoOrigenImagen: 'archivo' | 'stl' | null;
  isOptimizingImage: boolean;
  showImagePreviewModal: boolean;
  setShowImagePreviewModal: (val: boolean) => void;
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleImageFile: (file: File) => void;
  handleRemoverImagen: () => void;
  nombreItem: string;
}

export const CotizadorDimensionsCard: React.FC<CotizadorDimensionsCardProps> = ({
  altoMm,
  setAltoMm,
  anchoMm,
  setAnchoMm,
  profundidadMm,
  setProfundidadMm,
  esParcial,
  tarifaAplicada,
  precioFijadoTarifa,
  precioUnitarioManual,
  onOpenTarifario,
  onQuitarTarifa,
  onOpenSTLViewer,
  imagenUrl,
  tipoOrigenImagen,
  showImagePreviewModal,
  setShowImagePreviewModal,
  handleImageUpload,
  handleImageFile,
  handleRemoverImagen,
  nombreItem
}) => {
  const [unidadMedida, setUnidadMedida] = useState<'mm' | 'cm'>('mm');
  const [showBuscadorPlataformas, setShowBuscadorPlataformas] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const quickSearchUrls = getQuickSearchUrls(nombreItem);

  return (
    <div style={{ background: 'var(--bg-elevated)', padding: '14px', borderRadius: '12px', marginBottom: '16px', border: '1px solid var(--border-subtle)' }}>
      {/* Encabezado de Dimensiones */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
        <label className="form-label" style={{ margin: 0, fontWeight: 700 }}>
          Dimensiones de la Pieza (Milímetros) {esParcial && <span style={{ color: 'var(--wjg-tone-warning-text)', fontWeight: 500 }}>(Opcional / Por definir)</span>}
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<Sparkles size={13} color="var(--brand-cyan)" />}
            onClick={onOpenTarifario}
            style={{ fontSize: '0.75rem', padding: '4px 10px', minHeight: '34px', borderColor: 'var(--wjg-tone-cyan-border)' }}
            title="Elegir una altura estándar del tarifario"
          >
            {tarifaAplicada ? `Tarifa ${tarifaAplicada.altura_cm}cm` : 'Tarifas por Tamaño'}
          </WjgButton>

          {onOpenSTLViewer && (
            <WjgButton
              type="button"
              variant="cyan"
              size="sm"
              leftIcon={<Box size={13} />}
              onClick={onOpenSTLViewer}
              style={{ fontSize: '0.75rem', padding: '4px 10px', minHeight: '34px' }}
              title="Abrir visor 3D para subir y medir archivo STL"
            >
              📐 Medir con Visor STL 3D
            </WjgButton>
          )}
          <span style={{ fontSize: '0.72rem', color: 'var(--brand-cyan)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Info size={13} />
            Estándar Slicer 3D
          </span>
        </div>
      </div>

      {/* Guía Explicativa de Orientación de Ejes */}
      <div style={{
        background: 'var(--wjg-tone-cyan-bg)',
        border: '1px solid var(--wjg-tone-cyan-border)',
        borderRadius: '8px',
        padding: '8px 12px',
        fontSize: '0.78rem',
        color: 'var(--text-muted)',
        marginBottom: '12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ color: 'var(--brand-cyan)', fontWeight: 700 }}>🧭 Ejes:</span>
          <span><strong>Z</strong> = Altura ↕️</span>
          <span>•</span>
          <span><strong>X</strong> = Ancho ↔️</span>
          <span>•</span>
          <span><strong>Y</strong> = Fondo ↗️</span>
        </div>

        {/* Switcher de unidad de medida */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--bg-surface)', padding: '2px 4px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginRight: '2px' }}>Unidad:</span>
          <WjgButton
            type="button"
            variant={unidadMedida === 'mm' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '2px 8px', fontSize: '0.7rem', minHeight: '28px' }}
            onClick={() => setUnidadMedida('mm')}
          >
            mm
          </WjgButton>
          <WjgButton
            type="button"
            variant={unidadMedida === 'cm' ? 'cyan' : 'secondary'}
            size="sm"
            style={{ padding: '2px 8px', fontSize: '0.7rem', minHeight: '28px' }}
            onClick={() => setUnidadMedida('cm')}
          >
            cm
          </WjgButton>
        </div>
      </div>

      <div className="dimensions-grid">
        {/* Eje Z - Altura / Vertical */}
        <div style={{ minWidth: 0 }}>
          <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ color: 'var(--brand-cyan)', fontWeight: 800 }}>Z</span> — Altura (Vertical)
          </label>
          <WjgNumberInput
            compact
            value={unidadMedida === 'cm' ? Number((altoMm / 10).toFixed(2)) : altoMm}
            onChange={val => setAltoMm(Math.max(0, unidadMedida === 'cm' ? Number((val * 10).toFixed(1)) : val))}
            baseValue={0}
            min={0}
            step="any"
            unit={unidadMedida}
            title="Alto vertical en Z"
            placeholder="0"
          />
          <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', display: 'block', marginTop: '3px' }}>
            ↕️ {unidadMedida === 'cm' ? `${altoMm} mm` : `${(altoMm / 10).toFixed(1)} cm`}
          </span>
        </div>

        {/* Eje X - Ancho / Horizontal */}
        <div style={{ minWidth: 0 }}>
          <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ color: 'var(--brand-blue)', fontWeight: 800 }}>X</span> — Ancho (Horizontal)
          </label>
          <WjgNumberInput
            compact
            value={unidadMedida === 'cm' ? Number((anchoMm / 10).toFixed(2)) : anchoMm}
            onChange={val => setAnchoMm(Math.max(0, unidadMedida === 'cm' ? Number((val * 10).toFixed(1)) : val))}
            baseValue={0}
            min={0}
            step="any"
            unit={unidadMedida}
            title="Ancho horizontal en X"
            placeholder="0"
          />
          <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', display: 'block', marginTop: '3px' }}>
            ↔️ {unidadMedida === 'cm' ? `${anchoMm} mm` : `${(anchoMm / 10).toFixed(1)} cm`}
          </span>
        </div>

        {/* Eje Y - Profundidad / Fondo */}
        <div style={{ minWidth: 0 }}>
          <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ color: 'var(--brand-purple)', fontWeight: 800 }}>Y</span> — Fondo (Profundidad)
          </label>
          <WjgNumberInput
            compact
            value={unidadMedida === 'cm' ? Number((profundidadMm / 10).toFixed(2)) : profundidadMm}
            onChange={val => setProfundidadMm(Math.max(0, unidadMedida === 'cm' ? Number((val * 10).toFixed(1)) : val))}
            baseValue={0}
            min={0}
            step="any"
            unit={unidadMedida}
            title="Profundidad en Y"
            placeholder="0"
          />
          <span style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', display: 'block', marginTop: '3px' }}>
            ↗️ {unidadMedida === 'cm' ? `${profundidadMm} mm` : `${(profundidadMm / 10).toFixed(1)} cm`}
          </span>
        </div>
      </div>

      {/* Advertencia si las medidas en mm son muy pequeñas */}
      {unidadMedida === 'mm' && (altoMm <= 10 && altoMm > 0) && (
        <div style={{
          background: 'var(--wjg-tone-warning-bg)',
          border: '1px solid var(--wjg-tone-warning-border)',
          borderRadius: '8px',
          padding: '8px 12px',
          fontSize: '0.74rem',
          color: 'var(--wjg-tone-warning-text)',
          marginTop: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap'
        }}>
          <span>
            💡 <strong>¿Medidas en centímetros?</strong> Ingresaste {altoMm} mm ({Number((altoMm / 10).toFixed(1))} cm). Si la pieza mide {altoMm} cm ({altoMm * 10} mm):
          </span>
          <WjgButton
            type="button"
            variant="cyan"
            size="sm"
            style={{ padding: '3px 8px', fontSize: '0.72rem', minHeight: '30px' }}
            onClick={() => {
              setAltoMm(prev => prev * 10);
              setAnchoMm(prev => prev * 10);
              setProfundidadMm(prev => prev * 10);
            }}
          >
            Convertir cm → mm (×10)
          </WjgButton>
        </div>
      )}

      {/* Banner de Precio Fijado por Tarifario */}
      {precioFijadoTarifa && tarifaAplicada && (
        <div style={{
          background: 'var(--wjg-tone-cyan-bg)',
          border: '1px solid var(--wjg-tone-cyan-border)',
          borderRadius: '10px',
          padding: '12px 14px',
          marginTop: '12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              background: 'var(--wjg-tone-info-bg)',
              borderRadius: '8px',
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Sparkles size={18} color="var(--brand-cyan)" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                🏷️ Precio Fijado por Tarifario: <span style={{ color: 'var(--brand-cyan)' }}>${precioUnitarioManual.toLocaleString('es-CO')} COP</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Aplicado para figura de {tarifaAplicada.altura_cm} cm. El margen se ajusta en base a los costos reales del taller.
              </div>
            </div>
          </div>

          <WjgButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={onQuitarTarifa}
            style={{ fontSize: '0.75rem', padding: '5px 10px' }}
            title="Volver al cálculo dinámico por costo de resina + horas + margen %"
          >
            Volver a Margen Calculado
          </WjgButton>
        </div>
      )}

      {/* Sección de Imagen de Referencia / Foto */}
      <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <label className="form-label" style={{ margin: 0 }}>
            📸 Imagen de Referencia de la Pieza (Opcional)
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <WjgButton
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Search size={12} />}
              onClick={() => setShowBuscadorPlataformas(prev => !prev)}
              style={{ fontSize: '0.72rem', padding: '2px 8px', minHeight: '30px' }}
            >
              {showBuscadorPlataformas ? 'Ocultar Buscadores' : 'Buscar STL Online'}
            </WjgButton>
          </div>
        </div>

        {/* Buscadores de modelos 3D */}
        {showBuscadorPlataformas && (
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            padding: '8px 12px',
            marginBottom: '10px',
            fontSize: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap'
          }}>
            <span style={{ color: 'var(--text-muted)' }}>Buscar "{nombreItem}" en:</span>
            {quickSearchUrls.map(item => (
              <a
                key={item.name}
                href={item.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 9px',
                  borderRadius: '8px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-main)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  textDecoration: 'none'
                }}
              >
                <span>{item.name}</span>
                <ExternalLink size={10} />
              </a>
            ))}
          </div>
        )}

        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          style={{ display: 'none' }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleImageUpload}
          style={{ display: 'none' }}
        />

        {!imagenUrl ? (
          <div 
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleImageFile(e.dataTransfer.files[0]);
              }
            }}
            style={{
              border: '2px dashed var(--border-subtle)',
              borderRadius: '10px',
              padding: '16px',
              textAlign: 'center',
              background: 'var(--bg-surface)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <WjgButton
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<ImageIcon size={15} />}
                onClick={() => galleryInputRef.current?.click()}
                style={{ padding: '8px 14px' }}
              >
                Galería / Archivo Existente
              </WjgButton>

              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Camera size={15} />}
                onClick={() => cameraInputRef.current?.click()}
                style={{ padding: '8px 14px', borderColor: 'var(--wjg-tone-cyan-border)' }}
              >
                Tomar Foto (Cámara)
              </WjgButton>

              {onOpenSTLViewer && (
                <WjgButton
                  type="button"
                  variant="cyan"
                  size="sm"
                  leftIcon={<Box size={15} />}
                  style={{ padding: '8px 14px' }}
                  onClick={onOpenSTLViewer}
                  title="Abrir Visor 3D para cargar STL y tomar captura"
                >
                  Tomar Captura de STL 3D
                </WjgButton>
              )}
            </div>

            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Arrastra una foto aquí o abre el visor STL para rotar y capturar el modelo 3D
            </div>
          </div>
        ) : (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            padding: '12px 14px',
            background: 'var(--wjg-tone-cyan-bg)',
            border: '1px solid var(--wjg-tone-cyan-border)',
            borderRadius: '10px',
            flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div 
                style={{ position: 'relative', cursor: 'pointer' }}
                onClick={() => setShowImagePreviewModal(true)}
                title="Clic para ver en tamaño completo"
              >
                <img 
                  src={imagenUrl} 
                  alt="Previsualización pieza" 
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '8px',
                    objectFit: 'cover',
                    border: '2px solid var(--wjg-tone-cyan-border)',
                    background: 'var(--bg-surface)'
                  }} 
                />
                <div style={{
                  position: 'absolute',
                  bottom: '2px',
                  right: '2px',
                  background: 'rgba(0,0,0,0.7)',
                  borderRadius: '4px',
                  padding: '2px',
                  display: 'flex'
                }}>
                  <Eye size={12} color="#fff" />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: tipoOrigenImagen === 'stl' ? 'var(--wjg-tone-cyan-bg)' : 'var(--wjg-tone-info-bg)',
                    color: tipoOrigenImagen === 'stl' ? 'var(--wjg-tone-cyan-text)' : 'var(--wjg-tone-info-text)',
                    border: `1px solid ${tipoOrigenImagen === 'stl' ? 'var(--wjg-tone-cyan-border)' : 'var(--wjg-tone-info-border)'}`
                  }}>
                    {tipoOrigenImagen === 'stl' ? '📸 Captura STL 3D' : '📷 Foto de Referencia'}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--accent-success)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Check size={12} />
                    Lista para PDF
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', fontWeight: 500 }}>
                  {nombreItem || 'Pieza'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Aparecerá en el PDF y en la orden de taller
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Eye size={14} />}
                onClick={() => setShowImagePreviewModal(true)}
                title="Ver imagen en grande"
              >
                Ver
              </WjgButton>

              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => galleryInputRef.current?.click()}
              >
                Cambiar (Galería)
              </WjgButton>

              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => cameraInputRef.current?.click()}
                title="Tomar nueva foto con la cámara"
                aria-label="Tomar nueva foto con la cámara"
              >
                <Camera size={14} />
              </WjgButton>

              {onOpenSTLViewer && (
                <WjgButton
                  type="button"
                  variant="cyan"
                  size="sm"
                  leftIcon={<Box size={14} />}
                  onClick={onOpenSTLViewer}
                  title="Abrir Visor STL para recapturar el 3D"
                >
                  Visor STL
                </WjgButton>
              )}

              <WjgButton
                type="button"
                variant="danger"
                size="sm"
                onClick={handleRemoverImagen}
                title="Quitar foto"
                aria-label="Quitar foto"
              >
                <Trash2 size={14} />
              </WjgButton>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Previsualización de Imagen */}
      {showImagePreviewModal && imagenUrl && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(5px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setShowImagePreviewModal(false)}
        >
          <div 
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              background: 'var(--bg-surface)',
              border: '1px solid var(--wjg-tone-cyan-border)',
              borderRadius: '12px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.9rem' }}>
                📸 Imagen de Referencia • {nombreItem}
              </span>
              <WjgButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowImagePreviewModal(false)}
                style={{ padding: '2px 10px' }}
              >
                ✕ Cerrar
              </WjgButton>
            </div>
            <img 
              src={imagenUrl} 
              alt={nombreItem} 
              style={{
                maxWidth: '80vw',
                maxHeight: '75vh',
                objectFit: 'contain',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)'
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
