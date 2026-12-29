import { VentaExpress, AlertaCobroInfo, NivelAlertaPago, DeudorConsolidado } from '../types/pos';
import { ConfiguracionTaller } from '../types';
import { formatWhatsAppPhone } from './whatsappService';
import { LEYENDA_IVA_CERO } from '../features/cotizador/utils/pricingCalculator';
import { buildResumenEntregaTexto } from '../utils/posItemsHelper';
import {
  buildContextFromVentaPOS,
  getTemplateByKey,
  renderPlantilla,
  resolvePosReceiptTemplateKey
} from '../features/messagingTemplates';

export function calcularAlertaCobro(
  fechaPrometida?: string,
  saldoPendiente: number = 0
): AlertaCobroInfo {
  if (saldoPendiente <= 0) {
    return {
      nivel: 'pagado',
      diasDiferencia: 0,
      texto: 'Pagado Total ✓',
      color: '#34d399',
      badgeBg: 'rgba(16, 185, 129, 0.15)'
    };
  }

  if (!fechaPrometida) {
    return {
      nivel: 'al_dia',
      diasDiferencia: 999,
      texto: 'Sin fecha límite',
      color: '#94a3b8',
      badgeBg: 'rgba(148, 163, 184, 0.12)'
    };
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const [year, month, day] = fechaPrometida.split('-').map(Number);
  const fechaObj = new Date(year, (month || 1) - 1, day || 1);
  fechaObj.setHours(0, 0, 0, 0);

  const diffMs = fechaObj.getTime() - hoy.getTime();
  const diffDias = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDias < 0) {
    const diasVencido = Math.abs(diffDias);
    return {
      nivel: 'vencido',
      diasDiferencia: diffDias,
      texto: `Vencido hace ${diasVencido} día${diasVencido > 1 ? 's' : ''}`,
      color: '#f87171',
      badgeBg: 'rgba(239, 68, 68, 0.2)'
    };
  }

  if (diffDias === 0) {
    return {
      nivel: 'hoy',
      diasDiferencia: 0,
      texto: '¡Paga Hoy!',
      color: '#fbbf24',
      badgeBg: 'rgba(245, 158, 11, 0.25)'
    };
  }

  if (diffDias <= 2) {
    return {
      nivel: 'proximo',
      diasDiferencia: diffDias,
      texto: `Próximo (en ${diffDias} día${diffDias > 1 ? 's' : ''})`,
      color: '#38bdf8',
      badgeBg: 'rgba(56, 189, 248, 0.2)'
    };
  }

  return {
    nivel: 'al_dia',
    diasDiferencia: diffDias,
    texto: `Al día (en ${diffDias} días)`,
    color: '#34d399',
    badgeBg: 'rgba(16, 185, 129, 0.15)'
  };
}

export function generarConsecutivoPOS(
  ventasExistentes: VentaExpress[],
  ordenesExistentes: Array<{ cotizacion_numero?: string | null }> = []
): string {
  const numeros = [
    ...ventasExistentes.map(v => {
      const match = v.numero_venta?.match(/POS-(\d+)/i);
      return match ? parseInt(match[1], 10) : 0;
    }),
    ...ordenesExistentes.map(o => {
      const match = o.cotizacion_numero?.match(/POS-(\d+)/i);
      return match ? parseInt(match[1], 10) : 0;
    })
  ];

  if (numeros.length === 0) return 'POS-001';

  const max = Math.max(0, ...numeros);
  const siguiente = max + 1;
  return `POS-${String(siguiente).padStart(3, '0')}`;
}

export function generarTextoComprobantePOS(
  venta: VentaExpress,
  config: ConfiguracionTaller
): string {
  const tplKey = resolvePosReceiptTemplateKey(venta.abono || 0, venta.saldo_pendiente || 0);
  const tpl = getTemplateByKey(tplKey);
  if (tpl) {
    return renderPlantilla(tpl, buildContextFromVentaPOS(venta, config)).whatsappText;
  }

  const esPagado = venta.saldo_pendiente <= 0;
  const esFiado = (Boolean(venta.es_fiado) || venta.estado_pago === 'Fiado / Crédito') && !esPagado;
  const alerta = calcularAlertaCobro(venta.fecha_prometida_pago, venta.saldo_pendiente);
  const detalleEntrega = buildResumenEntregaTexto(venta);
  const otsTexto = venta.ot_numeros?.length ? venta.ot_numeros.join(', ') : (venta.ot_numero || 'En Proceso');

  const bloqueOT = venta.requiere_ot ? `
🛠️ *Orden(es) de Trabajo:* ${otsTexto}
🎨 *Estado de Diseño:* ${venta.estado_diseno === 'requiere_nuevo' ? '⏳ Requiere Modelado Nuevo (Germán)' : '🟢 Diseño Listo (Para Producción)'}` : '';

  const subtotalVenta = venta.subtotal || venta.total;
  const ivaPct = venta.iva_porcentaje || 0;
  const ivaMonto = venta.iva_monto || 0;

  return `👋 ¡Hola *${venta.cliente_nombre}*! 🎨📦
Te compartimos el comprobante de tu compra en *WJGEEKS 3D*:

🏷️ *Recibo N°:* ${venta.numero_venta}
🛠️ *Detalle del Pedido:*
${detalleEntrega}
📅 *Fecha:* ${venta.fecha_venta}${bloqueOT}

━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* $${subtotalVenta.toLocaleString('es-CO')} COP
${ivaPct > 0 ? `🏛️ *IVA (${ivaPct}%):* +$${ivaMonto.toLocaleString('es-CO')} COP\n` : `🏛️ *IVA (0%):* $0 COP _(${LEYENDA_IVA_CERO})_\n`}💵 *Total:* $${venta.total.toLocaleString('es-CO')} COP
✅ *Abonado:* $${venta.abono.toLocaleString('es-CO')} COP
${esPagado ? '🎉 *ESTADO:* ¡PAGADO TOTAL!' : esFiado ? `🤝 *MODALIDAD:* FIADO / CRÉDITO • SALDO: $${venta.saldo_pendiente.toLocaleString('es-CO')} COP` : `⏳ *SALDO PENDIENTE:* $${venta.saldo_pendiente.toLocaleString('es-CO')} COP`}
━━━━━━━━━━━━━━━━━━━━
${!esPagado && venta.fecha_prometida_pago ? `\n📌 *${esFiado ? 'Fecha pactada de pago (Fiado)' : 'Fecha límite acordada'}:* ${venta.fecha_prometida_pago} (${alerta.texto})\n` : ''}
${!esPagado ? `💳 *Medios de Pago Oficiales:*
• *Bre-B (Llave única):* ${config.bre_b || '0090778625'}
• *Nequi:* ${config.nequi} (${config.titular_cuenta})

Por favor envíanos tu soporte una vez realizado el pago. ¡Gracias por apoyar nuestro taller! ✨🚀` : '¡Muchísimas gracias por tu compra! Esperamos que disfrutes tu figura. ✨'}`;
}

export function generarWhatsAppComprobantePOS(
  venta: VentaExpress,
  config: ConfiguracionTaller
): string {
  const phone = formatWhatsAppPhone(venta.cliente_telefono);
  const mensaje = generarTextoComprobantePOS(venta, config);
  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`;
}

export function generarTextoRecordatorioCobro(
  venta: VentaExpress,
  config: ConfiguracionTaller
): string {
  const tpl = getTemplateByKey('recordatorio_cobro');
  if (tpl) {
    return renderPlantilla(tpl, buildContextFromVentaPOS(venta, config)).whatsappText;
  }

  const alerta = calcularAlertaCobro(venta.fecha_prometida_pago, venta.saldo_pendiente);

  return `👋 Hola *${venta.cliente_nombre}*, ¿cómo estás?
Te escribimos desde el taller de *WJGEEKS 3D* con respecto a tu figura *${venta.nombre_producto}* (Recibo *${venta.numero_venta}*).

Te recordamos cordialmente que tienes un saldo pendiente por valor de *$${venta.saldo_pendiente.toLocaleString('es-CO')} COP* ${venta.fecha_prometida_pago ? `(Fecha acordada: ${venta.fecha_prometida_pago} — ${alerta.texto})` : ''}.

📲 *Puedes realizar tu pago a través de:*
• *Bre-B (Llave de transferencia):* ${config.bre_b || '0090778625'}
• *Nequi:* ${config.nequi} (${config.titular_cuenta})

Agradecemos nos compartas el comprobante para mantener tu cuenta al día. ¡Cualquier duda quedamos muy atentos! ✨`;
}

export function generarWhatsAppRecordatorioCobro(
  venta: VentaExpress,
  config: ConfiguracionTaller
): string {
  const phone = formatWhatsAppPhone(venta.cliente_telefono);
  const mensaje = generarTextoRecordatorioCobro(venta, config);
  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`;
}

export function agruparDeudores(ventas: VentaExpress[]): DeudorConsolidado[] {
  const agrupado: Record<string, DeudorConsolidado> = {};

  ventas.forEach(v => {
    if (v.saldo_pendiente <= 0) return;

    const key = v.cliente_nombre.trim().toLowerCase();
    const alerta = calcularAlertaCobro(v.fecha_prometida_pago, v.saldo_pendiente);

    if (!agrupado[key]) {
      agrupado[key] = {
        cliente_nombre: v.cliente_nombre,
        cliente_telefono: v.cliente_telefono,
        total_deuda: 0,
        total_abonos: 0,
        saldo_pendiente_total: 0,
        ventas_pendientes: [],
        cuentas_pendientes_ids: [],
        peor_alerta: alerta.nivel,
        fecha_proximo_pago: v.fecha_prometida_pago
      };
    }

    agrupado[key].total_deuda += v.total;
    agrupado[key].total_abonos += v.abono;
    agrupado[key].saldo_pendiente_total += v.saldo_pendiente;
    agrupado[key].ventas_pendientes.push(v);

    // Prioridad de peor alerta: vencido > hoy > proximo > al_dia
    const prioridades: Record<NivelAlertaPago, number> = {
      vencido: 4,
      hoy: 3,
      proximo: 2,
      al_dia: 1,
      pagado: 0
    };

    if (prioridades[alerta.nivel] > prioridades[agrupado[key].peor_alerta]) {
      agrupado[key].peor_alerta = alerta.nivel;
    }
  });

  return Object.values(agrupado).sort((a, b) => b.saldo_pendiente_total - a.saldo_pendiente_total);
}
