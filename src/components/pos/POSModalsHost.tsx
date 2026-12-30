import React from 'react';
import { WjgConfirmModal } from '../ui';
import type { VentaExpress, CancelacionPOSOptions } from '../../types/pos';
import type {
  Cliente,
  ConfiguracionTaller,
  ConsumoRealProduccion,
  DatosPagoRegistro,
  Insumo,
  OrdenTrabajo,
  ProductoStock,
  TarifaTamano,
  TarifarioCategoria
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';
import { isVentaExpressCanceled } from '../../utils/orderClosureHelper';
import { generarWhatsAppComprobantePOS, generarTextoRecordatorioCobro, generarTextoComprobantePOS } from '../../services/posService';
import { openWhatsApp } from '../../services/whatsappService';
import { generarPDFReciboPOSBase64 } from '../../services/pdfService';
import { ModalRegistrarPago } from '../common/ModalRegistrarPago';
import { ComprobanteLightboxModal } from '../payments/ComprobanteLightboxModal';
import { ModalEditarVentaExpress } from './ModalEditarVentaExpress';
import { ModalCancelarVentaPOS } from './ModalCancelarVentaPOS';
import { WjgMessageDispatcherModal } from '../messaging/WjgMessageDispatcherModal';
import { ModalVisualizadorDocumento } from '../common/ModalVisualizadorDocumento';
import {
  buildContextFromVentaPOS,
  getTemplateByKey,
  renderPlantilla,
  resolvePosReceiptTemplateKey
} from '../../features/messagingTemplates';

export interface POSDocumentoVisualizar {
  venta: VentaExpress;
  formato: 'ticket80mm' | 'reciboCarta';
  blobUrl: string | null;
  textoDescriptivo: string;
}

interface POSModalsHostProps {
  config: ConfiguracionTaller;
  clientes: Cliente[];
  ordenes: OrdenTrabajo[];
  productosStock: ProductoStock[];
  tarifasTamanos: TarifaTamano[];
  tarifarioCategorias: TarifarioCategoria[];
  insumos: Insumo[];
  consumosReales: ConsumoRealProduccion[];
  usuarios: UsuarioTaller[];
  activeOperator?: string;
  canManagePayments: boolean;
  canReversePayments: boolean;
  onCrearCliente?: (cliente: Cliente, opciones?: { allowShorterName?: boolean }) => Cliente | void;
  ventaParaAbono: VentaExpress | null;
  setVentaParaAbono: (v: VentaExpress | null) => void;
  soportePosLightbox: VentaExpress | null;
  setSoportePosLightbox: (v: VentaExpress | null) => void;
  ventaParaEditar: VentaExpress | null;
  setVentaParaEditar: (v: VentaExpress | null) => void;
  ventaParaEliminar: VentaExpress | null;
  setVentaParaEliminar: (v: VentaExpress | null) => void;
  ventaParaEntregar: VentaExpress | null;
  setVentaParaEntregar: (v: VentaExpress | null) => void;
  ventaConfirmarEnvio: VentaExpress | null;
  setVentaConfirmarEnvio: (v: VentaExpress | null) => void;
  ventaParaNotificar: { venta: VentaExpress; modo: 'comprobante' | 'cobro' | 'revision' } | null;
  setVentaParaNotificar: (v: { venta: VentaExpress; modo: 'comprobante' | 'cobro' | 'revision' } | null) => void;
  documentoVisualizar: POSDocumentoVisualizar | null;
  setDocumentoVisualizar: (v: POSDocumentoVisualizar | null) => void;
  onConfirmarPagoPOSModal: (datos: DatosPagoRegistro) => void;
  onActualizarVenta: (ventaActualizada: VentaExpress, opciones?: { origen?: 'edicion' | 'abono' | 'revision' }) => void;
  onEliminarVenta?: (ventaId: string, opciones?: CancelacionPOSOptions) => void;
  onMarcarEntregada?: (venta: VentaExpress) => Promise<void> | void;
  onCambiarFormatoVisor: (nuevoFormato: 'ticket80mm' | 'reciboCarta') => void;
  resolveClienteCorreoPOS: (v: VentaExpress) => string;
}

export const POSModalsHost: React.FC<POSModalsHostProps> = ({
  config,
  clientes,
  ordenes,
  productosStock,
  tarifasTamanos,
  tarifarioCategorias,
  insumos,
  consumosReales,
  usuarios,
  activeOperator,
  canManagePayments,
  canReversePayments,
  onCrearCliente,
  ventaParaAbono,
  setVentaParaAbono,
  soportePosLightbox,
  setSoportePosLightbox,
  ventaParaEditar,
  setVentaParaEditar,
  ventaParaEliminar,
  setVentaParaEliminar,
  ventaParaEntregar,
  setVentaParaEntregar,
  ventaConfirmarEnvio,
  setVentaConfirmarEnvio,
  ventaParaNotificar,
  setVentaParaNotificar,
  documentoVisualizar,
  setDocumentoVisualizar,
  onConfirmarPagoPOSModal,
  onActualizarVenta,
  onEliminarVenta,
  onMarcarEntregada,
  onCambiarFormatoVisor,
  resolveClienteCorreoPOS
}) => {
  return (
    <>
      {/* MODAL UNIFICADO DE GESTIÓN Y CORRECCIÓN DE PAGO POS */}
      {ventaParaAbono && (
        <ModalRegistrarPago
          isOpen={true}
          onClose={() => setVentaParaAbono(null)}
          entityKey={`pos-${ventaParaAbono.id}`}
          contextoEntidad={{
            tipo: 'pos',
            pos_venta_id: ventaParaAbono.id,
            orden_trabajo_id: ventaParaAbono.ot_id,
            numero_doc: ventaParaAbono.numero_venta,
          }}
          titulo={`Gestionar / Corregir Pago • ${ventaParaAbono.numero_venta}`}
          subtitulo={`${ventaParaAbono.nombre_producto} • Cliente: ${ventaParaAbono.cliente_nombre}`}
          referenciaDoc={ventaParaAbono.numero_venta}
          clienteNombre={ventaParaAbono.cliente_nombre}
          clienteTelefono={ventaParaAbono.cliente_telefono}
          montoTotal={ventaParaAbono.total}
          pagoActual={{
            estado_pago: ventaParaAbono.estado_pago as any,
            abono: ventaParaAbono.abono,
            saldo_pendiente: ventaParaAbono.saldo_pendiente,
            metodo_pago: ventaParaAbono.metodo_pago,
            referencia_pago: ventaParaAbono.referencia_pago,
            comprobante_url: ventaParaAbono.comprobante_url,
            fecha_prometida_pago: ventaParaAbono.fecha_prometida_pago
          }}
          mostrarFechaPrometida={true}
          esAprobacionCotizacion={false}
          canManagePayments={canManagePayments}
          canReversePayments={canReversePayments}
          onConfirmarPago={onConfirmarPagoPOSModal}
        />
      )}

      {/* Visor Privado de Soporte POS */}
      <ComprobanteLightboxModal
        isOpen={Boolean(soportePosLightbox)}
        onClose={() => setSoportePosLightbox(null)}
        comprobanteRef={soportePosLightbox?.comprobante_url}
        referencia={soportePosLightbox?.referencia_pago}
        monto={soportePosLightbox?.abono}
        metodo={soportePosLightbox?.metodo_pago}
        fecha={soportePosLightbox?.fecha_venta}
        titulo={`Comprobante • ${soportePosLightbox?.numero_venta || ''}`}
        subtitulo={soportePosLightbox?.cliente_nombre}
      />

      {/* MODAL EDITAR VENTA EXPRESS */}
      {ventaParaEditar && (
        <ModalEditarVentaExpress
          isOpen={!!ventaParaEditar}
          venta={ventaParaEditar}
          clientes={clientes}
          productosStock={productosStock}
          tarifasTamanos={tarifasTamanos}
          tarifarioCategorias={tarifarioCategorias}
          insumos={insumos}
          config={config}
          onClose={() => setVentaParaEditar(null)}
          onGuardarCambios={(v) => {
            let ventaConCli = v;
            if (onCrearCliente && v.cliente_nombre.trim()) {
              const cliRes = onCrearCliente({
                id: v.cliente_id || `cli-${Date.now()}`,
                codigo: clientes.length + 1,
                nombre: v.cliente_nombre.trim(),
                telefono: v.cliente_telefono?.trim() || '',
                nit_cc: v.cliente_nit_cc || '',
                correo: v.cliente_correo || ''
              });
              if (cliRes && typeof cliRes === 'object') {
                ventaConCli = {
                  ...v,
                  cliente_id: cliRes.id,
                  cliente_nombre: cliRes.nombre,
                  cliente_telefono: cliRes.telefono || v.cliente_telefono,
                  cliente_nit_cc: cliRes.nit_cc || v.cliente_nit_cc,
                  cliente_correo: cliRes.correo || v.cliente_correo
                };
              }
            }
            onActualizarVenta(ventaConCli, { origen: 'edicion' });
            setVentaParaEditar(null);
          }}
          onEliminarVenta={(id) => {
            if (onEliminarVenta) {
              onEliminarVenta(id);
              setVentaParaEditar(null);
            }
          }}
        />
      )}

      {/* MODAL DE CANCELACIÓN / ROLLBACK POS 2.0 */}
      <ModalCancelarVentaPOS
        isOpen={Boolean(ventaParaEliminar)}
        venta={ventaParaEliminar}
        ordenes={ordenes}
        productosStock={productosStock}
        consumosReales={consumosReales}
        onClose={() => setVentaParaEliminar(null)}
        onConfirmarCancelacion={(id, opts) => {
          if (onEliminarVenta) onEliminarVenta(id, opts);
          setVentaParaEliminar(null);
        }}
      />

      {/* Confirmación de entrega rápida POS */}
      <WjgConfirmModal
        isOpen={Boolean(ventaParaEntregar)}
        onClose={() => setVentaParaEntregar(null)}
        onConfirm={() => {
          if (ventaParaEntregar && onMarcarEntregada) {
            void onMarcarEntregada(ventaParaEntregar);
          }
          setVentaParaEntregar(null);
        }}
        title={ventaParaEntregar ? `Marcar ${ventaParaEntregar.numero_venta} como Entregada` : 'Marcar Entregada'}
        message={
          ventaParaEntregar
            ? `${
                ventaParaEntregar.saldo_pendiente <= 0
                  ? 'La venta ya está pagada al 100%, así que pasará automáticamente a Entregados y Cancelados.'
                  : `La venta aún tiene un saldo de $${ventaParaEntregar.saldo_pendiente.toLocaleString('es-CO')} COP, por lo que seguirá visible en POS como Entregada · Saldo pendiente.`
              }${
                (ventaParaEntregar.items || []).some(it => Boolean(it.producto_stock_id)) || ventaParaEntregar.producto_stock_id
                  ? ' Se descontarán de bodega las unidades físicas pendientes que aún no hayan sido descontadas.'
                  : ''
              }`
            : ''
        }
        confirmText="Confirmar Entrega"
        cancelText="Cancelar"
        variant="primary"
      />

      {/* Guardia de revisión interna al enviar desde el botón simplificado */}
      <WjgConfirmModal
        isOpen={Boolean(ventaConfirmarEnvio)}
        onClose={() => setVentaConfirmarEnvio(null)}
        onConfirm={() => {
          const target = ventaConfirmarEnvio;
          setVentaConfirmarEnvio(null);
          if (target) {
            const pagado = target.saldo_pendiente <= 0 && !isVentaExpressCanceled(target);
            setVentaParaNotificar({ venta: target, modo: pagado ? 'comprobante' : 'cobro' });
          }
        }}
        title={ventaConfirmarEnvio ? `Enviar Venta ${ventaConfirmarEnvio.numero_venta} sin revisión aprobada` : 'Enviar sin revisión'}
        message="Este documento aún no tiene el visto bueno del equipo en el Grupo de Revisión. ¿Deseas enviarlo al cliente de todas formas?"
        confirmText="Sí, enviar al cliente"
        cancelText="Volver a revisar"
        variant="warning"
      />

      {/* Despacho Centralizado desde Historial POS (Revisión Grupo vs Cliente) */}
      {ventaParaNotificar && (() => {
        const vObj = ventaParaNotificar.venta;
        const esRevision = ventaParaNotificar.modo === 'revision';
        const esComprobante = ventaParaNotificar.modo === 'comprobante';
        const ctxPos = buildContextFromVentaPOS(vObj, config);
        const tplKey = esRevision
          ? 'revision_interna_doc'
          : esComprobante
            ? resolvePosReceiptTemplateKey(vObj.abono || 0, vObj.saldo_pendiente || 0)
            : 'recordatorio_cobro';
        const tplObj = getTemplateByKey(tplKey);
        const rendered = tplObj ? renderPlantilla(tplObj, ctxPos) : null;
        const textoFallback = esComprobante || esRevision
          ? generarTextoComprobantePOS(vObj, config)
          : generarTextoRecordatorioCobro(vObj, config);

        return (
          <WjgMessageDispatcherModal
            isOpen={Boolean(ventaParaNotificar)}
            onClose={() => setVentaParaNotificar(null)}
            title={
              esRevision
                ? `🔎 Enviar Venta ${vObj.numero_venta} a Revisión`
                : esComprobante
                  ? `Enviar Comprobante ${vObj.numero_venta} al Cliente`
                  : `Cobrar Saldo • ${vObj.numero_venta}`
            }
            subtitle={
              esRevision
                ? 'Envía al Grupo Revisión Cotizaciones y POS con recibo PDF y foto de la pieza'
                : 'Despacho directo por WhatsApp (+57 320 2796115) y Correo Verificado'
            }
            context="pos"
            moduloActividad="pos"
            templateAudiencia={esRevision ? 'equipo' : 'cliente'}
            templateContext={ctxPos}
            initialTemplateKey={tplKey}
            defaultTargetMode={esRevision ? 'grupo' : 'cliente'}
            defaultGroupChannel={esRevision ? 'cotizaciones' : 'general'}
            hideModeSelector={!esRevision}
            externalRecipient={{
              nombre: vObj.cliente_nombre,
              telefono: vObj.cliente_telefono,
              correo: resolveClienteCorreoPOS(vObj)
            }}
            initialWhatsAppText={rendered?.whatsappText || textoFallback}
            initialEmailSubject={rendered?.emailSubject || `Resumen Venta ${vObj.numero_venta} — WJGEEKS 3D`}
            emailType={rendered?.emailType || (esComprobante ? resolvePosReceiptTemplateKey(vObj.abono || 0, vObj.saldo_pendiente || 0) === 'pos_recibo_pagado' ? 'pago_total' : 'abono_parcial' : 'cuenta_cobro')}
            initialEmailBadge={rendered?.emailBadge}
            initialEmailTitle={rendered?.emailTitle}
            initialEmailBody={rendered?.emailBody}
            initialEmailCtaLabel={rendered?.emailCtaLabel}
            accentTone={rendered?.accentTone}
            trackingUrl={rendered?.trackingUrl}
            saldoPendienteAlerta={!esRevision ? vObj.saldo_pendiente : undefined}
            emailData={{
              ...(rendered?.emailData || {}),
              numero_doc: vObj.numero_venta,
              item_nombre: vObj.nombre_producto,
              total: vObj.total,
              abono: vObj.abono,
              saldo_pendiente: vObj.saldo_pendiente,
              metodo_pago: vObj.metodo_pago || 'Bre-B',
              fecha: vObj.fecha_venta
            }}
            resumenDetalle={[
              { etiqueta: 'Producto', valor: vObj.nombre_producto },
              { etiqueta: 'Total', valor: `$${vObj.total.toLocaleString('es-CO')} COP`, destacado: true },
              { etiqueta: 'Abonado', valor: `$${vObj.abono.toLocaleString('es-CO')} COP` },
              { etiqueta: 'Saldo Pendiente', valor: `$${vObj.saldo_pendiente.toLocaleString('es-CO')} COP` }
            ]}
            entidadTipo="venta_express"
            entidadId={vObj.id}
            usuarios={usuarios}
            config={config}
            pdfAttachmentBuilder={() => generarPDFReciboPOSBase64(vObj, config, 'reciboCarta')}
            defaultAttachPdf={true}
            imageAttachment={
              vObj.foto_url
                ? {
                    imageBase64: vObj.foto_url,
                    caption: `${vObj.numero_venta} — ${vObj.nombre_producto}`
                  }
                : null
            }
            defaultAttachImage={Boolean(vObj.foto_url)}
            onDispatched={summary => {
              if (esRevision && summary.success) {
                onActualizarVenta(
                  { ...vObj, estado_revision: 'en_revision' },
                  { origen: 'revision' }
                );
              }
            }}
          />
        );
      })()}

      {/* Modal Visualizador Universal de Documentos PDF y Texto Estructurado */}
      {documentoVisualizar && (
        <ModalVisualizadorDocumento
          isOpen={Boolean(documentoVisualizar)}
          onClose={() => setDocumentoVisualizar(null)}
          titulo={`Recibo de Venta ${documentoVisualizar.venta.numero_venta}`}
          subtitulo={`${documentoVisualizar.venta.cliente_nombre} • Total: $${documentoVisualizar.venta.total.toLocaleString('es-CO')} COP`}
          pdfBlobUrl={documentoVisualizar.blobUrl}
          nombreArchivoPDF={`Recibo_${documentoVisualizar.venta.numero_venta}_${documentoVisualizar.venta.cliente_nombre.replace(/[^a-zA-Z0-9]/g, '_')}`}
          textoDescriptivo={documentoVisualizar.textoDescriptivo}
          clienteTelefono={documentoVisualizar.venta.cliente_telefono}
          selectorFormatoPOS={{
            formatoActual: documentoVisualizar.formato,
            onChangeFormato: onCambiarFormatoVisor
          }}
          onEnviarWhatsApp={() => {
            const url = generarWhatsAppComprobantePOS(documentoVisualizar.venta, config);
            openWhatsApp(url);
          }}
        />
      )}
    </>
  );
};
