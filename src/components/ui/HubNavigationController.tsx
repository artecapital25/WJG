import React from 'react';
import { TabType } from '../../types';
import { HubType } from './BottomNavBar';

interface SubTabConfig {
  id: TabType;
  label: string;
}

const HUB_SUBTABS: Record<HubType, SubTabConfig[]> = {
  inicio: [],
  ventas: [
    { id: 'cotizador', label: 'Cotizador 3D' },
    { id: 'cotizaciones', label: 'Cotizaciones' },
    { id: 'pos', label: 'POS Express' },
    { id: 'radar_comercial', label: '🎯 Seguimiento Comercial' },
    { id: 'whatsapp_comercial', label: '💬 WhatsApp Comercial' },
    { id: 'envios', label: '📦 Envíos Nacionales' },
  ],
  taller: [
    { id: 'workflow', label: 'Kanban OTs' },
    { id: 'tareas', label: 'Tareas Taller' },
    { id: 'stock', label: 'Stock' },
    { id: 'materiales', label: '🧵 Materiales & Filamentos' },
    { id: 'stl', label: 'Visor STL' },
    { id: 'calendario', label: 'Calendario' },
    { id: 'seguimiento', label: 'Rastreo' },
  ],
  finanzas: [
    { id: 'analitica', label: '📊 KPIs & Analítica' },
    { id: 'cuentas', label: '💳 Cobranzas' },
    { id: 'finanzas', label: '📒 Finanzas & Cerrados' },
    { id: 'plan', label: '📋 Plan WJG' },
  ],
  gestion: [
    { id: 'tareas', label: 'Equipo & S.O.S' },
    { id: 'usuarios', label: 'Personal' },
    { id: 'directorio', label: '👥 Directorio (Clientes & Prov.)' },
    { id: 'plantillas', label: '💬 Plantillas' },
    { id: 'marketing', label: 'Marketing IA' },
    { id: 'manual', label: '📘 Manual & KPIs' },
    { id: 'catalogos', label: '⚙️ Ajustes Taller' },
  ],
  herramientas: [
    { id: 'herramientas', label: '🧮 Suite 3D & Apps' },
    { id: 'stl', label: '📦 Visor STL' },
  ],
};

interface HubNavigationControllerProps {
  activeHub: HubType;
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
}

export const HubNavigationController: React.FC<HubNavigationControllerProps> = ({
  activeHub,
  activeTab,
  onSelectTab,
}) => {
  const subtabs = HUB_SUBTABS[activeHub] || [];

  if (activeHub === 'inicio' || subtabs.length === 0) {
    return null;
  }

  return (
    <div className="hub-subtabs-bar" role="tablist" aria-label="Subpestañas de sección">
      {subtabs.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`wjg-hub-subtab${isActive ? ' is-active' : ''}`}
            onClick={() => onSelectTab(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};
