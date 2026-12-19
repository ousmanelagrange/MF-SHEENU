// Icônes des onglets, dessinées en SVG pour éviter une bibliothèque d'icônes entière.

import Svg, { Circle, Path, Rect } from "react-native-svg";

type P = { color: string; size?: number };

export const PeopleIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Circle cx={9} cy={8} r={3.2} />
    <Path d="M3 19c.8-3.2 3.2-5 6-5s5.2 1.8 6 5" />
    <Circle cx={17} cy={9} r={2.4} />
    <Path d="M16 14.2c2.4.2 4.2 1.8 5 4.8" />
  </Svg>
);

export const TreeIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Rect x={9} y={3} width={6} height={5} rx={1.2} />
    <Rect x={3} y={16} width={6} height={5} rx={1.2} />
    <Rect x={15} y={16} width={6} height={5} rx={1.2} />
    <Path d="M12 8v4M6 16v-4h12v4" />
  </Svg>
);

export const CheckIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Rect x={4} y={4} width={16} height={16} rx={3} />
    <Path d="M8 12.5l2.7 2.7L16 9.8" />
  </Svg>
);

export const MeIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Circle cx={12} cy={8.5} r={3.6} />
    <Path d="M5 20c1-3.6 3.8-5.6 7-5.6s6 2 7 5.6" />
  </Svg>
);

export const WalletIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Rect x={3} y={6} width={18} height={13} rx={2.5} />
    <Path d="M3 10h18M16 14.5h2" />
    <Path d="M6 6l9-3 1.5 3" />
  </Svg>
);

export const FeedIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 014 14.5z" />
    <Path d="M8 9h8M8 12.5h5" />
  </Svg>
);

export const MoreIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Rect x={4} y={4} width={6.5} height={6.5} rx={1.5} />
    <Rect x={13.5} y={4} width={6.5} height={6.5} rx={1.5} />
    <Rect x={4} y={13.5} width={6.5} height={6.5} rx={1.5} />
    <Rect x={13.5} y={13.5} width={6.5} height={6.5} rx={1.5} />
  </Svg>
);

export const BellIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M12 4a4 4 0 00-4 4v2.5l-1.5 2.5V15h11v-2l-1.5-2.5V8a4 4 0 00-4-4z" />
    <Path d="M9.5 15a2.6 2.6 0 005 0M10 4V3M14 4V3" />
  </Svg>
);

export const HomeIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1h-4.5v-5h-5v5H5a1 1 0 01-1-1z" />
  </Svg>
);

export const AccountIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Circle cx={12} cy={8.5} r={3.2} />
    <Path d="M5 20c1-3.5 3.8-5.4 7-5.4s6 1.9 7 5.4" />
  </Svg>
);

export const LinkIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M9 8H7a4 4 0 100 8h2M15 8h2a4 4 0 110 8h-2M8 12h8" />
  </Svg>
);

export const BookIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M5 5.5A1.5 1.5 0 016.5 4H19v14H7a2 2 0 00-2 2z" />
    <Path d="M5 18a2 2 0 012-2h12" />
  </Svg>
);

export const GlobeIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Circle cx={12} cy={12} r={8} />
    <Path d="M4 12h16M12 4c2.5 2.2 4 4.8 4 8s-1.5 5.8-4 8c-2.5-2.2-4-4.8-4-8s1.5-5.8 4-8z" />
  </Svg>
);

export const DocIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M7 4h7l4 4v11a1 1 0 01-1 1H7a1 1 0 01-1-1V5a1 1 0 011-1z" />
    <Path d="M14 4v4h4M9 13h6M9 17h4" />
  </Svg>
);

export const CrownIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M4 18h16M5 16l-1-9 5 4 3-6 3 6 5-4-1 9z" />
  </Svg>
);

export const LogoutIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M10 4H6a1 1 0 00-1 1v14a1 1 0 001 1h4M14 16l4-4-4-4M18 12H9" />
  </Svg>
);

export const SwitchIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M7 7h11l-3-3M17 17H6l3 3" />
  </Svg>
);

export const DataIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M5 7c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3z" />
    <Path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
  </Svg>
);

export const AuditIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Path d="M9 5H7a2 2 0 00-2 2v12a1 1 0 001 1h12a1 1 0 001-1V7a2 2 0 00-2-2h-2" />
    <Rect x={9} y={3} width={6} height={4} rx={1} />
    <Path d="M9 12h6M9 16h4" />
  </Svg>
);

export const AddPersonIcon = ({ color, size = 22 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
    <Circle cx={9} cy={8} r={3.2} />
    <Path d="M3 19c.8-3.2 3.2-5 6-5s5.2 1.8 6 5M18 8v6M15 11h6" />
  </Svg>
);
