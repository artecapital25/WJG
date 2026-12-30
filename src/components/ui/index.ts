/**
 * Design System Oficial WJGEEKS 3D PRO — Fuente Única de Primitives UI
 */
export { WjgButton, type WjgButtonProps, type WjgButtonVariant, type WjgButtonSize } from './primitives/WjgButton';
export { WjgLinkButton, type WjgLinkButtonProps } from './primitives/WjgLinkButton';
export { WjgSearchInput, type WjgSearchInputProps } from './primitives/WjgSearchInput';
export { WjgNumberInput, type WjgNumberInputProps } from './primitives/WjgNumberInput';
export { WjgTextInput, WjgTextArea, type WjgTextInputProps, type WjgTextAreaProps } from './primitives/WjgTextInput';
export { WjgModal, type WjgModalProps } from './primitives/WjgModal';
export { WjgConfirmModal, type WjgConfirmModalProps } from './primitives/WjgConfirmModal';
export { WjgBadge, type WjgBadgeProps, type WjgBadgeVariant } from './primitives/WjgBadge';
export { WjgCard, type WjgCardProps } from './primitives/WjgCard';
export { WjgAlertSurface, type WjgAlertSurfaceProps } from './primitives/WjgAlertSurface';
export { WjgProgressBar, type WjgProgressBarProps } from './primitives/WjgProgressBar';
export { WjgAlertBanner, type WjgAlertBannerProps } from './primitives/WjgAlertBanner';
export {
  type WjgAlertTone,
  type WjgAlertTokens,
  type AlertThresholdsConfig,
  type ProgressScaleStyle,
  type ResolvedAlertState,
  DEFAULT_ALERT_THRESHOLDS,
  ALERT_TONE_TOKENS,
  getAlertSurfaceClassName,
  resolveProgressScale,
  resolveStockAlert,
  resolvePaymentAlert,
  resolveTaskAlert,
  resolveSupplyRequestAlert,
  resolveWorkOrderAlert,
  resolveCalendarEventAlert,
} from './alertSystem';
export { WjgSectionHeader, type WjgSectionHeaderProps } from './primitives/WjgSectionHeader';
export { WjgTabs, type WjgTabsProps, type WjgTabOption } from './primitives/WjgTabs';
export { WjgEmptyState, type WjgEmptyStateProps } from './primitives/WjgEmptyState';
export { WjgSwitch, type WjgSwitchProps } from './primitives/WjgSwitch';
export { WjgStatCard, type WjgStatCardProps } from './primitives/WjgStatCard';
export { WjgSelect, type WjgSelectProps, type WjgSelectOption } from './WjgSelect';
export { WjgActionMenu, type WjgActionMenuProps, type WjgActionMenuItem, type WjgActionMenuTone } from './primitives/WjgActionMenu';
export { WjgScrollToTopButton, type WjgScrollToTopButtonProps } from './primitives/WjgScrollToTopButton';
export { toast } from './ToastProvider';
