export interface ConfirmActionRequest {
  title: string;
  message: string;
  confirmText?: string;
  variant?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void | Promise<void>;
}

export interface ZoomImageRequest {
  url: string;
  title: string;
}
