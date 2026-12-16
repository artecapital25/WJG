import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { scrollToPageTop, shouldShowScrollTopButton } from '../../../utils/scrollHelper';

export interface WjgScrollToTopButtonProps {
  threshold?: number;
  label?: string;
}

export const WjgScrollToTopButton: React.FC<WjgScrollToTopButtonProps> = ({
  threshold = 240,
  label = 'Subir',
}) => {
  const [visible, setVisible] = useState<boolean>(() =>
    typeof window !== 'undefined' ? shouldShowScrollTopButton(window.scrollY, threshold) : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleScroll = () => {
      setVisible(shouldShowScrollTopButton(window.scrollY, threshold));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [threshold]);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="wjg-scroll-top-fab"
      aria-label="Subir al inicio de la página"
      title="Subir al inicio de la página"
      onClick={() => scrollToPageTop({ behavior: 'smooth' })}
    >
      <ArrowUp size={17} strokeWidth={2.5} />
      <span className="wjg-scroll-top-label">{label}</span>
    </button>
  );
};
