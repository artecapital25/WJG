import React from 'react';
import { ConfiguracionTaller, Insumo, TarifaTamano, TarifarioCategoria } from '../../types';
import {
  TarifaSelectionPayload,
  TarifarioPickerModal
} from '../../features/tarifario';

interface TarifarioModalProps {
  isOpen: boolean;
  onClose: () => void;
  tarifas: TarifaTamano[];
  categorias?: TarifarioCategoria[];
  insumos?: Insumo[];
  config?: ConfiguracionTaller | null;
  onSelectTarifa: (tarifa: TarifaTamano, extras?: TarifaSelectionPayload) => void;
  onNavigateToCatalogos?: () => void;
  initialTematica?: string;
}

export const TarifarioModal: React.FC<TarifarioModalProps> = ({
  isOpen,
  onClose,
  tarifas,
  categorias,
  insumos,
  config,
  onSelectTarifa,
  onNavigateToCatalogos,
  initialTematica
}) => {
  return (
    <TarifarioPickerModal
      isOpen={isOpen}
      onClose={onClose}
      tarifas={tarifas}
      categorias={categorias}
      insumos={insumos}
      config={config}
      onSelectTarifa={onSelectTarifa}
      onNavigateToCatalogos={onNavigateToCatalogos}
      initialTematica={initialTematica}
    />
  );
};
