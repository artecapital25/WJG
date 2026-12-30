import React from 'react';
import {
  WJG_BUTTON_SIZE_CLASSES,
  WJG_BUTTON_VARIANT_CLASSES,
  type WjgButtonSize,
  type WjgButtonVariant,
} from './WjgButton';

export interface WjgLinkButtonProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: WjgButtonVariant;
  size?: WjgButtonSize;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const WjgLinkButton: React.FC<WjgLinkButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  style,
  target,
  rel,
  ...rest
}) => {
  const classes = ['btn', WJG_BUTTON_VARIANT_CLASSES[variant], WJG_BUTTON_SIZE_CLASSES[size], className]
    .filter(Boolean)
    .join(' ');

  const resolvedRel = target === '_blank' ? (rel ?? 'noopener noreferrer') : rel;

  return (
    <a
      target={target}
      rel={resolvedRel}
      className={classes}
      style={{
        textDecoration: 'none',
        ...(fullWidth ? { width: '100%' } : {}),
        ...style,
      }}
      {...rest}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </a>
  );
};
