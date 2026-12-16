import React, { useState } from 'react';
import { Kanban, Plus, Trash2, Clock, LayoutGrid, List, Radar, ShieldAlert, CreditCard, Handshake } from 'lucide-react';
import { EstadoOT, OrdenTrabajo } from '../../types';
import { WorkOrdersPipelineProps } from './types/workshop.types';
import { useTallerOrders } from './hooks/useTallerOrders';
import { ETAPAS } from './utils/workshopUtils';
import { OTQuickFilters } from './components/OTQuickFilters';
import { OTCardItem } from './components/OTCardItem';
import { OTKanbanColumn } from './components/OTKanbanColumn';
import { WorkshopProcessRadarView } from './components/WorkshopProcessRadarView';
import { OTStatusTransitionModal } from './components/OTStatusTransitionModal';
import { ModalProyectoRapido } from './components/ModalProyectoRapido';
import { ModalTrazabilidadSTL } from './components/ModalTrazabilidadSTL';
import { ModalDetalleCotizacionOT } from './components/ModalDetalleCotizacionOT';
import { ModalEditarEnlacesOT } from './components/ModalEditarEnlacesOT';
import { ModalConsumoRealOT } from './components/ModalConsumoRealOT';
import { ModalRegistrarPago } from '../../components/common/ModalRegistrarPago';
import { ModalEliminarOT } from '../../components/common/ModalEliminarOT';
import { WjgAlertBanner, WjgButton, WjgModal, WjgTextInput } from '../../components/ui';

export const WorkOrdersPipeline: React.FC<WorkOrdersPipelineProps> = (props) => {
  const taller = useTallerOrders(props);
  const [otParaConsumoReal, setOtParaConsumoReal] = useState<OrdenTrabajo | null>(null);

  return (
    <div style={{ paddingBottom: '70px' }}>
      {/* Encabezado */}
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <Kanban size={22} color="var(--brand-cyan)" />
            Taller & Órdenes de Trabajo (OT)
          </h2>
          <p className="section-subtitle">
            Flujo de manufactura 3D, proyectos directos por tarifario y trazabilidad STL (Germán ➔ Juan).
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Toggle Vista Lista / Kanban */}
          <div style={{
            display: 'flex',
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '8px',
            border: '1px solid var(--border-subtle)',
            padding: '2px'
          }}>
            <WjgButton
              variant={taller.vistaModo === 'lista' ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<List size={14} />}
              style={{ padding: '6px 10px', fontSize: '0.78rem' }}
              onClick={() => taller.setVistaModo('lista')}
              title="Vista Lista Móvil"
            >
              Lista
            </WjgButton>
            <WjgButton
              variant={taller.vistaModo === 'kanban' ? 'cyan' : 'secondary'}
              size="sm"
              leftIcon={<LayoutGrid size={14} />}
              style={{ padding: '6px 10px', fontSize: '0.78rem' }}
              onClick={() => taller.setVistaModo('kanban')}
              title="Vista Tablero Kanban"
            >
              Kanban
            </WjgButton>
            <WjgButton
              variant={taller.vistaModo === 'radar' ? 'cyan' : 'secondary'}
              size="sm"
              leftIcon={<Radar size={14} />}
              style={{ padding: '6px 10px', fontSize: '0.78rem' }}
              onClick={() => taller.setVistaModo('radar')}
              title="Radar de Procesos (>3d) y Cola de Impresión"
            >
              Radar &amp; Cola{taller.estancadasCount > 0 ? ` (${taller.estancadasCount})` : ''}
            </WjgButton>
          </div>

          {props.onOpenProduccionInterna && (
            <WjgButton
              variant="secondary"
              size="sm"
              onClick={props.onOpenProduccionInterna}
              style={{ borderColor: 'rgba(56, 189, 248, 0.4)', color: '#38bdf8' }}
              title="Registrar piezas de exhibición, vitrina, pruebas de calibración o fallas"
            >
              🧪 Pruebas & Exhibición
            </WjgButton>
          )}

          <WjgButton
            variant="quote"
            size="sm"
            leftIcon={<Plus size={16} />}
            onClick={() => taller.setShowModalRapido(true)}
          >
            Proyecto Rápido
          </WjgButton>
        </div>
      </div>

      {/* Notificación de eliminación */}
      {taller.notifEliminacion && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.15)',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          color: '#f87171',
          padding: '10px 14px',
          borderRadius: '8px',
          marginBottom: '16px',
          fontSize: '0.86rem',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <Trash2 size={16} />
          <span>{taller.notifEliminacion}</span>
        </div>
      )}

      {/* Filtros Rápidos Touch (ocultos en modo Radar que tiene su propio filtro) */}
      {taller.vistaModo !== 'radar' && (
        <OTQuickFilters
          ordenes={props.ordenes}
          filtroEstado={taller.filtroEstado}
          setFiltroEstado={taller.setFiltroEstado}
          filtroResponsable={taller.filtroResponsable}
          setFiltroResponsable={taller.setFiltroResponsable}
          usuarios={props.usuarios}
          activeOperator={props.activeOperator}
          conSaldoCount={taller.conSaldoCount}
          entregadasCount={taller.entregadasCount}
          activasCount={taller.activasCount}
          estancadasCount={taller.estancadasCount}
        />
      )}

      {/* Vista Principal: Radar, Lista o Kanban Columnas */}
      {taller.vistaModo === 'radar' ? (
        <WorkshopProcessRadarView
          cotizaciones={props.cotizaciones}
          ventasExpress={props.ventasExpress}
          ordenes={props.ordenes}
          onNavigateTab={props.onNavigateTab}
          onOpenDailyBriefing={props.onOpenDailyBriefing}
          onOpenModalSTL={taller.handleOpenModalSTL}
          onHandoffPorRol={taller.handleAbrirTransicionModal}
        />
      ) : taller.ordenesFiltradas.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          <Clock size={32} style={{ marginBottom: '8px', opacity: 0.5 }} />
          <p>No hay órdenes de trabajo en este estado.</p>
          <p style={{ fontSize: '0.8rem', marginTop: '4px' }}>
            Puedes registrar un <strong>Proyecto Rápido</strong> con el botón superior o aceptar una Cotización formal.
          </p>
        </div>
      ) : taller.vistaModo === 'kanban' ? (
        <div 
          className="kanban-board-container"
          style={{
            display: 'flex',
            gap: '14px',
            overflowX: 'auto',
            paddingBottom: '16px',
            WebkitOverflowScrolling: 'touch'
          }}
        >
          {(taller.filtroEstado === 'entregadas' ? ['Entregado' as EstadoOT] : ETAPAS).map((etapa) => {
            const ordenesEtapa = taller.ordenesFiltradas.filter(o => o.estado === etapa);
            return (
              <OTKanbanColumn
                key={etapa}
                titulo={etapa === 'Entregado' ? '📦 Historial de Órdenes Entregadas' : etapa}
                estado={etapa}
                ordenes={ordenesEtapa}
                todasLasOrdenes={props.ordenes}
                config={props.config}
                cotizaciones={props.cotizaciones}
                ventasExpress={props.ventasExpress}
                copiedOtId={taller.copiedOtId}
                copiedLinkId={taller.copiedLinkId}
                consumosReales={props.consumosReales}
                onOpenConsumoReal={setOtParaConsumoReal}
                colorBorder={etapa === 'Entregado' ? 'rgba(16, 185, 129, 0.4)' : undefined}
                badgeBg={etapa === 'Entregado' ? 'rgba(16, 185, 129, 0.15)' : undefined}
                onUpdateEstado={taller.handleSolicitarAvanceOT}
                onGenerarCuentaCobro={props.onGenerarCuentaCobro}
                onOpenCotizacionModal={taller.handleOpenCotizacionModal}
                onOpenLinksModal={taller.handleOpenLinksModal}
                onOpenModalSTL={taller.handleOpenModalSTL}
                onHandoffPorRol={taller.handleAbrirTransicionModal}
                onNotificarCliente={taller.handleNotificarCliente}
                onCopyTrackingLink={taller.handleCopyTrackingLink}
                onCopyLink={taller.handleCopyLink}
                onSetOtParaPago={taller.setOtParaPago}
                onSetOtParaEliminar={taller.setOtParaEliminar}
              />
            );
          })}
        </div>
      ) : (
        <div className="cards-grid-mobile">
          {taller.ordenesFiltradas.map(ot => (
            <OTCardItem
              key={ot.id}
              ot={ot}
              todasLasOrdenes={props.ordenes}
              config={props.config}
              cotizaciones={props.cotizaciones}
              ventasExpress={props.ventasExpress}
              copiedOtId={taller.copiedOtId}
              copiedLinkId={taller.copiedLinkId}
              consumosRealesCount={(props.consumosReales || []).filter(c => c.orden_trabajo_id === ot.id).length}
              onOpenConsumoReal={setOtParaConsumoReal}
              onUpdateEstado={taller.handleSolicitarAvanceOT}
              onGenerarCuentaCobro={props.onGenerarCuentaCobro}
              onOpenCotizacionModal={taller.handleOpenCotizacionModal}
              onOpenLinksModal={taller.handleOpenLinksModal}
              onOpenModalSTL={taller.handleOpenModalSTL}
              onHandoffPorRol={taller.handleAbrirTransicionModal}
              onNotificarCliente={taller.handleNotificarCliente}
              onCopyTrackingLink={taller.handleCopyTrackingLink}
              onCopyLink={taller.handleCopyLink}
              onSetOtParaPago={taller.setOtParaPago}
              onSetOtParaEliminar={taller.setOtParaEliminar}
            />
          ))}
        </div>
      )}

      {/* Modal Pase de Turno / Transición de Estado */}
      <OTStatusTransitionModal
        isOpen={Boolean(taller.otParaTransicion)}
        ot={taller.otParaTransicion}
        ventaVinculada={
          taller.otParaTransicion
            ? (props.ventasExpress || []).find(
                v =>
                  (taller.otParaTransicion?.pos_venta_id && v.id === taller.otParaTransicion.pos_venta_id) ||
                  (Array.isArray(v.ot_ids) && v.ot_ids.includes(taller.otParaTransicion!.id)) ||
                  (v.ot_id && v.ot_id === taller.otParaTransicion!.id) ||
                  (taller.otParaTransicion?.cotizacion_numero && v.numero_venta === taller.otParaTransicion.cotizacion_numero)
              ) || null
            : null
        }
        config={props.config}
        handoffConfig={taller.configHandoffTransicion}
        siguienteEstado={taller.siguienteEstadoTransicion}
        activeOperator={props.activeOperator}
        onOpenPago={(ot) => {
          taller.handleCerrarTransicionModal();
          taller.setOtParaPago(ot);
        }}
        onOpenConsumoReal={setOtParaConsumoReal}
        onClose={taller.handleCerrarTransicionModal}
        onConfirmHandoff={taller.handleConfirmarTransicionModal}
      />

      {/* Modal Autorización a Fiado cuando falta pago */}
      <WjgModal
        isOpen={Boolean(taller.otPendienteAutorizacionFiado)}
        onClose={taller.handleCerrarAutorizacionFiado}
        title="Autorización requerida para avanzar"
        subtitle={
          taller.otPendienteAutorizacionFiado
            ? `${taller.otPendienteAutorizacionFiado.ot.numero_ot} • ${taller.otPendienteAutorizacionFiado.ot.item_nombre}`
            : undefined
        }
        icon={<ShieldAlert size={20} color="#f59e0b" />}
        maxWidth="480px"
        borderColor="rgba(245, 158, 11, 0.45)"
        footer={
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap', width: '100%' }}>
            <WjgButton variant="secondary" size="sm" onClick={taller.handleCerrarAutorizacionFiado}>
              Cancelar
            </WjgButton>
            {taller.otPendienteAutorizacionFiado && (
              <WjgButton
                variant="secondary"
                size="sm"
                leftIcon={<CreditCard size={14} />}
                style={{ borderColor: 'rgba(56, 189, 248, 0.45)', color: '#38bdf8' }}
                onClick={() => {
                  const ot = taller.otPendienteAutorizacionFiado!.ot;
                  taller.handleCerrarAutorizacionFiado();
                  taller.setOtParaPago(ot);
                }}
              >
                Registrar Pago
              </WjgButton>
            )}
            <WjgButton
              variant="warning"
              size="sm"
              leftIcon={<Handshake size={14} />}
              onClick={taller.handleConfirmarAutorizacionFiado}
            >
              Autorizar y Pasar a Fiado
            </WjgButton>
          </div>
        }
      >
        {taller.otPendienteAutorizacionFiado && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <WjgAlertBanner
              tone="danger"
              title={`No se puede pasar a "${taller.otPendienteAutorizacionFiado.nuevoEstado}" sin pago`}
            >
              {taller.otPendienteAutorizacionFiado.motivo}
            </WjgAlertBanner>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '8px',
                background: 'rgba(15, 23, 42, 0.55)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '0.78rem'
              }}
            >
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.68rem' }}>Total OT</div>
                <strong style={{ color: '#f8fafc' }}>
                  ${Number(taller.otPendienteAutorizacionFiado.ot.precio_cobrado || 0).toLocaleString('es-CO')}
                </strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.68rem' }}>Abonado</div>
                <strong style={{ color: '#fbbf24' }}>
                  ${Number(taller.otPendienteAutorizacionFiado.ot.abono || 0).toLocaleString('es-CO')}
                </strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.68rem' }}>Saldo pendiente</div>
                <strong style={{ color: '#f87171' }}>
                  ${Number(
                    taller.otPendienteAutorizacionFiado.ot.saldo_pendiente ??
                      Math.max(
                        0,
                        Number(taller.otPendienteAutorizacionFiado.ot.precio_cobrado || 0) -
                          Number(taller.otPendienteAutorizacionFiado.ot.abono || 0)
                      )
                  ).toLocaleString('es-CO')}
                </strong>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-subtle)' }}>
              Esta confirmación se solicita <strong>una sola vez</strong> para pedidos sin el 50% de anticipo. Al confirmar, la orden (y su lote/POS/cotización) pasará a{' '}
              <strong style={{ color: '#d8b4fe' }}>Fiado / Crédito</strong> y avanzará a{' '}
              <strong>{taller.otPendienteAutorizacionFiado.nuevoEstado}</strong> sin volver a mostrar alertas en las demás fases.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#d8b4fe' }}>
                Fecha pactada de pago ({taller.otPendienteAutorizacionFiado.tieneFechaPreestablecida ? 'fecha preestablecida' : '+7 días calendario por defecto'})
              </label>
              <input
                type="date"
                className="form-input"
                value={taller.fechaPrometidaFiado}
                onChange={e => taller.setFechaPrometidaFiado(e.target.value)}
                style={{ fontSize: '0.86rem' }}
              />
            </div>

            <WjgTextInput
              label="Nota de autorización / quién autoriza"
              value={taller.notaAuthFiado}
              onChange={taller.setNotaAuthFiado}
              placeholder={`Autorizado por ${props.activeOperator || 'Taller'}`}
            />
          </div>
        )}
      </WjgModal>

      {/* Modal Registro de Consumos Reales (Taller y Pintor) */}
      <ModalConsumoRealOT
        isOpen={Boolean(otParaConsumoReal)}
        ot={otParaConsumoReal}
        cotizacion={
          otParaConsumoReal
            ? (props.cotizaciones || []).find(
                c =>
                  (otParaConsumoReal.cotizacion_id && c.id === otParaConsumoReal.cotizacion_id) ||
                  (otParaConsumoReal.cotizacion_numero && c.numero_cot === otParaConsumoReal.cotizacion_numero)
              )
            : null
        }
        resinas={props.resinas}
        filamentos={props.filamentos}
        insumos={props.insumos}
        personal={props.personal}
        consumosExistentes={
          otParaConsumoReal
            ? (props.consumosReales || []).filter(c => c.orden_trabajo_id === otParaConsumoReal.id)
            : []
        }
        activeOperator={props.activeOperator}
        activeOperatorId={props.activeOperatorId}
        onClose={() => setOtParaConsumoReal(null)}
        onSaveConsumo={(reg, descontar) => {
          props.onSaveConsumoReal?.(reg, descontar);
        }}
        onDeleteConsumo={props.onDeleteConsumoReal}
      />

      {/* Modal Proyecto Rápido */}
      <ModalProyectoRapido
        isOpen={taller.showModalRapido}
        onClose={() => taller.setShowModalRapido(false)}
        fotoUrlRapida={taller.fotoUrlRapida}
        setFotoUrlRapida={taller.setFotoUrlRapida}
        isProcessingImg={taller.isProcessingImg}
        nombreItemRapido={taller.nombreItemRapido}
        setNombreItemRapido={taller.setNombreItemRapido}
        clienteNombreRapido={taller.clienteNombreRapido}
        setClienteNombreRapido={taller.setClienteNombreRapido}
        clienteTelefonoRapido={taller.clienteTelefonoRapido}
        setClienteTelefonoRapido={taller.setClienteTelefonoRapido}
        alturaSeleccionada={taller.alturaSeleccionada}
        setAlturaSeleccionada={taller.setAlturaSeleccionada}
        crearCobroPOS={taller.crearCobroPOS}
        setCrearCobroPOS={taller.setCrearCobroPOS}
        fileInputRef={taller.fileInputRef}
        handleImageUpload={taller.handleImageUpload}
        handleGuardarProyectoRapido={taller.handleGuardarProyectoRapido}
      />

      {/* Modal Trazabilidad STL */}
      <ModalTrazabilidadSTL
        ot={taller.otParaSTL}
        onClose={() => taller.setOtParaSTL(null)}
        inputStlEstado={taller.inputStlEstado}
        setInputStlEstado={taller.setInputStlEstado}
        inputStlVersion={taller.inputStlVersion}
        setInputStlVersion={taller.setInputStlVersion}
        inputStlUrl={taller.inputStlUrl}
        setInputStlUrl={taller.setInputStlUrl}
        onGuardarSTL={taller.handleGuardarSTL}
        onSwitchToPago={(ot) => {
          taller.setOtParaSTL(null);
          taller.setOtParaPago(ot);
        }}
      />

      {/* Modal Detalle de Cotización Vinculada */}
      <ModalDetalleCotizacionOT
        cotizacion={taller.selectedCotizacionForModal}
        onClose={() => taller.setSelectedCotizacionForModal(null)}
        onNavigateToCotizaciones={props.onNavigateToCotizaciones}
      />

      {/* Modal Edición de Enlaces Web */}
      <ModalEditarEnlacesOT
        ot={taller.otParaEditarLinks}
        onClose={() => taller.setOtParaEditarLinks(null)}
        modalLinksList={taller.modalLinksList}
        onAddModalLink={taller.handleAddModalLink}
        onUpdateModalLink={taller.handleUpdateModalLink}
        onRemoveModalLink={taller.handleRemoveModalLink}
        onSaveLinksModal={taller.handleSaveLinksModal}
      />

      {/* Modal Registrar Pago */}
      {taller.otParaPago && (
        <ModalRegistrarPago
          isOpen={true}
          onClose={() => taller.setOtParaPago(null)}
          entityKey={`ot-${taller.otParaPago.id}`}
          contextoEntidad={{
            tipo: 'ot',
            orden_trabajo_id: taller.otParaPago.id,
            cotizacion_id: taller.otParaPago.cotizacion_id || undefined,
            pos_venta_id: taller.otParaPago.pos_venta_id || undefined,
            numero_doc: taller.otParaPago.numero_ot,
          }}
          titulo={`Gestión de Pago • ${taller.otParaPago.numero_ot}`}
          subtitulo={`${taller.otParaPago.item_nombre} • Cliente: ${taller.otParaPago.cliente_nombre}`}
          referenciaDoc={taller.otParaPago.numero_ot}
          clienteNombre={taller.otParaPago.cliente_nombre}
          clienteTelefono={taller.otParaPago.cliente_telefono}
          montoTotal={
            taller.otParaPago.precio_cobrado || 
            (props.cotizaciones?.find(c => c.id === taller.otParaPago?.cotizacion_id || c.numero_cot === taller.otParaPago?.cotizacion_numero)?.total) || 
            50000
          }
          pagoActual={{
            estado_pago: taller.otParaPago.estado_pago,
            abono: taller.otParaPago.abono,
            saldo_pendiente: taller.otParaPago.saldo_pendiente,
            metodo_pago: taller.otParaPago.metodo_pago,
            comprobante_pago: taller.otParaPago.comprobante_pago,
            referencia_pago: taller.otParaPago.referencia_pago,
            comprobante_url: taller.otParaPago.comprobante_url
          }}
          esAprobacionCotizacion={false}
          canManagePayments={props.canManagePayments ?? true}
          canReversePayments={props.canReversePayments ?? true}
          onConfirmarPago={taller.handleConfirmarPagoOT}
        />
      )}

      {/* Modal Eliminar OT */}
      <ModalEliminarOT
        isOpen={Boolean(taller.otParaEliminar)}
        ot={taller.otParaEliminar}
        cotizaciones={props.cotizaciones || []}
        onClose={() => taller.setOtParaEliminar(null)}
        onConfirmarEliminar={taller.handleConfirmarEliminarOT}
      />
    </div>
  );
};
