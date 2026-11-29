import { describe, it, expect } from 'vitest';
import { canUserCancelOrDeleteEvent } from '../googleCalendarService';

describe('canUserCancelOrDeleteEvent (RBAC de eliminación de reuniones)', () => {
  it('permite eliminar a cualquier usuario con rol ADMIN', () => {
    const allowed = canUserCancelOrDeleteEvent(
      { creado_por_id: 'otro-id', creado_por_nombre: 'Juan', entidad_origen_tipo: 'evento_manual' },
      { id: 'admin-wendy', nombre: 'Wendy', rol: 'ADMIN_COBRANZAS' }
    );
    expect(allowed).toBe(true);
  });

  it('permite eliminar al creador del evento aunque no sea administrador', () => {
    const allowedById = canUserCancelOrDeleteEvent(
      { creado_por_id: 'op-123', creado_por_nombre: 'Operador Taller', entidad_origen_tipo: 'evento_manual' },
      { id: 'op-123', nombre: 'Operador Taller', rol: 'IMPRESION_MANTENIMIENTO' }
    );
    expect(allowedById).toBe(true);

    const allowedByName = canUserCancelOrDeleteEvent(
      { creado_por_id: 'otro', creado_por_nombre: 'Germán Eduardo Reyes Vasquez', entidad_origen_tipo: 'evento_manual' },
      { id: 'local-1', nombre: 'Germán', rol: 'VENTAS_POS' }
    );
    expect(allowedByName).toBe(true);
  });

  it('bloquea la eliminación a un operador no-admin distinto del creador', () => {
    const blocked = canUserCancelOrDeleteEvent(
      { creado_por_id: 'user-german', creado_por_nombre: 'Germán', entidad_origen_tipo: 'evento_manual' },
      { id: 'user-carlos', nombre: 'Carlos Auxiliar', rol: 'IMPRESION_MANTENIMIENTO' }
    );
    expect(blocked).toBe(false);
  });
});
