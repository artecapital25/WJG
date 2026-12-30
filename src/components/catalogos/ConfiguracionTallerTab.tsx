import React, { useState, useEffect } from 'react';
import { WjgButton, WjgNumberInput, WjgSelect, WjgSwitch, WjgTextArea, WjgTextInput, toast } from '../ui';
import { Save, Database, Cloud, CheckCircle2, Zap, Scale, FileText } from 'lucide-react';
import type { Maquina, ConfiguracionTaller } from '../../types';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import { requestScrollToPageTop } from '../../utils/scrollHelper';
import { LegalDocumentsModal, LegalDocTab } from '../../features/legal';
import type { ConfirmActionRequest } from './catalogosTypes';

interface ConfiguracionTallerTabProps {
  config: ConfiguracionTaller;
  maquinas: Maquina[];
  onUpdateConfig: (cfg: ConfiguracionTaller) => void;
  onUpdateMaquinas: (m: Maquina[]) => void;
  onOpenBackup?: () => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export const ConfiguracionTallerTab: React.FC<ConfiguracionTallerTabProps> = ({
  config,
  maquinas,
  onUpdateConfig,
  onUpdateMaquinas,
  onOpenBackup,
  onRequestConfirm
}) => {
  // Estados de Configuración
  const [tarifaKwh, setTarifaKwh] = useState(config.tarifa_kwh);
  const [margenMerma, setMargenMerma] = useState(config.margen_merma_resina);
  const [margenMermaFdm, setMargenMermaFdm] = useState(config.margen_merma_fdm ?? 1.15);
  const [tasaFalloSlaPct, setTasaFalloSlaPct] = useState(config.tasa_fallo_sla_pct ?? 8);
  const [tasaFalloFdmPct, setTasaFalloFdmPct] = useState(config.tasa_fallo_fdm_pct ?? 5);
  const [gastosFijosMensuales, setGastosFijosMensuales] = useState(config.gastos_fijos_mensuales ?? 0);
  const [horasFacturablesMes, setHorasFacturablesMes] = useState(config.horas_facturables_mes ?? 160);
  const [consumiblesSlaPorImpresion, setConsumiblesSlaPorImpresion] = useState(config.consumibles_sla_por_impresion ?? 0);
  const [precioMinimoTrabajo, setPrecioMinimoTrabajo] = useState(config.precio_minimo_trabajo ?? 15000);
  const [comisionPasarelaDefaultPct, setComisionPasarelaDefaultPct] = useState(config.comision_pasarela_default_pct ?? 0);
  const [modoMargenDefault, setModoMargenDefault] = useState<'margen_bruto' | 'markup'>(config.modo_margen_default || 'margen_bruto');
  const [pisoMargenAlertaPct, setPisoMargenAlertaPct] = useState(config.piso_margen_alerta_pct ?? 20);
  const [nequi, setNequi] = useState(config.nequi);
  const [breB, setBreB] = useState(config.bre_b || '0090778625');
  const [instagram, setInstagram] = useState(config.instagram);
  const [telefonoContacto, setTelefonoContacto] = useState(config.telefono_contacto || '3202796115');
  const [correoTaller, setCorreoTaller] = useState(config.correo || 'wjgeeks3d@gmail.com');
  const [titularCuenta, setTitularCuenta] = useState(config.titular_cuenta || 'WJGEEKS 3D PRO');
  const [razonSocial, setRazonSocial] = useState(config.razon_social || config.titular_cuenta || 'WJGEEKS 3D PRO');
  const [nitCc, setNitCc] = useState(config.nit_cc || '');
  const [regimenTributario, setRegimenTributario] = useState(config.regimen_tributario || 'Régimen Simple / No Responsable de IVA');
  const [ciudadLegal, setCiudadLegal] = useState(config.ciudad || 'Bogotá D.C., Colombia');
  const [direccionNotif, setDireccionNotif] = useState(config.direccion_notificaciones || '');
  const [correoHabeasData, setCorreoHabeasData] = useState(config.correo_habeas_data || config.correo || 'wjgeeks3d@gmail.com');
  const [sitioWebLegal, setSitioWebLegal] = useState(config.sitio_web || '');
  const [diasGarantiaFabrica, setDiasGarantiaFabrica] = useState(config.dias_garantia_fabrica ?? 15);
  const [diasValidezCotizacion, setDiasValidezCotizacion] = useState(config.dias_validez_cotizacion ?? 15);
  const [notasLegalesAdicionales, setNotasLegalesAdicionales] = useState(config.notas_legales_adicionales || '');
  const [posDescuentoStockDefault, setPosDescuentoStockDefault] = useState<'inmediato' | 'parcial_al_liquidar' | 'ninguno'>(
    config.pos_descuento_stock_default || 'inmediato'
  );
  const [posBloquearSinDescuento, setPosBloquearSinDescuento] = useState(Boolean(config.pos_bloquear_sin_descuento));
  const [otReglaAnticipo50, setOtReglaAnticipo50] = useState<'flexible' | 'estricto'>(
    config.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible'
  );
  const [legalPreviewModal, setLegalPreviewModal] = useState<LegalDocTab | null>(null);

  useEffect(() => {
    setTelefonoContacto(config.telefono_contacto || '3202796115');
    setCorreoTaller(config.correo || 'wjgeeks3d@gmail.com');
    setTitularCuenta(config.titular_cuenta || 'WJGEEKS 3D PRO');
    setRazonSocial(config.razon_social || config.titular_cuenta || 'WJGEEKS 3D PRO');
    setNitCc(config.nit_cc || '');
    setRegimenTributario(config.regimen_tributario || 'Régimen Simple / No Responsable de IVA');
    setCiudadLegal(config.ciudad || 'Bogotá D.C., Colombia');
    setDireccionNotif(config.direccion_notificaciones || '');
    setCorreoHabeasData(config.correo_habeas_data || config.correo || 'wjgeeks3d@gmail.com');
    setSitioWebLegal(config.sitio_web || '');
    setDiasGarantiaFabrica(config.dias_garantia_fabrica ?? 15);
    setDiasValidezCotizacion(config.dias_validez_cotizacion ?? 15);
    setNotasLegalesAdicionales(config.notas_legales_adicionales || '');
    setPosDescuentoStockDefault(config.pos_descuento_stock_default || 'inmediato');
    setPosBloquearSinDescuento(Boolean(config.pos_bloquear_sin_descuento));
    setOtReglaAnticipo50(config.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible');
  }, [config]);

  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [isCloudLoading, setIsCloudLoading] = useState(false);

  const handleTestCloud = async () => {
    setIsCloudLoading(true);
    const res = await CloudSyncService.checkConnection();
    setCloudStatus(res.message);
    setIsCloudLoading(false);
  };

  const handleSeedCloud = () => {
    onRequestConfirm({
      title: 'Subir Datos Maestros a Supabase',
      message: '¿Deseas subir todos los datos maestros del Excel (resinas, insumos, clientes, maquinaria) a tu base de datos Supabase en la nube?',
      confirmText: 'Subir a la Nube',
      variant: 'warning',
      onConfirm: async () => {
        setIsCloudLoading(true);
        const res = await CloudSyncService.seedInitialData();
        setCloudStatus(res.message);
        setIsCloudLoading(false);
      }
    });
  };

  // -----------------------------------------------------------------
  // HANDLERS RESINAS


  // -----------------------------------------------------------------
  // GUARDAR CONFIGURACIÓN
  // -----------------------------------------------------------------
  const handleGuardarConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ConfiguracionTaller = {
      ...config,
      tarifa_kwh: Number(tarifaKwh),
      margen_merma_resina: Number(margenMerma),
      margen_merma_fdm: Number(margenMermaFdm) || 1.15,
      tasa_fallo_sla_pct: Math.max(0, Number(tasaFalloSlaPct) || 0),
      tasa_fallo_fdm_pct: Math.max(0, Number(tasaFalloFdmPct) || 0),
      gastos_fijos_mensuales: Math.max(0, Number(gastosFijosMensuales) || 0),
      horas_facturables_mes: Math.max(1, Number(horasFacturablesMes) || 160),
      consumibles_sla_por_impresion: Math.max(0, Number(consumiblesSlaPorImpresion) || 0),
      precio_minimo_trabajo: Math.max(0, Number(precioMinimoTrabajo) || 0),
      comision_pasarela_default_pct: Math.max(0, Number(comisionPasarelaDefaultPct) || 0),
      modo_margen_default: modoMargenDefault,
      piso_margen_alerta_pct: Math.max(0, Number(pisoMargenAlertaPct) || 20),
      nequi,
      bre_b: breB,
      instagram,
      telefono_contacto: telefonoContacto.trim() || config.telefono_contacto,
      correo: correoTaller.trim() || config.correo,
      titular_cuenta: titularCuenta.trim() || razonSocial.trim() || config.titular_cuenta,
      razon_social: razonSocial.trim() || titularCuenta.trim() || 'WJGEEKS 3D PRO',
      nit_cc: nitCc.trim(),
      regimen_tributario: regimenTributario.trim() || 'Régimen Simple / No Responsable de IVA',
      ciudad: ciudadLegal.trim() || 'Bogotá D.C., Colombia',
      direccion_notificaciones: direccionNotif.trim(),
      correo_habeas_data: correoHabeasData.trim() || correoTaller.trim() || 'wjgeeks3d@gmail.com',
      sitio_web: sitioWebLegal.trim(),
      dias_garantia_fabrica: Math.max(1, Math.round(Number(diasGarantiaFabrica) || 15)),
      dias_validez_cotizacion: Math.max(1, Math.round(Number(diasValidezCotizacion) || 15)),
      notas_legales_adicionales: notasLegalesAdicionales.trim(),
      pos_descuento_stock_default: posDescuentoStockDefault,
      pos_bloquear_sin_descuento: posBloquearSinDescuento,
      ot_regla_anticipo_50: otReglaAnticipo50
    };
    onUpdateConfig(updated);
    
    // Recalcular en cascada las tarifas de maquinaria ante el cambio de tarifa eléctrica
    const newTarifa = Number(tarifaKwh) || 834.0;
    if (maquinas && maquinas.length > 0) {
      const updatedMaquinas = maquinas.map(m => {
        const consumo = typeof m.consumo_kwh === 'number' && m.consumo_kwh > 0 ? m.consumo_kwh : 0.05;
        const costo_energia_min = (consumo * newTarifa) / 60;
        const repuestos = Array.isArray(m.repuestos) ? m.repuestos : [];
        const costo_repuestos_min = repuestos
          .filter(r => r.activo !== false)
          .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);
        
        let costo_total_min = costo_energia_min + costo_repuestos_min;
        if (costo_repuestos_min === 0 && typeof m.costo_minuto === 'number' && m.costo_minuto > 0) {
          costo_total_min = m.costo_minuto;
        }

        return {
          ...m,
          costo_minuto_energia: Number(costo_energia_min.toFixed(4)),
          costo_minuto_repuestos: Number(costo_repuestos_min.toFixed(4)),
          costo_minuto: Number(costo_total_min.toFixed(4)),
          repuestos
        };
      });
      onUpdateMaquinas(updatedMaquinas);
    }

    toast.success('Configuración guardada y tarifas de maquinaria actualizadas en cascada');
    requestScrollToPageTop('smooth');
  };

  return (
    <>
      {/* VISTA 7: CONFIGURACIÓN DE TALLER & BANCOS */}
      {(
        <div className="glass-card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: '14px' }}>Parámetros de Taller y Medios de Pago</h3>
          <form onSubmit={handleGuardarConfig}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tarifa de Energía Eléctrica (COP / kWh)</span>
                  <span style={{ fontSize: '0.72rem', color: '#38bdf8' }}>⚡ Actualiza toda la maquinaria</span>
                </label>
                <WjgNumberInput
                  value={tarifaKwh}
                  onChange={setTarifaKwh}
                  baseValue={0}
                  min={0}
                  title="Costo de la energía del taller (ej. $834 COP/kWh)"
                  required
                />
              </div>

              <div className="form-group">
                <WjgNumberInput
                  label="Factor de Merma / Soportes de Resina"
                  value={margenMerma}
                  onChange={setMargenMerma}
                  baseValue={1.4}
                  min={1}
                  step={0.05}
                  title="1.4 equivale al 40% de merma"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Número Nequi</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={nequi}
                  onChange={e => setNequi(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#06b6d4', fontWeight: 800 }}>
                  🔑 Llave Bre-B Oficial (Identificador Único Interoperable)
                </label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={breB}
                  onChange={e => setBreB(e.target.value)}
                  placeholder="0090778625"
                  style={{ borderColor: 'rgba(6, 182, 212, 0.4)', fontWeight: 700 }}
                />
                <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                  Sistema nacional de pagos inmediatos interoperable. Reemplaza transferencias tradicionales.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Instagram Oficial</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={instagram}
                  onChange={e => setInstagram(e.target.value)}
                />
              </div>
            </div>

            {/* Parámetros Avanzados Cotizador 2.0 */}
            <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <h4 style={{ fontSize: '0.92rem', color: '#38bdf8', marginBottom: '12px', fontWeight: 700 }}>
                Parámetros Cotizador 2.0 (Merma, Riesgo, Overhead y Margen Default)
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                <div className="form-group">
                  <WjgNumberInput
                    label="Factor Merma Filamento FDM (ej: 1.15 = +15%)"
                    value={margenMermaFdm}
                    onChange={setMargenMermaFdm}
                    baseValue={1.15}
                    min={1}
                    step={0.01}
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Tasa Fallo / Reimpresión SLA (%)"
                    value={tasaFalloSlaPct}
                    onChange={setTasaFalloSlaPct}
                    baseValue={0}
                    min={0}
                    placeholder="8"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Tasa Fallo / Reimpresión FDM (%)"
                    value={tasaFalloFdmPct}
                    onChange={setTasaFalloFdmPct}
                    baseValue={0}
                    min={0}
                    placeholder="5"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Gastos Fijos / Overhead Mensual (COP)"
                    value={gastosFijosMensuales}
                    onChange={setGastosFijosMensuales}
                    baseValue={0}
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Horas Facturables por Mes"
                    value={horasFacturablesMes}
                    onChange={setHorasFacturablesMes}
                    baseValue={160}
                    min={1}
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Consumibles SLA Base por Impresión (COP)"
                    value={consumiblesSlaPorImpresion}
                    onChange={setConsumiblesSlaPorImpresion}
                    baseValue={0}
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Precio Mínimo por Trabajo (COP)"
                    value={precioMinimoTrabajo}
                    onChange={setPrecioMinimoTrabajo}
                    baseValue={0}
                    min={0}
                    placeholder="15000"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Comisión Pasarela Default (%)"
                    value={comisionPasarelaDefaultPct}
                    onChange={setComisionPasarelaDefaultPct}
                    baseValue={0}
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="form-group">
                  <WjgNumberInput
                    label="Piso de Alerta Margen Real (%)"
                    value={pisoMargenAlertaPct}
                    onChange={setPisoMargenAlertaPct}
                    baseValue={0}
                    min={0}
                    placeholder="20"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Modo de Margen por Defecto</label>
                  <WjgSelect
                    value={modoMargenDefault}
                    onChange={val => setModoMargenDefault(val === 'markup' ? 'markup' : 'margen_bruto')}
                    options={[
                      { value: 'margen_bruto', label: 'Margen Bruto sobre Venta: C / (1 - m)' },
                      { value: 'markup', label: 'Markup sobre Costo: C × (1 + m)' }
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Identidad Legal, Habeas Data (Ley 1581) y Garantías (Ley 1480) */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                <h4 style={{ fontSize: '0.94rem', color: '#38bdf8', margin: 0, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Scale size={16} />
                  <span>Identidad Legal, Habeas Data (Ley 1581) y Políticas Comerciales</span>
                </h4>
                <WjgButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileText size={14} />}
                  onClick={() => setLegalPreviewModal('privacidad')}
                >
                  Ver Políticas Publicadas
                </WjgButton>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 0, marginBottom: '12px' }}>
                Estos datos alimentan automáticamente tus PDFs (Cotizaciones y Cuentas de Cobro), correos transaccionales y el pie legal del Portal de Seguimiento del Cliente.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <WjgTextInput
                  label="Razón Social / Nombre Comercial"
                  value={razonSocial}
                  onChange={setRazonSocial}
                  placeholder="WJGEEKS 3D PRO"
                />
                <WjgTextInput
                  label="NIT o Cédula de Ciudadanía"
                  value={nitCc}
                  onChange={setNitCc}
                  placeholder="Ej. 901.234.567-8"
                />
                <WjgTextInput
                  label="Titular de Cuentas (Nequi / Bre-B)"
                  value={titularCuenta}
                  onChange={setTitularCuenta}
                  placeholder="WJGEEKS 3D PRO"
                />
                <WjgTextInput
                  label="Régimen Tributario"
                  value={regimenTributario}
                  onChange={setRegimenTributario}
                  placeholder="Régimen Simple / No Responsable de IVA"
                />
                <WjgTextInput
                  label="Ciudad y País"
                  value={ciudadLegal}
                  onChange={setCiudadLegal}
                  placeholder="Bogotá D.C., Colombia"
                />
                <WjgTextInput
                  label="Dirección de Notificaciones"
                  value={direccionNotif}
                  onChange={setDireccionNotif}
                  placeholder="Dirección física o taller (opcional)"
                />
                <WjgTextInput
                  label="WhatsApp Oficial de Atención"
                  value={telefonoContacto}
                  onChange={setTelefonoContacto}
                  placeholder="3202796115"
                />
                <WjgTextInput
                  label="Correo General del Taller"
                  value={correoTaller}
                  onChange={setCorreoTaller}
                  placeholder="wjgeeks3d@gmail.com"
                />
                <WjgTextInput
                  label="Correo Habeas Data / PQR (Ley 1581)"
                  value={correoHabeasData}
                  onChange={setCorreoHabeasData}
                  placeholder="wjgeeks3d@gmail.com"
                />
                <WjgTextInput
                  label="Sitio Web o Dominio Público"
                  value={sitioWebLegal}
                  onChange={setSitioWebLegal}
                  placeholder="https://wjgeeks3d.com (opcional)"
                />
                <WjgNumberInput
                  label="Días de Garantía de Fabricación"
                  value={diasGarantiaFabrica}
                  onChange={setDiasGarantiaFabrica}
                  min={1}
                  step={1}
                  unit="días"
                />
                <WjgNumberInput
                  label="Días de Validez de Cotización"
                  value={diasValidezCotizacion}
                  onChange={setDiasValidezCotizacion}
                  min={1}
                  step={1}
                  unit="días"
                />
              </div>

              <div style={{ marginTop: '12px' }}>
                <WjgTextArea
                  label="Notas Legales Adicionales (PDFs y Términos)"
                  value={notasLegalesAdicionales}
                  onChange={setNotasLegalesAdicionales}
                  rows={2}
                  placeholder="Ej. Condiciones especiales de envíos nacionales o tiempos en temporadas altas..."
                />
              </div>
            </div>

            {/* Reglas Operativas (POS Stock Automático & Anticipo 50% en Taller) */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <h4 style={{ fontSize: '0.94rem', color: '#38bdf8', margin: '0 0 6px 0', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={16} />
                <span>Reglas Operativas (POS Stock Automático &amp; Anticipo 50% en Taller)</span>
              </h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 0, marginBottom: '12px' }}>
                Controla el nivel de exigencia del inventario en vitrina POS y del anticipo del 50% antes de iniciar impresión 3D. Puedes operar flexible ahora y volverlo estricto más adelante.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Descuento Automático por Defecto en POS</label>
                  <WjgSelect
                    value={posDescuentoStockDefault}
                    onChange={val => setPosDescuentoStockDefault(val as 'inmediato' | 'parcial_al_liquidar' | 'ninguno')}
                    options={[
                      { value: 'inmediato', label: 'Descontar ahora (Inmediato)', subtitle: 'Recomendado: descuenta vitrina al registrar venta' },
                      { value: 'parcial_al_liquidar', label: 'Al liquidar 100% (Crédito)', subtitle: 'Reserva hasta pagar todo el saldo' },
                      { value: 'ninguno', label: 'Sin descuento automático', subtitle: 'Solo registro contable' }
                    ]}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Regla de Anticipo 50% al pasar a Imprimiendo</label>
                  <WjgSelect
                    value={otReglaAnticipo50}
                    onChange={val => setOtReglaAnticipo50(val === 'estricto' ? 'estricto' : 'flexible')}
                    options={[
                      { value: 'flexible', label: 'Flexible (Aviso preventivo sin bloqueo)', subtitle: 'Alerta si lleva menos del 50% pero permite avanzar' },
                      { value: 'estricto', label: 'Estricto (Bloquear sin 50% de anticipo)', subtitle: 'Norma exigente: impide imprimir sin 50% abonado' }
                    ]}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <WjgSwitch
                    checked={posBloquearSinDescuento}
                    onChange={setPosBloquearSinDescuento}
                    accentColor="#38bdf8"
                    label="Exigir siempre descuento de stock en POS"
                    description="Si está activo, oculta la opción 'Sin descuento automático' al vender productos de vitrina."
                  />
                </div>
              </div>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary">
                <Save size={16} />
                <span>Guardar Cambios</span>
              </button>

              {onOpenBackup && (
                <button 
                  type="button" 
                  className="btn btn-primary"
                  onClick={onOpenBackup}
                  style={{ background: 'linear-gradient(135deg, #0ea5e9, #10b981)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Cloud size={16} />
                  <span>Base de Datos Google Drive (3:00 AM) & Respaldos</span>
                </button>
              )}

              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => StorageService.exportBackup()}
              >
                <Database size={16} />
                <span>Exportar Copia de Seguridad JSON</span>
              </button>
            </div>
          </form>

          {/* TARJETA SUPABASE CLOUD & SINCRONIZACIÓN */}
          <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <Cloud size={20} color="var(--brand-cyan)" />
              <h4 style={{ fontSize: '1rem', margin: 0 }}>Base de Datos en la Nube (Supabase)</h4>
              <span className={`status-pill ${CloudSyncService.isAvailable() ? 'status-terminado' : 'status-curado'}`}>
                {CloudSyncService.isAvailable() ? 'Conectado a la Nube' : 'Modo Local / Offline'}
              </span>
            </div>
            
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Para que todo el equipo (vendedores, cotizadores e impresores) comparta la misma base de datos en tiempo real desde cualquier celular, vincula tu proyecto de Supabase.
            </p>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button 
                type="button" 
                className="btn btn-secondary btn-sm"
                onClick={handleTestCloud}
                disabled={isCloudLoading}
              >
                <CheckCircle2 size={14} />
                <span>Probar Conexión Supabase</span>
              </button>

              <button 
                type="button" 
                className="btn btn-cyan btn-sm"
                onClick={handleSeedCloud}
                disabled={isCloudLoading}
              >
                <Cloud size={14} />
                <span>Subir Datos del Excel a Supabase</span>
              </button>
            </div>

            {cloudStatus && (
              <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-subtle)', fontSize: '0.82rem', color: 'var(--brand-cyan)' }}>
                ℹ️ {cloudStatus}
              </div>
            )}
          </div>
        </div>
      )}

      <LegalDocumentsModal
        isOpen={Boolean(legalPreviewModal)}
        onClose={() => setLegalPreviewModal(null)}
        initialTab={legalPreviewModal || 'privacidad'}
        config={{
          ...config,
          telefono_contacto: telefonoContacto,
          correo: correoTaller,
          titular_cuenta: titularCuenta,
          razon_social: razonSocial,
          nit_cc: nitCc,
          regimen_tributario: regimenTributario,
          ciudad: ciudadLegal,
          direccion_notificaciones: direccionNotif,
          correo_habeas_data: correoHabeasData,
          sitio_web: sitioWebLegal,
          dias_garantia_fabrica: diasGarantiaFabrica,
          dias_validez_cotizacion: diasValidezCotizacion,
          notas_legales_adicionales: notasLegalesAdicionales
        }}
      />
    </>
  );
};
