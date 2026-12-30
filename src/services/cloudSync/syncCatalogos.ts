import { supabase } from '../supabaseClient';
import type {
  Resina,
  Filamento,
  Insumo,
  Maquina,
  RepuestoMaquina,
  Personal,
  Proveedor,
  ConfiguracionTaller,
  TarifaTamano,
  TarifarioCategoria,
  TarifarioRecetaInsumo
} from '../../types';
import {
  type CloudSyncContext,
  UUID_REGEX,
  ensureValidUuid
} from './syncShared';

export const syncCatalogosMethods = {
  // 12. Traer Categorías y Tarifario de Tamaños / Kits en la Nube
  async fetchTarifarioCategorias(this: CloudSyncContext): Promise<TarifarioCategoria[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('tarifario_categorias')
        .select('*')
        .order('orden', { ascending: true });

      if (error) {
        console.warn('Tabla tarifario_categorias pendiente en Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];
      return data.map((row: any): TarifarioCategoria => ({
        id: row.id,
        slug: row.slug,
        nombre: row.nombre,
        descripcion: row.descripcion || undefined,
        icono: row.icono || 'sparkles',
        color_accent: row.color_accent || '#38bdf8',
        usa_matriz_cm: row.usa_matriz_cm !== false,
        cm_min: Number(row.cm_min) || 1,
        cm_max: Number(row.cm_max) || 20,
        usa_receta_insumos: Boolean(row.usa_receta_insumos),
        orden: Number(row.orden) || 0,
        activo: row.activo !== false
      }));
    } catch (e) {
      console.warn('Exception in fetchTarifarioCategorias:', e);
      return null;
    }
  },

  async saveTarifarioCategoria(this: CloudSyncContext, cat: TarifarioCategoria): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const payload = {
        id: cat.id,
        slug: cat.slug,
        nombre: cat.nombre,
        descripcion: cat.descripcion || null,
        icono: cat.icono || 'sparkles',
        color_accent: cat.color_accent || '#38bdf8',
        usa_matriz_cm: cat.usa_matriz_cm !== false,
        cm_min: Number(cat.cm_min) || 1,
        cm_max: Number(cat.cm_max) || 20,
        usa_receta_insumos: Boolean(cat.usa_receta_insumos),
        orden: Number(cat.orden) || 0,
        activo: cat.activo !== false,
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase!.from('tarifario_categorias').upsert(payload, { onConflict: 'id' });
      if (!error) this.broadcastChange('catalogo', 'upsert');
      return !error;
    } catch (e) {
      console.warn('Exception in saveTarifarioCategoria:', e);
      return false;
    }
  },

  async deleteTarifarioCategoria(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!.from('tarifario_categorias').delete().eq('id', id);
      if (!error) this.broadcastChange('catalogo', 'delete');
      return !error;
    } catch (e) {
      console.warn('Exception in deleteTarifarioCategoria:', e);
      return false;
    }
  },

  async fetchTarifasTamanos(this: CloudSyncContext): Promise<TarifaTamano[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('tarifas_tamanos')
        .select('*')
        .order('orden', { ascending: true })
        .order('altura_cm', { ascending: true });

      if (error) {
        const fallback = await supabase!
          .from('tarifas_tamanos')
          .select('*')
          .order('altura_cm', { ascending: true });
        if (fallback.error) {
          console.warn('Tabla tarifas_tamanos pendiente en Supabase:', fallback.error.message);
          return null;
        }
        return fallback.data || [];
      }
      if (!data || data.length === 0) return [];

      // Cargar recetas de insumos vinculadas desde tabla puente
      const recetasMap = new Map<string, TarifarioRecetaInsumo[]>();
      try {
        const { data: recetasData, error: recErr } = await supabase!
          .from('tarifario_receta_insumos')
          .select('*');
        if (!recErr && Array.isArray(recetasData)) {
          recetasData.forEach((r: any) => {
            const list = recetasMap.get(r.tarifa_id) || [];
            list.push({
              id: r.id,
              tarifa_id: r.tarifa_id,
              insumo_id: r.insumo_id || null,
              insumo_nombre: r.insumo_nombre,
              cantidad: Number(r.cantidad) || 0,
              unidad: r.unidad || 'und',
              notas: r.notas || undefined
            });
            recetasMap.set(r.tarifa_id, list);
          });
        }
      } catch (_) {}

      return data.map((row: any): TarifaTamano => ({
        id: row.id,
        altura_cm: row.altura_cm !== null && row.altura_cm !== undefined ? Number(row.altura_cm) : null,
        precio_sugerido: row.precio_sugerido !== null && row.precio_sugerido !== undefined ? Number(row.precio_sugerido) : null,
        descripcion: row.descripcion || '',
        tiempo_estimado: row.tiempo_estimado || '(3) Días hábiles',
        categoria_id: row.categoria_id || 'cat-figuras-personalizadas',
        categoria_slug: row.categoria_slug || 'figuras_personalizadas',
        nombre: row.nombre || (row.altura_cm ? `Figura ${row.altura_cm} cm` : 'Tarifa sin nombre'),
        variante: row.variante || 'personalizada',
        tematica_sugerida: row.tematica_sugerida || undefined,
        incluye_resumen: row.incluye_resumen || undefined,
        imagen_url: row.imagen_url || undefined,
        orden: row.orden !== undefined && row.orden !== null ? Number(row.orden) : (Number(row.altura_cm) || 0),
        activo: row.activo !== false,
        receta_insumos: recetasMap.get(row.id) || []
      }));
    } catch (e) {
      console.warn('Exception in fetchTarifasTamanos:', e);
      return null;
    }
  },

  // 20. Sincronizar Resinas en Supabase
  async saveResina(this: CloudSyncContext, resina: Resina): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(resina.id);
      resina.id = validId;
      const payload = {
        id: validId,
        tipo: resina.tipo,
        marca: resina.marca,
        color: resina.color,
        volumen_l: Number(resina.volumen_l) || 1.0,
        densidad_g_cm3: Number(resina.densidad_g_cm3) || 1.13,
        peso_g: Number(resina.peso_g) || 1130,
        precio_compra: Number(resina.precio_compra) || 89000,
        costo_gramo: Number(resina.costo_gramo) || 78.76,
        velocidad_impresion_mm_h: Number(resina.velocidad_impresion_mm_h) || 20,
        imagen_url: resina.imagen_url || null
      };
      const { error } = await supabase!.from('resinas').upsert(payload, { onConflict: 'id' });
      if (!error) this.broadcastChange('resina', 'upsert');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 20.01 Sincronizar Filamento en Supabase (mapeado exacto a columnas temperatura_extrusor_c / temperatura_cama_c)
  async saveFilamento(this: CloudSyncContext, filamento: Filamento): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(filamento.id);
      filamento.id = validId;
      const payload = {
        id: validId,
        marca: filamento.marca,
        tipo: filamento.tipo,
        color: filamento.color,
        peso_bobina_g: Number(filamento.peso_bobina_g) || 1000,
        precio_compra: Number(filamento.precio_compra) || 85000,
        costo_gramo: Number(filamento.costo_gramo) || 85,
        stock_actual_g: Number(filamento.stock_actual_g ?? 1000),
        temperatura_extrusor_c: filamento.temperatura_nozzle ? Number(filamento.temperatura_nozzle) : 215,
        temperatura_cama_c: filamento.temperatura_bed ? Number(filamento.temperatura_bed) : 60,
        enlace_compra: filamento.enlace_compra || null,
        activo: filamento.activo !== false
      };
      const { error } = await supabase!.from('filamentos').upsert(payload, { onConflict: 'id' });
      if (!error) this.broadcastChange('filamento', 'upsert');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 20.02 Traer Filamentos desde Supabase
  async fetchFilamentos(this: CloudSyncContext): Promise<Filamento[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('filamentos')
        .select('*')
        .order('tipo', { ascending: true });

      if (error) {
        console.warn('Info/Warning fetching filamentos from Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];
      return data
        .map((row: any): Filamento => ({
          id: row.id,
          marca: row.marca || 'Genérico',
          tipo: row.tipo || 'PLA',
          color: row.color || 'Negro',
          peso_bobina_g: Number(row.peso_bobina_g) || 1000,
          precio_compra: Number(row.precio_compra) || 85000,
          costo_gramo: Number(row.costo_gramo) || 85,
          stock_actual_g: row.stock_actual_g !== undefined && row.stock_actual_g !== null ? Number(row.stock_actual_g) : 1000,
          temperatura_nozzle: Number(row.temperatura_extrusor_c ?? row.temperatura_nozzle) || 215,
          temperatura_bed: Number(row.temperatura_cama_c ?? row.temperatura_bed) || 60,
          densidad_g_cm3: Number(row.densidad_g_cm3) || 1.24,
          enlace_compra: row.enlace_compra || '',
          imagen_url: row.imagen_url || '',
          activo: row.activo !== false
        }))
        .sort((a, b) => `${a.marca} ${a.tipo} ${a.color}`.trim().localeCompare(`${b.marca} ${b.tipo} ${b.color}`.trim()));
    } catch (e) {
      console.warn('Exception in fetchFilamentos:', e);
      return null;
    }
  },

  // 20.03 Eliminar Filamento en Supabase
  async deleteFilamento(this: CloudSyncContext, id: string, marcaTipo?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!.from('filamentos').delete().eq('id', id);
      if (!error) {
        this.broadcastChange('filamento', 'delete');
        return true;
      }
      if (marcaTipo) {
        const { error: err2 } = await supabase!.from('filamentos').delete().ilike('tipo', `%${marcaTipo}%`);
        if (!err2) this.broadcastChange('filamento', 'delete');
        return !err2;
      }
      return false;
    } catch (e) {
      return false;
    }
  },

  // 21. Sincronizar Insumos en Supabase (incluye stock_actual y unidad_medida)
  async saveInsumo(this: CloudSyncContext, insumo: Insumo): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(insumo.id);
      insumo.id = validId;
      const payload = {
        id: validId,
        codigo_item: Number(insumo.codigo) || 1,
        nombre: insumo.nombre,
        marca: insumo.marca,
        categoria: insumo.categoria,
        cantidad_presentacion: Number(insumo.presentacion) || 1,
        unidad_medida: insumo.unidad_medida || 'und',
        stock_actual: insumo.stock_actual !== undefined ? Number(insumo.stock_actual) : (Number(insumo.presentacion) || 0),
        costo_total: Number(insumo.costo_total) || 0,
        costo_unitario: Number(insumo.costo_unitario) || 0,
        enlace_compra: insumo.enlace_compra || null,
        descripcion: insumo.descripcion || null,
        imagen_url: insumo.imagen_url || null
      };
      const { error } = await supabase!.from('insumos').upsert(payload, { onConflict: 'id' });
      if (!error) this.broadcastChange('insumo', 'upsert');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 21.04 Traer Maquinaria desde Supabase (con Repuestos y Desglose por Modelo)
  async fetchMaquinas(this: CloudSyncContext): Promise<Maquina[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('maquinas')
        .select('*')
        .order('nombre', { ascending: true });

      if (error) {
        console.warn('Error fetching maquinas from Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];
      return data.map((row: any): Maquina => {
        let repuestosParsed: RepuestoMaquina[] = [];
        if (row.repuestos) {
          try {
            repuestosParsed = typeof row.repuestos === 'string' ? JSON.parse(row.repuestos) : row.repuestos;
          } catch (_) {
            repuestosParsed = [];
          }
        }

        // Si la máquina no tiene repuestos en Supabase, asignar el tarifario de fábrica según modelo
        if (!Array.isArray(repuestosParsed) || repuestosParsed.length === 0) {
          const nom = (row.nombre || '').toLowerCase();
          if (nom.includes('mono 4') || nom.includes('mono 2') || (nom.includes('resina') && !nom.includes('6k'))) {
            repuestosParsed = [
              { id: `rep-${row.id}-fep`, nombre: 'Film FEP / Release Film', costo_compra: 75000, vida_util_horas: 300, costo_hora: 250, costo_minuto: 4.167, activo: true },
              { id: `rep-${row.id}-lcd`, nombre: 'Pantalla LCD 4K Monocromática', costo_compra: 180000, vida_util_horas: 2000, costo_hora: 90, costo_minuto: 1.5, activo: true }
            ];
          } else if (nom.includes('6k') || nom.includes('mono x')) {
            repuestosParsed = [
              { id: `rep-${row.id}-fep6k`, nombre: 'Film FEP Gran Formato', costo_compra: 85000, vida_util_horas: 300, costo_hora: 283.33, costo_minuto: 4.722, activo: true },
              { id: `rep-${row.id}-lcd6k`, nombre: 'Pantalla LCD 6Ks 9.1 pulgadas', costo_compra: 220000, vida_util_horas: 2000, costo_hora: 110, costo_minuto: 1.833, activo: true }
            ];
          } else if (nom.includes('bambu') || nom.includes('p1s') || nom.includes('p2s') || nom.includes('x1')) {
            repuestosParsed = [
              { id: `rep-${row.id}-nozzle`, nombre: 'Hotend & Boquilla Endurecida', costo_compra: 45000, vida_util_horas: 600, costo_hora: 75, costo_minuto: 1.25, activo: true },
              { id: `rep-${row.id}-bed`, nombre: 'Placa Texturada PEI & Lubricación', costo_compra: 40000, vida_util_horas: 1000, costo_hora: 40, costo_minuto: 0.667, activo: true }
            ];
          } else if (nom.includes('kobra') || nom.includes('ender') || nom.includes('fdm') || nom.includes('filamento')) {
            repuestosParsed = [
              { id: `rep-${row.id}-nozzle`, nombre: 'Boquilla Latón 0.4mm', costo_compra: 25000, vida_util_horas: 500, costo_hora: 50, costo_minuto: 0.833, activo: true }
            ];
          }
        }

        const consumo = Number(row.consumo_kwh) || 0.05;
        const costo_minuto_energia = (consumo * 834.0) / 60;
        const costo_minuto_repuestos = repuestosParsed
          .filter(r => r.activo !== false)
          .reduce((sum, r) => sum + (Number(r.costo_minuto) || 0), 0);
        const costo_total_min = costo_minuto_energia + costo_minuto_repuestos;

        let tecnologia = row.tecnologia;
        if (!tecnologia) {
          const nom = (row.nombre || '').toLowerCase() + ' ' + (row.tipo || '').toLowerCase();
          if (nom.includes('fdm') || nom.includes('filamento') || nom.includes('bambu') || nom.includes('kobra') || nom.includes('ender')) {
            tecnologia = 'FDM_FILAMENTO';
          } else if (nom.includes('laser') || nom.includes('láser')) {
            tecnologia = 'CORTE_LASER';
          } else if (nom.includes('cnc') || nom.includes('router')) {
            tecnologia = 'CNC_ROUTER';
          } else {
            tecnologia = 'SLA_RESINA';
          }
        }

        return {
          id: row.id,
          nombre: row.nombre,
          tipo: row.tipo || 'Impresora 3D',
          tecnologia,
          consumo_kwh: consumo,
          costo_minuto: Number(row.costo_minuto) > 0 ? Number(row.costo_minuto) : Number(costo_total_min.toFixed(4)),
          costo_minuto_energia: Number(costo_minuto_energia.toFixed(4)),
          costo_minuto_repuestos: Number(costo_minuto_repuestos.toFixed(4)),
          estado: row.estado || 'Disponible',
          imagen_url: row.imagen_url || undefined,
          repuestos: repuestosParsed,
          precio_compra: row.precio_compra !== undefined ? Number(row.precio_compra) : 0,
          vida_util_horas: row.vida_util_horas !== undefined && Number(row.vida_util_horas) > 0 ? Number(row.vida_util_horas) : 4000,
          mantenimiento_mensual: row.mantenimiento_mensual !== undefined ? Number(row.mantenimiento_mensual) : 0,
          horas_acumuladas: row.horas_acumuladas !== undefined && row.horas_acumuladas !== null ? Number(row.horas_acumuladas) : 0,
          ultimo_mantenimiento_at: row.ultimo_mantenimiento_at || undefined,
          notas_mantenimiento: row.notas_mantenimiento || undefined
        };
      }).sort((a, b) => a.nombre.localeCompare(b.nombre));
    } catch (e) {
      console.warn('Exception in fetchMaquinas:', e);
      return null;
    }
  },

  // 21.05 Sincronizar Maquinaria en Supabase (con repuestos y amortización + fallback defensivo)
  async saveMaquina(this: CloudSyncContext, maquina: Maquina): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const validId = ensureValidUuid(maquina.id);
      maquina.id = validId;

      const basePayload: any = {
        id: validId,
        nombre: maquina.nombre,
        tipo: maquina.tipo || 'Impresora 3D',
        tecnologia: maquina.tecnologia || (maquina.tipo?.toLowerCase().includes('filamento') || maquina.tipo?.toLowerCase().includes('fdm') ? 'FDM_FILAMENTO' : 'SLA_RESINA'),
        consumo_kwh: Number(maquina.consumo_kwh) || 0.05,
        costo_minuto: Number(maquina.costo_minuto) || 0,
        estado: maquina.estado || 'Disponible',
        imagen_url: maquina.imagen_url || null
      };

      const extendedPayload: any = {
        ...basePayload,
        repuestos: Array.isArray(maquina.repuestos) ? maquina.repuestos : [],
        precio_compra: Number(maquina.precio_compra) || 0,
        vida_util_horas: Number(maquina.vida_util_horas) || 4000,
        mantenimiento_mensual: Number(maquina.mantenimiento_mensual) || 0,
        horas_acumuladas: Math.max(0, Number(maquina.horas_acumuladas) || 0),
        ultimo_mantenimiento_at: maquina.ultimo_mantenimiento_at || null,
        notas_mantenimiento: maquina.notas_mantenimiento || null
      };

      let { error } = await supabase!.from('maquinas').upsert(extendedPayload, { onConflict: 'id' });
      if (error && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''))) {
        const retry = await supabase!.from('maquinas').upsert(basePayload, { onConflict: 'id' });
        error = retry.error;
      }
      if (error) {
        console.warn('Error saving maquina in Supabase:', error.message);
        return false;
      }
      this.broadcastChange('maquina', 'upsert');
      return true;
    } catch (e) {
      return false;
    }
  },

  // 21.06 Eliminar Maquinaria en Supabase
  async deleteMaquina(this: CloudSyncContext, id: string, nombre?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      if (UUID_REGEX.test(id)) {
        const { error } = await supabase!.from('maquinas').delete().eq('id', id);
        if (!error) {
          this.broadcastChange('maquina', 'delete');
          return true;
        }
      }
      if (nombre) {
        const { error } = await supabase!.from('maquinas').delete().ilike('nombre', `%${nombre}%`);
        if (!error) this.broadcastChange('maquina', 'delete');
        return !error;
      }
      return false;
    } catch (e) {
      return false;
    }
  },

  // 21.07 Traer Insumos desde Supabase
  async fetchInsumos(this: CloudSyncContext): Promise<Insumo[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('insumos')
        .select('*')
        .order('nombre', { ascending: true });

      if (error) {
        console.warn('Error fetching insumos from Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];
      return data.map((row: any): Insumo => ({
        id: row.id,
        codigo: Number(row.codigo_item || row.codigo) || 1,
        nombre: row.nombre,
        marca: row.marca || 'Genérico',
        categoria: row.categoria || 'General',
        presentacion: Number(row.cantidad_presentacion || row.presentacion) || 1,
        costo_total: Number(row.costo_total) || 0,
        costo_unitario: Number(row.costo_unitario) || 0,
        stock_actual: row.stock_actual !== undefined && row.stock_actual !== null ? Number(row.stock_actual) : undefined,
        permite_fraccion: row.permite_fraccion !== undefined && row.permite_fraccion !== null ? Boolean(row.permite_fraccion) : undefined,
        unidad_medida: row.unidad_medida || undefined,
        enlace_compra: row.enlace_compra || '',
        descripcion: row.descripcion || '',
        imagen_url: row.imagen_url || ''
      }));
    } catch (e) {
      console.warn('Exception in fetchInsumos:', e);
      return null;
    }
  },

  // 21.08 Eliminar Insumo en Supabase
  async deleteInsumo(this: CloudSyncContext, id: string, nombre?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      if (UUID_REGEX.test(id)) {
        const { error } = await supabase!.from('insumos').delete().eq('id', id);
        if (!error) {
          this.broadcastChange('insumo', 'delete');
          return true;
        }
      }
      if (nombre) {
        const { error } = await supabase!.from('insumos').delete().ilike('nombre', `%${nombre}%`);
        if (!error) this.broadcastChange('insumo', 'delete');
        return !error;
      }
      return false;
    } catch (e) {
      return false;
    }
  },

  // 21.09 Traer Resinas desde Supabase
  async fetchResinas(this: CloudSyncContext): Promise<Resina[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('resinas')
        .select('*')
        .order('tipo', { ascending: true });

      if (error) {
        console.warn('Error fetching resinas from Supabase:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];
      return data
        .map((row: any): Resina => ({
          id: row.id,
          tipo: row.tipo,
          marca: row.marca || 'Anycubic',
          color: row.color || 'Gris',
          volumen_l: Number(row.volumen_l) || 1.0,
          densidad_g_cm3: Number(row.densidad_g_cm3) || 1.13,
          peso_g: Number(row.peso_g) || 1130,
          precio_compra: Number(row.precio_compra) || 89000,
          costo_gramo: Number(row.costo_gramo) || 78.76,
          velocidad_impresion_mm_h: Number(row.velocidad_impresion_mm_h) || 20,
          resumen: row.resumen || `${row.tipo} Color ${row.color}`,
          imagen_url: row.imagen_url || ''
        }))
        .sort((a, b) => `${a.tipo} ${a.color}`.trim().localeCompare(`${b.tipo} ${b.color}`.trim()));
    } catch (e) {
      console.warn('Exception in fetchResinas:', e);
      return null;
    }
  },

  // 21.10 Eliminar Resina en Supabase
  async deleteResina(this: CloudSyncContext, id: string, resumen?: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      if (UUID_REGEX.test(id)) {
        const { error } = await supabase!.from('resinas').delete().eq('id', id);
        if (!error) {
          this.broadcastChange('resina', 'delete');
          return true;
        }
      }
      if (resumen) {
        const { error } = await supabase!.from('resinas').delete().ilike('tipo', `%${resumen}%`);
        if (!error) this.broadcastChange('resina', 'delete');
        return !error;
      }
      return false;
    } catch (e) {
      return false;
    }
  },

  // 21.11 Traer Configuración del Taller (Tarifa de Luz, Bancos) desde Supabase
  async fetchConfiguracion(this: CloudSyncContext): Promise<ConfiguracionTaller | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!
        .from('configuracion_taller')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn('Error fetching configuracion_taller:', error.message);
        return null;
      }
      if (!data) return null;
      return {
        tarifa_kwh: Number(data.tarifa_kwh) || 834,
        margen_merma_resina: Number(data.margen_merma_resina) || 1.4,
        margen_merma_fdm: Number(data.margen_merma_fdm) || 5.0,
        telefono_contacto: data.telefono_contacto || '+57 320 2796115',
        telefono_contacto2: data.telefono_contacto2 || '+57 321 7273025',
        correo: data.correo || 'wjgeeks3d@gmail.com',
        instagram: data.instagram || '@wjgeeks3d',
        nequi: data.nequi || '3202796115',
        bre_b: data.bre_b || '0090778625',
        titular_cuenta: data.titular_cuenta || 'WJGEEKS 3D PRO',
        tasa_fallo_sla_pct: data.tasa_fallo_sla_pct !== undefined ? Number(data.tasa_fallo_sla_pct) : 10,
        tasa_fallo_fdm_pct: data.tasa_fallo_fdm_pct !== undefined ? Number(data.tasa_fallo_fdm_pct) : 5,
        gastos_fijos_mensuales: data.gastos_fijos_mensuales !== undefined ? Number(data.gastos_fijos_mensuales) : 0,
        horas_facturables_mes: data.horas_facturables_mes !== undefined && Number(data.horas_facturables_mes) > 0 ? Number(data.horas_facturables_mes) : 160,
        consumibles_sla_por_impresion: data.consumibles_sla_por_impresion !== undefined ? Number(data.consumibles_sla_por_impresion) : 1500,
        precio_minimo_trabajo: data.precio_minimo_trabajo !== undefined ? Number(data.precio_minimo_trabajo) : 15000,
        comision_pasarela_default_pct: data.comision_pasarela_default_pct !== undefined ? Number(data.comision_pasarela_default_pct) : 0,
        modo_margen_default: (data.modo_margen_default === 'markup' ? 'markup' : 'margen_bruto'),
        piso_margen_alerta_pct: data.piso_margen_alerta_pct !== undefined ? Number(data.piso_margen_alerta_pct) : 20,
        whatsapp_gateway_url: data.whatsapp_gateway_url || 'https://wjg.onrender.com',
        whatsapp_auto_send: data.whatsapp_auto_send !== undefined ? Boolean(data.whatsapp_auto_send) : true,
        whatsapp_internal_group_jid: data.whatsapp_internal_group_jid || undefined,
        whatsapp_internal_group_name: data.whatsapp_internal_group_name || undefined,
        whatsapp_grupos_config: (data.whatsapp_grupos_config && typeof data.whatsapp_grupos_config === 'object') ? data.whatsapp_grupos_config : {},
        email_apps_script_url: data.email_apps_script_url || undefined,
        email_auto_send: data.email_auto_send !== undefined ? Boolean(data.email_auto_send) : true,
        razon_social: data.razon_social || data.titular_cuenta || 'WJGEEKS 3D PRO',
        nit_cc: data.nit_cc || '',
        regimen_tributario: data.regimen_tributario || 'Régimen Simple / No Responsable de IVA',
        ciudad: data.ciudad || 'Bogotá D.C., Colombia',
        direccion_notificaciones: data.direccion_notificaciones || '',
        correo_habeas_data: data.correo_habeas_data || data.correo || 'wjgeeks3d@gmail.com',
        sitio_web: data.sitio_web || '',
        dias_garantia_fabrica: data.dias_garantia_fabrica !== undefined && Number(data.dias_garantia_fabrica) > 0 ? Number(data.dias_garantia_fabrica) : 15,
        dias_validez_cotizacion: data.dias_validez_cotizacion !== undefined && Number(data.dias_validez_cotizacion) > 0 ? Number(data.dias_validez_cotizacion) : 15,
        notas_legales_adicionales: data.notas_legales_adicionales || '',
        pos_descuento_stock_default:
          data.pos_descuento_stock_default === 'parcial_al_liquidar' || data.pos_descuento_stock_default === 'ninguno'
            ? data.pos_descuento_stock_default
            : 'inmediato',
        pos_bloquear_sin_descuento: Boolean(data.pos_bloquear_sin_descuento),
        ot_regla_anticipo_50: data.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible'
      };
    } catch (e) {
      console.warn('Exception in fetchConfiguracion:', e);
      return null;
    }
  },

  // 21.12 Guardar Configuración del Taller en Supabase (Con columnas Cotizador 2.0 y fallback defensivo)
  async saveConfiguracion(this: CloudSyncContext, cfg: ConfiguracionTaller): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const basePayload: any = {
        tarifa_kwh: Number(cfg.tarifa_kwh) || 834,
        margen_merma_resina: Number(cfg.margen_merma_resina) || 1.4,
        margen_merma_fdm: Number(cfg.margen_merma_fdm) || 5.0,
        nequi: cfg.nequi || '',
        bre_b: cfg.bre_b || '',
        instagram: cfg.instagram || '',
        correo: cfg.correo || 'wjgeeks3d@gmail.com',
        telefono_contacto: cfg.telefono_contacto || '',
        telefono_contacto2: cfg.telefono_contacto2 || '',
        titular_cuenta: cfg.titular_cuenta || '',
        updated_at: new Date().toISOString()
      };

      const extendedPayload: any = {
        ...basePayload,
        tasa_fallo_sla_pct: cfg.tasa_fallo_sla_pct !== undefined ? Number(cfg.tasa_fallo_sla_pct) : 10,
        tasa_fallo_fdm_pct: cfg.tasa_fallo_fdm_pct !== undefined ? Number(cfg.tasa_fallo_fdm_pct) : 5,
        gastos_fijos_mensuales: Number(cfg.gastos_fijos_mensuales) || 0,
        horas_facturables_mes: Number(cfg.horas_facturables_mes) > 0 ? Number(cfg.horas_facturables_mes) : 160,
        consumibles_sla_por_impresion: cfg.consumibles_sla_por_impresion !== undefined ? Number(cfg.consumibles_sla_por_impresion) : 1500,
        precio_minimo_trabajo: cfg.precio_minimo_trabajo !== undefined ? Number(cfg.precio_minimo_trabajo) : 15000,
        comision_pasarela_default_pct: Number(cfg.comision_pasarela_default_pct) || 0,
        modo_margen_default: cfg.modo_margen_default || 'margen_bruto',
        piso_margen_alerta_pct: cfg.piso_margen_alerta_pct !== undefined ? Number(cfg.piso_margen_alerta_pct) : 20,
        whatsapp_gateway_url: cfg.whatsapp_gateway_url || 'https://wjg.onrender.com',
        whatsapp_auto_send: cfg.whatsapp_auto_send !== undefined ? Boolean(cfg.whatsapp_auto_send) : true,
        whatsapp_internal_group_jid: cfg.whatsapp_internal_group_jid || null,
        whatsapp_internal_group_name: cfg.whatsapp_internal_group_name || null,
        whatsapp_grupos_config: cfg.whatsapp_grupos_config || {},
        email_apps_script_url: cfg.email_apps_script_url || null,
        email_auto_send: cfg.email_auto_send !== undefined ? Boolean(cfg.email_auto_send) : true,
        razon_social: (cfg.razon_social || cfg.titular_cuenta || 'WJGEEKS 3D PRO').trim(),
        nit_cc: (cfg.nit_cc || '').trim(),
        regimen_tributario: (cfg.regimen_tributario || 'Régimen Simple / No Responsable de IVA').trim(),
        ciudad: (cfg.ciudad || 'Bogotá D.C., Colombia').trim(),
        direccion_notificaciones: (cfg.direccion_notificaciones || '').trim(),
        correo_habeas_data: (cfg.correo_habeas_data || cfg.correo || 'wjgeeks3d@gmail.com').trim(),
        sitio_web: (cfg.sitio_web || '').trim(),
        dias_garantia_fabrica: Math.max(1, Number(cfg.dias_garantia_fabrica) || 15),
        dias_validez_cotizacion: Math.max(1, Number(cfg.dias_validez_cotizacion) || 15),
        notas_legales_adicionales: (cfg.notas_legales_adicionales || '').trim(),
        pos_descuento_stock_default: cfg.pos_descuento_stock_default || 'inmediato',
        pos_bloquear_sin_descuento: Boolean(cfg.pos_bloquear_sin_descuento),
        ot_regla_anticipo_50: cfg.ot_regla_anticipo_50 === 'estricto' ? 'estricto' : 'flexible'
      };

      const { data: existing, error: existingErr } = await supabase!
        .from('configuracion_taller')
        .select('id')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingErr) {
        console.warn('Error consultando configuracion_taller antes de guardar:', existingErr.message);
        return false;
      }

      if (existing?.id) {
        let { error } = await supabase!.from('configuracion_taller').update({ ...extendedPayload, id: existing.id }).eq('id', existing.id);
        if (error && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''))) {
          const retry = await supabase!.from('configuracion_taller').update({ ...basePayload, id: existing.id }).eq('id', existing.id);
          error = retry.error;
        }
        if (!error) this.broadcastChange('configuracion', 'upsert');
        return !error;
      } else {
        let { error } = await supabase!.from('configuracion_taller').insert([extendedPayload]);
        if (error && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''))) {
          const retry = await supabase!.from('configuracion_taller').insert([basePayload]);
          error = retry.error;
        }
        if (!error) this.broadcastChange('configuracion', 'upsert');
        return !error;
      }
    } catch (e) {
      console.warn('Exception saving configuracion_taller:', e);
      return false;
    }
  },

  // 21.13 Traer Tarifas de Personal desde Supabase (Unificado canónicamente con usuarios_taller)
  async fetchTarifasPersonal(this: CloudSyncContext): Promise<Personal[] | null> {
    if (!this.isAvailable()) return null;
    try {
      let { data, error } = await supabase!
        .from('usuarios_taller')
        .select('id, nombre, rol, area_responsabilidad, costo_hora, costo_minuto, aplica_mano_obra, activo')
        .order('nombre', { ascending: true });

      if (error && (error.code === '42703' || error.code === 'PGRST204' || /column/i.test(error.message || ''))) {
        const retry = await supabase!
          .from('usuarios_taller')
          .select('id, nombre, rol, costo_hora, costo_minuto, activo')
          .order('nombre', { ascending: true });
        data = retry.data as any;
        error = retry.error;
      }

      if (error) {
        console.warn('Error fetching personal unificado desde usuarios_taller:', error.message);
        return null;
      }
      if (!data || data.length === 0) return [];

      const inferArea = (nom?: string, area?: string | null) => {
        if (area && area.trim()) return area.trim();
        const n = (nom || '').toLowerCase();
        if (n.includes('germ')) return 'Aplicación, Backoffice, Ventas y Redes';
        if (n.includes('juan')) return 'Encargado del Taller (Impresión 3D y Mantenimiento)';
        if (n.includes('wendy')) return 'Pintura, Acabados y Redes';
        return 'Operador Multifunción';
      };

      return (data as any[])
        .filter(row => row.activo !== false)
        .map((row: any): Personal => {
          const costoHora = Number(row.costo_hora) > 0 ? Number(row.costo_hora) : 10000;
          const costoMin = Number(row.costo_minuto) > 0 ? Number(row.costo_minuto) : Number((costoHora / 60).toFixed(2));
          return {
            id: row.id,
            nombre: row.nombre || 'Operador',
            rol: row.rol || row.nombre || 'ADMIN_COBRANZAS',
            area_responsabilidad: inferArea(row.nombre, row.area_responsabilidad),
            aplica_mano_obra: row.aplica_mano_obra !== undefined ? Boolean(row.aplica_mano_obra) : true,
            costo_hora: costoHora,
            costo_minuto: costoMin
          };
        });
    } catch (e) {
      return null;
    }
  },

  // 21.14 Guardar Tarifa de Personal en Supabase (Actualiza costo_hora y costo_minuto en usuarios_taller)
  async saveTarifaPersonal(this: CloudSyncContext, p: Personal): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.id);
      const baseUpdate = {
        costo_hora: p.costo_hora,
        costo_minuto: p.costo_minuto
      };
      const extendedUpdate = {
        ...baseUpdate,
        ...(p.area_responsabilidad ? { area_responsabilidad: p.area_responsabilidad } : {}),
        ...(p.aplica_mano_obra !== undefined ? { aplica_mano_obra: p.aplica_mano_obra } : {})
      };

      const applyFilter = (q: any) => (isUuid ? q.eq('id', p.id) : q.ilike('rol', `%${p.rol}%`));
      let { error } = await applyFilter(supabase!.from('usuarios_taller').update(extendedUpdate));
      if (error && (error.code === '42703' || error.code === 'PGRST204' || /column/i.test(error.message || ''))) {
        const retry = await applyFilter(supabase!.from('usuarios_taller').update(baseUpdate));
        error = retry.error;
      }
      if (!error) this.broadcastChange('personal', 'upsert');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 21.15 Eliminar Tarifa de Personal en Supabase (Mantiene integridad de usuarios_taller)
  async deleteTarifaPersonal(this: CloudSyncContext, _id: string): Promise<boolean> {
    return true;
  },

  // 21.16 Traer Proveedores desde Supabase
  async fetchProveedores(this: CloudSyncContext): Promise<Proveedor[] | null> {
    if (!this.isAvailable()) return null;
    try {
      const { data, error } = await supabase!.from('proveedores').select('*').order('nombre', { ascending: true });
      if (error) return null;
      if (!data || data.length === 0) return [];
      return data.map((row: any): Proveedor => ({
        id: row.id,
        nombre: row.nombre,
        contacto: row.contacto || '',
        telefono: row.telefono || '',
        rubro: row.rubro || 'Insumos 3D',
        enlace_web: row.enlace_web || ''
      })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    } catch (e) {
      return null;
    }
  },

  // 21.17 Guardar Proveedor en Supabase
  async saveProveedor(this: CloudSyncContext, pr: Proveedor): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const payload = {
        id: pr.id,
        nombre: pr.nombre,
        contacto: pr.contacto || null,
        telefono: pr.telefono || null,
        rubro: pr.rubro || 'Insumos 3D',
        enlace_web: pr.enlace_web || null
      };
      const { error } = await supabase!.from('proveedores').upsert(payload, { onConflict: 'id' });
      if (!error) this.broadcastChange('catalogo', 'upsert');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 21.18 Eliminar Proveedor en Supabase
  async deleteProveedor(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!.from('proveedores').delete().eq('id', id);
      if (!error) this.broadcastChange('catalogo', 'delete');
      return !error;
    } catch (e) {
      return false;
    }
  },

  // 21.20 Guardar Tarifa por Tamaño / Kit en Supabase (incluye receta de insumos)
  async saveTarifaTamano(this: CloudSyncContext, tarifa: TarifaTamano): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const basePayload = {
        id: tarifa.id,
        altura_cm: tarifa.altura_cm ?? null,
        precio_sugerido: tarifa.precio_sugerido ?? null,
        descripcion: tarifa.descripcion || null,
        tiempo_estimado: tarifa.tiempo_estimado || null
      };
      const extendedPayload = {
        ...basePayload,
        categoria_id: tarifa.categoria_id || 'cat-figuras-personalizadas',
        categoria_slug: tarifa.categoria_slug || 'figuras_personalizadas',
        nombre: tarifa.nombre || null,
        variante: tarifa.variante || 'personalizada',
        tematica_sugerida: tarifa.tematica_sugerida || null,
        incluye_resumen: tarifa.incluye_resumen || null,
        imagen_url: tarifa.imagen_url || null,
        orden: tarifa.orden ?? (tarifa.altura_cm || 0),
        activo: tarifa.activo !== false,
        updated_at: new Date().toISOString()
      };

      let { error } = await supabase!.from('tarifas_tamanos').upsert(extendedPayload, { onConflict: 'id' });
      if (error && (error.code === 'PGRST204' || error.code === '42703' || /column/i.test(error.message || ''))) {
        const retry = await supabase!.from('tarifas_tamanos').upsert(basePayload, { onConflict: 'id' });
        error = retry.error;
      }
      if (error) {
        console.warn('Error saving tarifa_tamano in Supabase:', error.message);
        return false;
      }

      if (tarifa.receta_insumos !== undefined) {
        try {
          await supabase!.from('tarifario_receta_insumos').delete().eq('tarifa_id', tarifa.id);
          if (tarifa.receta_insumos.length > 0) {
            const recetaRows = tarifa.receta_insumos.map(r => ({
              id: r.id || `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              tarifa_id: tarifa.id,
              insumo_id: r.insumo_id && UUID_REGEX.test(r.insumo_id) ? r.insumo_id : null,
              insumo_nombre: r.insumo_nombre,
              cantidad: Number(r.cantidad) || 0,
              unidad: r.unidad || 'und',
              notas: r.notas || null
            }));
            await supabase!.from('tarifario_receta_insumos').insert(recetaRows);
          }
        } catch (recErr) {
          console.warn('Error syncing tarifario_receta_insumos:', recErr);
        }
      }

      this.broadcastChange('catalogo', 'upsert');
      return true;
    } catch (e) {
      return false;
    }
  },

  // 21.21 Eliminar Tarifa por Tamaño en Supabase
  async deleteTarifaTamano(this: CloudSyncContext, id: string): Promise<boolean> {
    if (!this.isAvailable()) return false;
    try {
      const { error } = await supabase!.from('tarifas_tamanos').delete().eq('id', id);
      if (!error) this.broadcastChange('catalogo', 'delete');
      return !error;
    } catch (e) {
      return false;
    }
  }
};
