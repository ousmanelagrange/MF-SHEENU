// Coquille de l'application : barre latérale (marque, famille, navigation) et contenu.

import {
  ApartmentOutlined,
  AuditOutlined,
  BookOutlined,
  GlobalOutlined,
  CheckSquareOutlined,
  DatabaseOutlined,
  CrownOutlined,
  HomeOutlined,
  MessageOutlined,
  SafetyOutlined,
  NodeIndexOutlined,
  TeamOutlined,
  UserAddOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { useGetIdentity, useLogout } from "@refinedev/core";
import { App as AntApp, Button, Menu, Spin } from "antd";
import { useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { NotificationsBell } from "../features/notifications/NotificationsBell";
import { useFamily } from "../lib/family";
import { ROLE_LABELS } from "../types";
import { useProposalCounts } from "../features/proposals/useProposalCounts";
import { NtienyaBand, Wordmark } from "./Ntienya";
import { OfflineBanner } from "./OfflineBanner";

export function AppShell() {
  const { family, loading, isAdmin, canInvite } = useFamily();
  const { data: me } = useGetIdentity<{ full_name: string }>();
  const { mutate: logout } = useLogout();
  const { modal } = AntApp.useApp();
  const confirmLogout = () => modal.confirm({ title: "Se déconnecter ?", content: "Votre session sera fermée sur cet appareil.", okText: "Se déconnecter", cancelText: "Annuler", okButtonProps: { danger: true }, onOk: () => logout() });
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const counts = useProposalCounts();
  const pending = counts.to_review || 0;

  if (loading) {
    return (
      <div style={{ display: "grid", placeItems: "center", height: "100vh" }}>
        <Spin />
      </div>
    );
  }
  if (!family) return <Navigate to="/familles" replace />;

  const items = [
    { key: "/", icon: <HomeOutlined />, label: "Accueil" },
    { key: "/fil", icon: <MessageOutlined />, label: "Fil de la famille" },
    { key: "/arbre", icon: <ApartmentOutlined />, label: "Arbre" },
    { key: "/personnes", icon: <TeamOutlined />, label: "Personnes" },
    { key: "/parente", icon: <NodeIndexOutlined />, label: "Lien de parenté" },
    { key: "/memoire", icon: <BookOutlined />, label: "Mémoire" },
    { key: "/diaspora", icon: <GlobalOutlined />, label: "Diaspora" },
    { key: "/cotisations", icon: <WalletOutlined />, label: "Cotisations" },
    {
      key: "/propositions",
      icon: <CheckSquareOutlined />,
      label: (
        <span>
          Propositions
          {pending > 0 && (
            <span className="nav-count" aria-label={`${pending} à valider`}>
              {pending}
            </span>
          )}
        </span>
      ),
    },
    ...(canInvite ? [{ key: "/membres", icon: <UserAddOutlined />, label: "Membres et invitations" }] : []),
    ...(isAdmin
      ? [
          { key: "/titres", icon: <CrownOutlined />, label: "Titres" },
          { key: "/donnees", icon: <DatabaseOutlined />, label: "Données" },
          { key: "/moderation", icon: <SafetyOutlined />, label: "Modération" },
          { key: "/journal", icon: <AuditOutlined />, label: "Journal" },
        ]
      : []),
  ];
  const selected =
    items
      .map((i) => i.key)
      .filter((k) => (k === "/" ? pathname === "/" : pathname.startsWith(k)))
      .sort((a, b) => b.length - a.length)[0] ?? "/";

  return (
    <div className="shell">
      <aside className={`rail${open ? " rail--open" : ""}`}>
        <NtienyaBand height={10} />
        <div className="rail__brand">
          <Wordmark inverted />
          <NotificationsBell tone="dark" />
        </div>
        <button
          className="rail__family"
          onClick={() => navigate("/familles")}
          title="Changer de famille"
        >
          <span className="rail__family-name">{family.name}</span>
          <span className="rail__family-role">{ROLE_LABELS[family.role] ?? family.role}</span>
        </button>
        <nav>
          <Menu
            mode="inline"
            theme="dark"
            style={{ background: "transparent", borderInlineEnd: 0 }}
            selectedKeys={[selected]}
            items={items}
            onClick={({ key }) => {
              setOpen(false);
              navigate(key);
            }}
          />
        </nav>
        <div className="rail__foot">
          <button onClick={() => navigate("/compte")} title="Mon compte">
            {me?.full_name}
          </button>
          <button className="rail__logout" onClick={confirmLogout}>Se déconnecter</button>
        </div>
      </aside>
      <div className="main">
        <OfflineBanner />
        <div className="topbar-mobile">
          <button type="button" className="rail__logo" onClick={() => setOpen((v) => !v)} aria-label="Ouvrir le menu">
            <Wordmark />
          </button>
          <span style={{ flex: 1 }} />
          <NotificationsBell tone="light" />
        </div>
        {pathname !== "/" && pathname !== "/fil" && (
          <button type="button" className="back-link" onClick={() => navigate(-1)}>
            ← Retour
          </button>
        )}
        <Outlet />
      </div>
    </div>
  );
}

export function PageHead({
  title,
  lead,
  actions,
  onBack,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
  onBack?: () => void;
}) {
  return (
    <header className="page__head">
      <div>
        {onBack && (
          <Button type="link" onClick={onBack} style={{ paddingInline: 0, marginBottom: 4 }}>
            ← Retour
          </Button>
        )}
        <h1 className="page__title">{title}</h1>
        {lead && <p className="page__lead">{lead}</p>}
      </div>
      {actions && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</div>}
    </header>
  );
}
