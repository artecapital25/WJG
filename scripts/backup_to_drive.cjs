/**
 * Script de Respaldo Automatizado WJGEEKS 3D PRO -> Google Drive / Local (v3.0)
 * Cubre las 31 tablas operativas de Supabase con paginación por lotes.
 * Ejecutar con: npm run backup
 */

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Leer variables de entorno desde .env y .env.local
function loadEnv() {
  const env = {};
  for (const filename of ['.env', '.env.local']) {
    const envPath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(envPath)) continue;
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [key, ...vals] = trimmed.split('=');
        env[key.trim()] = vals.join('=').trim().replace(/^["']|["']$/g, '');
      }
    });
  }
  return env;
}

const TABLAS_RESPALDO = [
  'configuracion_taller',
  'clientes',
  'resinas',
  'filamentos',
  'maquinas',
  'insumos',
  'proveedores',
  'productos_stock',
  'tarifario_categorias',
  'tarifas_tamanos',
  'tarifario_receta_insumos',
  'usuarios_taller',
  'cotizaciones',
  'cotizacion_items',
  'estados_ot',
  'ordenes_trabajo',
  'historial_estados_ot',
  'archivos_stl',
  'consumos_reales_produccion',
  'produccion_interna',
  'ventas_express',
  'abonos_pagos',
  'egresos_taller',
  'tareas_equipo',
  'tarea_avances',
  'solicitudes_insumos',
  'calendar_events',
  'registro_notificaciones',
  'plantillas_mensajes',
  'herramientas_links',
  'backlog_mejoras_empresa'
];

// Excluidas deliberadamente por contener credenciales/llaves de sesión de terceros
const TABLAS_EXCLUIDAS_SEGURIDAD = [
  'whatsapp_baileys_sessions',
  'google_calendar_connections'
];

async function fetchAllRowsPaginated(supabase, tabla) {
  const PAGE_SIZE = 1000;
  let from = 0;
  const rows = [];

  while (true) {
    const { data, error } = await supabase
      .from(tabla)
      .select('*')
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return { rows, error };
    }

    if (Array.isArray(data) && data.length > 0) {
      rows.push(...data);
    }

    if (!Array.isArray(data) || data.length < PAGE_SIZE) {
      break;
    }

    from += PAGE_SIZE;
  }

  return { rows, error: null };
}

async function runBackup() {
  console.log('\n======================================================');
  console.log('🚀 WJGEEKS 3D PRO - COPIA DE SEGURIDAD INTEGRAL (v3.0)');
  console.log('======================================================\n');

  const env = loadEnv();
  const supabaseUrl = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://brjzpbqxjakihpsbkqfh.supabase.co';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '';
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  const supabaseKey = serviceRoleKey || anonKey;

  const backupData = {
    version: '3.0',
    empresa: 'WJGEEKS 3D PRO',
    timestamp: new Date().toISOString(),
    fecha_legible: new Date().toLocaleString('es-CO'),
    total_tablas_configuradas: TABLAS_RESPALDO.length,
    tablas_excluidas_por_seguridad: TABLAS_EXCLUIDAS_SEGURIDAD,
    tablas: {}
  };

  if (supabaseUrl && supabaseKey) {
    console.log(`📡 Conectando a Supabase (${supabaseUrl})...`);
    console.log(
      serviceRoleKey
        ? '🔐 Autenticación de respaldo: SUPABASE_SERVICE_ROLE_KEY (acceso completo tras RLS estricto).'
        : '⚠️ Autenticación de respaldo: VITE_SUPABASE_ANON_KEY (para respaldos completos tras activar Ola 1B define SUPABASE_SERVICE_ROLE_KEY).'
    );

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    for (const tabla of TABLAS_RESPALDO) {
      try {
        const { rows, error } = await fetchAllRowsPaginated(supabase, tabla);
        if (error) {
          console.log(`  ⚠️  Tabla '${tabla}': ${error.message}`);
          backupData.tablas[tabla] = [];
        } else {
          console.log(`  ✓ Tabla '${tabla}': ${rows.length} registros extraídos.`);
          backupData.tablas[tabla] = rows;
        }
      } catch (err) {
        console.log(`  ⚠️  Error leyendo tabla '${tabla}':`, err.message);
        backupData.tablas[tabla] = [];
      }
    }
  } else {
    console.log('⚠️ No se encontraron credenciales de Supabase (VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) en .env.');
  }

  // Guardar archivo en carpeta /backups (excluida en .gitignore)
  const backupsDir = path.resolve(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '-');
  const filename = `WJGEEKS_Backup_${dateStr}_${timeStr}.json`;
  const targetPath = path.join(backupsDir, filename);

  fs.writeFileSync(targetPath, JSON.stringify(backupData, null, 2), 'utf-8');
  const stats = fs.statSync(targetPath);
  const sizeKb = (stats.size / 1024).toFixed(1);

  console.log('\n------------------------------------------------------');
  console.log('✅ ¡Copia de seguridad v3.0 generada con éxito!');
  console.log(`📁 Archivo: ${targetPath}`);
  console.log(`📊 Tablas incluidas: ${TABLAS_RESPALDO.length} | Tamaño: ${sizeKb} KB`);
  console.log('------------------------------------------------------\n');
}

runBackup().catch(err => {
  console.error('❌ Error fatal generando backup:', err);
  process.exit(1);
});
