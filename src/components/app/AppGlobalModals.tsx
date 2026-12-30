import React from 'react';
import { toast } from '../ui/ToastProvider';
import { StaffLoginModal } from '../auth/StaffLoginModal';
import { CambiarPinModal } from '../auth/CambiarPinModal';
import { ModalProduccionInterna } from '../produccionInterna/ModalProduccionInterna';
import { StorageService } from '../../services/storageService';
import { CloudSyncService } from '../../services/cloudSyncService';
import type {
  ConfiguracionTaller,
  Cotizacion,
  Filamento,
  GoogleCalendarStatus,
  Maquina,
  OrdenTrabajo,
  RegistroProduccionInterna,
  Resina,
  VentaExpress
} from '../../types';
import type { UsuarioTaller } from '../../types/usuarios.types';

const BackupDriveModal = React.lazy(() => import('../backup/BackupDriveModal').then(m => ({ default: m.BackupDriveModal })));
const DailyBriefingModal = React.lazy(() => import('../admin/DailyBriefingModal').then(m => ({ default: m.DailyBriefingModal })));
const WhatsAppConnectModal = React.lazy(() => import('../whatsapp/WhatsAppConnectModal').then(m => ({ default: m.WhatsAppConnectModal })));
const GoogleCalendarConnectModal = React.lazy(() => import('../calendar/GoogleCalendarConnectModal').then(m => ({ default: m.GoogleCalendarConnectModal })));

interface AppGlobalModalsProps {
  showBackupModal: boolean;
  setShowBackupModal: (v: boolean) => void;
  cloudSyncStatus: 'connected' | 'syncing' | 'offline';
  showStaffModal: boolean;
  setShowStaffModal: (v: boolean) => void;
  onStaffLoginSuccess: (userLabel: string) => void;
  onStaffLogout: () => Promise<void>;
  isStaffAuthenticated: boolean;
  staffUser: string | null;
  showDailyBriefingModal: boolean;
  setShowDailyBriefingModal: (v: boolean) => void;
  config: ConfiguracionTaller;
  setConfig: React.Dispatch<React.SetStateAction<ConfiguracionTaller>>;
  usuariosTaller: UsuarioTaller[];
  cotizaciones: Cotizacion[];
  ventasExpress: VentaExpress[];
  ordenes: OrdenTrabajo[];
  showWhatsAppModal: boolean;
  setShowWhatsAppModal: (v: boolean) => void;
  showModalProduccionInterna: boolean;
  setShowModalProduccionInterna: (v: boolean) => void;
  filamentos: Filamento[];
  resinas: Resina[];
  maquinas: Maquina[];
  produccionesInternas: RegistroProduccionInterna[];
  onGuardarProduccionInterna: (reg: RegistroProduccionInterna, descontarStock: boolean) => void;
  onEliminarProduccionInterna: (id: string) => void;
  showGoogleCalendarModal: boolean;
  setShowGoogleCalendarModal: (v: boolean) => void;
  googleCalendarStatus: GoogleCalendarStatus | null;
  onRefreshGoogleStatus: () => Promise<void>;
  onPullGoogleEvents: () => Promise<void>;
  showChangePinModal: boolean;
  setShowChangePinModal: (v: boolean) => void;
  currentUserId: string;
  currentUserNombre: string;
  onCambiarPinInterno: (id: string, pinActual: string, pinNuevo: string) => Promise<{ success: boolean; message: string }>;
  onRecuperarPin: (cedula: string, telefono: string, pinNuevo: string) => Promise<{ success: boolean; message: string }>;
}

export const AppGlobalModals: React.FC<AppGlobalModalsProps> = ({
  showBackupModal,
  setShowBackupModal,
  cloudSyncStatus,
  showStaffModal,
  setShowStaffModal,
  onStaffLoginSuccess,
  onStaffLogout,
  isStaffAuthenticated,
  staffUser,
  showDailyBriefingModal,
  setShowDailyBriefingModal,
  config,
  setConfig,
  usuariosTaller,
  cotizaciones,
  ventasExpress,
  ordenes,
  showWhatsAppModal,
  setShowWhatsAppModal,
  showModalProduccionInterna,
  setShowModalProduccionInterna,
  filamentos,
  resinas,
  maquinas,
  produccionesInternas,
  onGuardarProduccionInterna,
  onEliminarProduccionInterna,
  showGoogleCalendarModal,
  setShowGoogleCalendarModal,
  googleCalendarStatus,
  onRefreshGoogleStatus,
  onPullGoogleEvents,
  showChangePinModal,
  setShowChangePinModal,
  currentUserId,
  currentUserNombre,
  onCambiarPinInterno,
  onRecuperarPin
}) => {
  return (
    <>
      {/* Modal de Respaldos y Google Drive */}
      <React.Suspense fallback={null}>
        <BackupDriveModal
          isOpen={showBackupModal}
          onClose={() => setShowBackupModal(false)}
          cloudStatus={cloudSyncStatus}
        />
      </React.Suspense>

      {/* Modal de Autenticación de Personal Staff */}
      <StaffLoginModal
        isOpen={showStaffModal}
        onClose={() => setShowStaffModal(false)}
        onLoginSuccess={onStaffLoginSuccess}
        onLogout={onStaffLogout}
        isAuthenticated={isStaffAuthenticated}
        currentUser={staffUser}
      />

      {/* Modal de Daily Briefing y Monitor de WhatsApp */}
      <React.Suspense fallback={null}>
        <DailyBriefingModal
          isOpen={showDailyBriefingModal}
          onClose={() => setShowDailyBriefingModal(false)}
          config={config}
          usuarios={usuariosTaller}
          cotizaciones={cotizaciones}
          ventasExpress={ventasExpress}
          ordenes={ordenes}
          onSuccessDispatch={() => {
            toast.success('Daily Briefing despachado al equipo por WhatsApp y Correo');
          }}
        />
      </React.Suspense>

      {/* Modal de Conexión de WhatsApp y Correo Oficial */}
      <React.Suspense fallback={null}>
        <WhatsAppConnectModal
          isOpen={showWhatsAppModal}
          onClose={() => setShowWhatsAppModal(false)}
          config={config}
          usuarios={usuariosTaller}
          onUpdateConfig={cfg => {
            setConfig(cfg);
            StorageService.saveConfig(cfg);
            CloudSyncService.saveConfiguracion(cfg);
          }}
        />
      </React.Suspense>

      {/* Modal de Producción Interna, Pruebas & Exhibición */}
      <ModalProduccionInterna
        isOpen={showModalProduccionInterna}
        onClose={() => setShowModalProduccionInterna(false)}
        filamentos={filamentos}
        resinas={resinas}
        maquinas={maquinas}
        config={config}
        producciones={produccionesInternas}
        onGuardarProduccion={onGuardarProduccionInterna}
        onEliminarProduccion={onEliminarProduccionInterna}
      />

      {/* Modal de Conexión Google Calendar & Meet */}
      <React.Suspense fallback={null}>
        <GoogleCalendarConnectModal
          isOpen={showGoogleCalendarModal}
          onClose={() => setShowGoogleCalendarModal(false)}
          status={googleCalendarStatus}
          usuarios={usuariosTaller}
          onRefreshStatus={onRefreshGoogleStatus}
          onPullGoogleEvents={onPullGoogleEvents}
        />
      </React.Suspense>

      {/* Modal de Cambio de PIN de Operador */}
      <CambiarPinModal
        isOpen={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
        mode="internal"
        usuarioId={currentUserId}
        usuarioNombre={currentUserNombre}
        onCambiarPinInterno={onCambiarPinInterno}
        onRecuperarPin={onRecuperarPin}
      />
    </>
  );
};
