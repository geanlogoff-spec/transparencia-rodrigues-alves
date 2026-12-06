import React, { useState } from 'react';
import { usePlatformTheme } from '../context/ThemeContext';

export type MinimalisticIconName =
  | 'dashboard'
  | 'charts'
  | 'users'
  | 'compare'
  | 'report'
  | 'upload'
  | 'money-gross'
  | 'money-net'
  | 'shield-tax'
  | 'scale-avg'
  | 'badge-star'
  | 'search'
  | 'filter'
  | 'reset'
  | 'xray'
  | 'csv'
  | 'excel'
  | 'pdf'
  | 'brand'
  | 'building'
  | 'check'
  | 'alert'
  | 'close'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'columns'
  | 'trash'
  | 'sparkles-sample'
  | 'menu'
  | 'list'
  | 'grid'
  | 'lock'
  | 'key'
  | 'eye'
  | 'logout'
  | 'globe'
  | 'mail';

export interface AppIconProps {
  name: MinimalisticIconName;
  size?: number;
  /** Permite que o card ou botão pai acione a animação no hover do container */
  isHovered?: boolean;
  /** Envolve o ícone em um container sutil (#e2fff9 ou #c9f0e0) da identidade visual */
  withContainer?: boolean;
  containerVariant?: 'subtle' | 'active' | 'solid';
  containerSize?: 'sm' | 'md' | 'lg';
  primaryColor?: string;
  accentColor?: string;
  className?: string;
  /** URL opcional caso um JSON externo específico do AnimatedIcons.co seja fornecido */
  externalJsonSrc?: string;
  /** Desativa estado de hover e micro-animações em botões de toque mobile */
  disableHoverAnimation?: boolean;
}

/**
 * Componente oficial de Iconografia Minimalistic (Animated Icons — https://animatedicons.co/icons/minimalistic?type=free).
 * - Traço principal em #122620 / #4A635B e detalhes/destaques em #7ec195.
 * - Animação sutil acionada exclusivamente no hover (ou interação do card/botão pai),
 *   sem loops infinitos simultâneos.
 * - Suporta Web Component <animated-icons> quando externalJsonSrc é fornecido, com
 *   renderização SVG animada nativa no estilo exato Minimalistic Duotone para funcionamento
 *   instantâneo e 100% resiliente offline.
 */
export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 20,
  isHovered = false,
  withContainer = false,
  containerVariant = 'subtle',
  containerSize = 'md',
  primaryColor: rawPrimaryColor = '#E2EFE9',
  accentColor: rawAccentColor = '#7ec195',
  className = '',
  externalJsonSrc,
  disableHoverAnimation = false,
}) => {
  const { isLight } = usePlatformTheme();
  const [selfHovered, setSelfHovered] = useState(false);
  const active = !disableHoverAnimation && (isHovered || selfHovered);

  const mapLightColor = (color: string, isAccent: boolean): string => {
    if (!isLight) return color;
    const norm = color.toLowerCase();
    if (norm === '#7ec195' || norm === '#97d1ae' || norm === '#b0e0c7') {
      return '#EA580C';
    }
    if (norm === '#e2efe9' || norm === '#f3f7f5') {
      return isAccent ? '#EA580C' : '#181411';
    }
    if (norm === '#d2e2da' || norm === '#94a8a0') {
      return '#6B635C';
    }
    if (norm === '#06110d' || norm === '#122620') {
      return '#FFFFFF';
    }
    if (norm === '#f87171') {
      return '#DC2626';
    }
    return color;
  };

  const primaryColor = mapLightColor(rawPrimaryColor, false);
  const accentColor = mapLightColor(rawAccentColor, true);

  const containerDimensions =
    containerSize === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : containerSize === 'lg'
        ? 'w-12 h-12 rounded-2xl'
        : 'w-10 h-10 rounded-xl';

  const containerColors =
    containerVariant === 'active' || active
      ? 'glass-icon-shell-active'
      : containerVariant === 'solid'
        ? 'bg-[#7ec195]/20 backdrop-blur-md border border-[#7ec195]/70 shadow-[0_0_20px_rgba(126,193,149,0.28)]'
        : 'glass-icon-shell group-hover:border-[#7ec195]/50 group-hover:shadow-[0_0_20px_rgba(126,193,149,0.24)]';

  const renderMinimalisticSvg = () => {
    switch (name) {
      case 'dashboard':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3"
              y="3"
              width="8"
              height="8"
              rx="2"
              fill={accentColor}
              fillOpacity="0.32"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <rect
              x="13"
              y="3"
              width="8"
              height="5"
              rx="1.75"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-up"
            />
            <rect
              x="13"
              y="10"
              width="8"
              height="11"
              rx="2"
              fill={accentColor}
              fillOpacity="0.2"
              stroke={accentColor}
              strokeWidth="1.5"
              className="ai-anim-down"
            />
            <rect
              x="3"
              y="13"
              width="8"
              height="8"
              rx="2"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
          </svg>
        );

      case 'charts':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3 20H21"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <rect
              x="5"
              y="11"
              width="3.5"
              height="6.5"
              rx="1"
              fill={accentColor}
              fillOpacity="0.35"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-bar-1"
            />
            <rect
              x="10.25"
              y="6"
              width="3.5"
              height="11.5"
              rx="1"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-bar-2"
            />
            <rect
              x="15.5"
              y="8.5"
              width="3.5"
              height="9"
              rx="1"
              fill={accentColor}
              fillOpacity="0.45"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-bar-3"
            />
          </svg>
        );

      case 'users':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="9"
              cy="8"
              r="3.5"
              fill={accentColor}
              fillOpacity="0.35"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M3.5 19.5C3.5 16.4624 5.96243 14 9 14C12.0376 14 14.5 16.4624 14.5 19.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle
              cx="16.5"
              cy="9"
              r="2.5"
              stroke={accentColor}
              strokeWidth="1.5"
              className="ai-anim-up"
            />
            <path
              d="M16.5 14.5C18.9853 14.5 21 16.5147 21 19"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ai-anim-slide"
            />
          </svg>
        );

      case 'compare':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3"
              y="4"
              width="7.5"
              height="16"
              rx="2"
              fill={accentColor}
              fillOpacity="0.28"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-up"
            />
            <rect
              x="13.5"
              y="4"
              width="7.5"
              height="16"
              rx="2"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-down"
            />
            <path
              d="M6 9H7.5M6 12.5H7.5M16.5 9H18M16.5 12.5H18"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'report':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M14 3H7C5.89543 3 5 3.89543 5 5V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V8L14 3Z"
              fill={accentColor}
              fillOpacity="0.2"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M14 3V8H19"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M8.5 13H15.5M8.5 16.5H13"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ai-anim-slide"
            />
          </svg>
        );

      case 'upload':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 16.5V18C4 19.6569 5.34315 21 7 21H17C18.6569 21 20 19.6569 20 18V16.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle
              cx="12"
              cy="10"
              r="5.5"
              fill={accentColor}
              fillOpacity="0.28"
            />
            <path
              d="M12 15V4.5M12 4.5L8.25 8.25M12 4.5L15.75 8.25"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-up"
            />
          </svg>
        );

      case 'money-gross':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="2.5"
              y="5.5"
              width="19"
              height="13"
              rx="2.5"
              fill={accentColor}
              fillOpacity="0.28"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <circle
              cx="12"
              cy="12"
              r="3"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M6 9.5V14.5M18 9.5V14.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'money-net':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M19 7H5C3.89543 7 3 7.89543 3 9V18C3 19.1046 3.89543 20 5 20H19C20.1046 20 21 19.1046 21 18V9C21 7.89543 20.1046 7 19 7Z"
              fill={accentColor}
              fillOpacity="0.22"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M16 7V5.5C16 4.39543 15.1046 3.5 14 3.5H6.5C5.11929 3.5 4 4.61929 4 6V7"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M15.5 13.5L17.25 15L20 12"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
            <circle cx="10" cy="13.5" r="2.25" stroke={primaryColor} strokeWidth="1.5" />
          </svg>
        );

      case 'shield-tax':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 3L4.5 6.2V11.6C4.5 16.45 7.68 20.88 12 22C16.32 20.88 19.5 16.45 19.5 11.6V6.2L12 3Z"
              fill={accentColor}
              fillOpacity="0.26"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
            <path
              d="M9.5 14.5L14.5 9.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="9.5" cy="9.75" r="1.15" fill={primaryColor} />
            <circle cx="14.5" cy="14.25" r="1.15" fill={accentColor} stroke={primaryColor} strokeWidth="1" />
          </svg>
        );

      case 'scale-avg':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3.5 17.5L9 12L13 15.5L20.5 7.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-draw"
            />
            <circle
              cx="20.5"
              cy="7.5"
              r="2.5"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M3.5 12H20.5"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeDasharray="2.5 2.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'badge-star':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="12"
              cy="9.5"
              r="6"
              fill={accentColor}
              fillOpacity="0.32"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M8.5 14.8L7 21L12 18.4L17 21L15.5 14.8"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12 6.8L12.8 8.5L14.6 8.75L13.3 10L13.6 11.8L12 10.95L10.4 11.8L10.7 10L9.4 8.75L11.2 8.5L12 6.8Z"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.2"
              className="ai-anim-tilt"
            />
          </svg>
        );

      case 'search':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="11"
              cy="11"
              r="6.5"
              fill={accentColor}
              fillOpacity="0.24"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M16 16L20.5 20.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'filter':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3.5 5.5H20.5L14 13V18.5L10 20.5V13L3.5 5.5Z"
              fill={accentColor}
              fillOpacity="0.28"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
          </svg>
        );

      case 'reset':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4.5 12C4.5 7.85786 7.85786 4.5 12 4.5C15.102 4.5 17.764 6.3838 18.9056 9.07"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ai-anim-tilt"
            />
            <path
              d="M19.5 4.8V9.3H15"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M19.5 12C19.5 16.1421 16.1421 19.5 12 19.5C8.68629 19.5 5.875 17.35 4.88 14.35"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'xray':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3.5"
              y="3.5"
              width="17"
              height="17"
              rx="3"
              fill={accentColor}
              fillOpacity="0.22"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <circle
              cx="11.5"
              cy="10"
              r="2.5"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M7.5 16.5C8.3 14.8 9.8 14 11.5 14C13.2 14 14.7 14.8 15.5 16.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M16.5 8.5H18M16.5 11.5H18"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'csv':
      case 'excel':
      case 'pdf':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M14 3H7C5.89543 3 5 3.89543 5 5V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V8L14 3Z"
              fill={accentColor}
              fillOpacity="0.28"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M14 3V8H19" stroke={primaryColor} strokeWidth="1.5" strokeLinejoin="round" />
            <path
              d="M12 11.5V17.5M12 17.5L9.5 15M12 17.5L14.5 15"
              stroke={primaryColor}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-down"
            />
          </svg>
        );

      case 'brand':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M2 5.4V2.7C2 2.3134 2.3134 2 2.7 2H5.4"
              stroke={accentColor}
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-up"
            />
            <path
              d="M15.6 2H18.3C18.6866 2 19 2.3134 19 2.7V5.4"
              stroke={accentColor}
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-up"
            />
            <path
              d="M2 15.6V18.3C2 18.6866 2.3134 19 2.7 19H5.4"
              stroke={accentColor}
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-down"
            />
            <rect
              x="16.6"
              y="9.1"
              width="7.8"
              height="2.8"
              rx="1.4"
              transform="rotate(45 10.5 10.5)"
              fill={accentColor}
              fillOpacity="0.38"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <circle
              cx="10.5"
              cy="10.5"
              r="6.2"
              fill="#07120e"
              fillOpacity="0.55"
              stroke={primaryColor}
              strokeWidth="1.6"
            />
            <path
              d="M6.3 10.5C7.45 8.45 8.9 7.6 10.5 7.6C12.1 7.6 13.55 8.45 14.7 10.5C13.55 12.55 12.1 13.4 10.5 13.4C8.9 13.4 7.45 12.55 6.3 10.5Z"
              fill={accentColor}
              fillOpacity="0.24"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
            <circle
              cx="10.5"
              cy="10.5"
              r="1.75"
              fill={accentColor}
              fillOpacity="0.8"
              stroke={primaryColor}
              strokeWidth="1.4"
              className="ai-anim-pop"
            />
          </svg>
        );

      case 'building':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="4"
              y="4"
              width="11"
              height="17"
              rx="1.5"
              fill={accentColor}
              fillOpacity="0.25"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M15 9.5H18.5C19.3284 9.5 20 10.1716 20 11V21H15"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="ai-anim-slide"
            />
            <path
              d="M7.5 8H11.5M7.5 11.5H11.5M7.5 15H11.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'check':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="8.5"
              fill={accentColor}
              fillOpacity="0.35"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M8.5 12.2L10.9 14.6L15.8 9.7"
              stroke={primaryColor}
              strokeWidth="1.95"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
          </svg>
        );

      case 'alert':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 4L3.5 19H20.5L12 4Z"
              fill={accentColor}
              fillOpacity="0.25"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
            <path
              d="M12 10V13.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="12" cy="16.5" r="1" fill={primaryColor} />
          </svg>
        );

      case 'close':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ai-anim-tilt"
            />
          </svg>
        );

      case 'chevron-left':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M14.5 6L8.5 12L14.5 18"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'chevron-right':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9.5 6L15.5 12L9.5 18"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-slide"
            />
          </svg>
        );

      case 'chevron-down':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M6.5 9.5L12 15L17.5 9.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'columns':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3.5"
              y="4.5"
              width="17"
              height="15"
              rx="2"
              fill={accentColor}
              fillOpacity="0.22"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M9.2 4.5V19.5M14.8 4.5V19.5"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
          </svg>
        );

      case 'trash':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4.5 7H19.5M9.5 7V4.8C9.5 4.35817 9.85817 4 10.3 4H13.7C14.1418 4 14.5 4.35817 14.5 4.8V7M6.5 7L7.3 19.2C7.35 19.9 7.95 20.5 8.65 20.5H15.35C16.05 20.5 16.65 19.9 16.7 19.2L17.5 7"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-tilt"
            />
          </svg>
        );

      case 'sparkles-sample':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 3.5L13.9 8.6L19 10.5L13.9 12.4L12 17.5L10.1 12.4L5 10.5L10.1 8.6L12 3.5Z"
              fill={accentColor}
              fillOpacity="0.45"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="ai-anim-pop"
            />
            <path
              d="M18.5 16.5L19.2 18.3L21 19L19.2 19.7L18.5 21.5L17.8 19.7L16 19L17.8 18.3L18.5 16.5Z"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'menu':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 7H20"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ai-anim-slide"
            />
            <path
              d="M4 12H16"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M4 17H20"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'list':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3.5"
              y="5"
              width="3.5"
              height="3.5"
              rx="1"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <rect
              x="3.5"
              y="10.25"
              width="3.5"
              height="3.5"
              rx="1"
              fill={accentColor}
              fillOpacity="0.35"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <rect
              x="3.5"
              y="15.5"
              width="3.5"
              height="3.5"
              rx="1"
              fill={accentColor}
              fillOpacity="0.35"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M10 6.75H20M10 12H20M10 17.25H20"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ai-anim-slide"
            />
          </svg>
        );

      case 'grid':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3.5"
              y="3.5"
              width="7.2"
              height="7.2"
              rx="1.75"
              fill={accentColor}
              fillOpacity="0.35"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <rect
              x="13.3"
              y="3.5"
              width="7.2"
              height="7.2"
              rx="1.75"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <rect
              x="3.5"
              y="13.3"
              width="7.2"
              height="7.2"
              rx="1.75"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <rect
              x="13.3"
              y="13.3"
              width="7.2"
              height="7.2"
              rx="1.75"
              fill={accentColor}
              fillOpacity="0.2"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
          </svg>
        );

      case 'lock':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="5"
              y="10.5"
              width="14"
              height="10"
              rx="2.5"
              fill={accentColor}
              fillOpacity="0.28"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M8 10.5V7.5C8 5.29086 9.79086 3.5 12 3.5C14.2091 3.5 16 5.29086 16 7.5V10.5"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="12" cy="15.5" r="1.5" fill={accentColor} stroke={primaryColor} strokeWidth="1.2" />
          </svg>
        );

      case 'key':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="8.5"
              cy="12"
              r="4.5"
              fill={accentColor}
              fillOpacity="0.32"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M13 12H21M18 12V15.5M21 12V14.5"
              stroke={primaryColor}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-slide"
            />
          </svg>
        );

      case 'eye':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M2.5 12C4.3 7.8 7.8 5.5 12 5.5C16.2 5.5 19.7 7.8 21.5 12C19.7 16.2 16.2 18.5 12 18.5C7.8 18.5 4.3 16.2 2.5 12Z"
              fill={accentColor}
              fillOpacity="0.2"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle
              cx="12"
              cy="12"
              r="3"
              fill={accentColor}
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
          </svg>
        );

      case 'logout':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M14 4.5H7.5C6.11929 4.5 5 5.61929 5 7V17C5 18.3807 6.11929 19.5 7.5 19.5H14"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M10.5 12H20M20 12L16.5 8.5M20 12L16.5 15.5"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-slide"
            />
          </svg>
        );

      case 'globe':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="8.5"
              fill={accentColor}
              fillOpacity="0.22"
              stroke={primaryColor}
              strokeWidth="1.5"
              className="ai-anim-pop"
            />
            <path
              d="M3.8 12H20.2M12 3.7C14.2 6 15.3 8.9 15.3 12C15.3 15.1 14.2 18 12 20.3C9.8 18 8.7 15.1 8.7 12C8.7 8.9 9.8 6 12 3.7Z"
              stroke={primaryColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'mail':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3"
              y="5.5"
              width="18"
              height="13"
              rx="2.5"
              fill={accentColor}
              fillOpacity="0.18"
              stroke={primaryColor}
              strokeWidth="1.5"
            />
            <path
              d="M4.2 7.2L11.1 12.4C11.63 12.8 12.37 12.8 12.9 12.4L19.8 7.2"
              stroke={accentColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ai-anim-draw"
            />
          </svg>
        );
    }
  };

  const iconContent = externalJsonSrc ? (
    React.createElement('animated-icons', {
      src: externalJsonSrc,
      trigger: 'hover',
      height: size,
      width: size,
      attributes: JSON.stringify({
        variationThumbColour: accentColor,
        variationName: 'Minimalistic',
        variationNumber: 1,
        numberOfGroups: 2,
        backgroundIsGroup: false,
        strokeWidth: 1.5,
        defaultColours: {
          'group-1': primaryColor,
          'group-2': accentColor,
          background: '#FFFFFF',
        },
      }),
    })
  ) : (
    renderMinimalisticSvg()
  );

  if (!withContainer) {
    return (
      <span
        onMouseEnter={disableHoverAnimation ? undefined : () => setSelfHovered(true)}
        onMouseLeave={disableHoverAnimation ? undefined : () => setSelfHovered(false)}
        className={`inline-flex items-center justify-center shrink-0 transition-transform duration-150 ${
          active ? 'ai-icon-active' : ''
        } ${className}`}
      >
        {iconContent}
      </span>
    );
  }

  return (
    <span
      onMouseEnter={disableHoverAnimation ? undefined : () => setSelfHovered(true)}
      onMouseLeave={disableHoverAnimation ? undefined : () => setSelfHovered(false)}
      className={`inline-flex items-center justify-center shrink-0 transition-all duration-200 ${containerDimensions} ${containerColors} ${
        active ? 'ai-icon-active' : ''
      } ${className}`}
    >
      {iconContent}
    </span>
  );
};
