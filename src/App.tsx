import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Dashboard,
  Assignment,
  CloudUpload,
  FollowTheSigns,
  Logout,
  Person,
  Menu as MenuIcon,
  ChevronLeft,
  SupportAgent,
  Assessment,
  Description,
  Roofing,
  AdminPanelSettings,
} from '@mui/icons-material';
import Login from './components/Login';
import NotificacionesTiempo from './components/NotificacionesTiempo';
import { useAuth } from './context/AuthContext';
import { PERMISOS, TAB_PERMISOS } from './constants/permisos';
import { MODULO_REPORTE_HABILITADO } from './constants/featureFlags';

const StatsDashboard = React.lazy(() => import('./components/StatsDashboard'));
const ObrasTable = React.lazy(() => import('./components/ObrasTable'));
const Techado = React.lazy(() => import('./components/Techado'));
const FileUpload = React.lazy(() => import('./components/FileUpload'));
const TramiteHistory = React.lazy(() => import('./components/UploadHistory'));
const GestionTecnicaDocumento = React.lazy(() => import('./components/GestionTecnicaDocumento'));
const AtencionContratista = React.lazy(() => import('./components/AtencionContratista'));
const RecursoHumano = React.lazy(() => import('./components/RecursoHumano'));
const Administracion = React.lazy(() => import('./components/Administracion'));

const ReporteObras = MODULO_REPORTE_HABILITADO
  ? React.lazy(() => import('./components/ReporteObras'))
  : null;

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

/** Mantiene el módulo montado tras la primera visita para no perder filtros/búsqueda al cambiar de pestaña. */
function TabPanel(props: TabPanelProps) {
  const { children, value, index } = props;
  const activo = value === index;
  const [visitado, setVisitado] = useState(activo);

  useEffect(() => {
    if (activo) setVisitado(true);
  }, [activo]);

  if (!visitado) return null;

  return (
    <div
      role="tabpanel"
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      hidden={!activo}
      className={activo ? undefined : 'hidden'}
    >
      <div className="p-2 sm:p-3 md:p-4 lg:p-6">
        {children}
      </div>
    </div>
  );
}

function TabLoading() {
  return (
    <div className="flex items-center justify-center min-h-[12rem]">
      <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary-light border-t-primary" />
    </div>
  );
}

function App() {
  const { user, loading, logout, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const tramitesOnly = false;
  const [tabValue, setTabValue] = useState(0);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /** Recarga Dashboard, Gestión de Obras, Techado y Reporte tras cambios en cualquier módulo. */
  const handleDatosActualizados = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1);
  }, []);

  const handleTabChange = (newValue: number) => {
    setTabValue(newValue);
    if (newValue === 1) {
      handleDatosActualizados();
    }
  };

  const handleUploadComplete = () => {
    handleDatosActualizados();
    if (!tramitesOnly) setTabValue(1);
  };

  const allTabs = [
    { icon: <Dashboard />, label: 'Dashboard', index: 0 },
    { icon: <Assignment />, label: 'Obras', index: 1 },
    { icon: <Roofing />, label: 'Techado', index: 2 },
    { icon: <CloudUpload />, label: 'Cargar Obras', index: 3 },
    { icon: <FollowTheSigns />, label: 'Seguimiento de Trámites', index: 4 },
    { icon: <SupportAgent />, label: 'Atención al contratista', index: 5 },
    { icon: <Description />, label: 'Gestión técnica de documento', index: 6 },
    { icon: <Person />, label: 'Recurso Humano', index: 7 },
    ...(MODULO_REPORTE_HABILITADO
      ? [{ icon: <Assessment />, label: 'Reporte', index: 8 as const }]
      : []),
    { icon: <AdminPanelSettings />, label: 'Administración', index: 9 },
  ];

  const puedeVerAdministracion =
    hasPermission(PERMISOS.VER_CONFIGURACION) ||
    hasPermission(PERMISOS.CREAR_USUARIOS) ||
    hasPermission(PERMISOS.EDITAR_USUARIOS);

  // Solo mostrar pestañas para las que el usuario tiene permiso
  const tabs = tramitesOnly
    ? allTabs.filter((tab) => tab.index === 4)
    : allTabs.filter((tab) =>
        tab.index === 9
          ? puedeVerAdministracion
          : hasPermission(TAB_PERMISOS[tab.index as keyof typeof TAB_PERMISOS]),
      );

  // Al tener usuario, ir a la primera pestaña que tiene permiso (login o recarga)
  const allowedTabIndices = tabs.map((t) => t.index).join(',');
  useEffect(() => {
    if (!user || tabs.length === 0) return;
    const allowedSet = new Set(tabs.map((t) => t.index));
    setTabValue((prev) => (allowedSet.has(prev) ? prev : tabs[0].index));
  }, [user?.id, allowedTabIndices]);

  // Al volver desde rutas como /contratista/:id, restaurar la pestaña (evita ir al Dashboard)
  useEffect(() => {
    const openTab = (location.state as { openTab?: number } | null)?.openTab;
    if (typeof openTab !== 'number' || !user) return;
    const indices = allowedTabIndices.split(',').filter(Boolean).map((s) => parseInt(s, 10));
    const allowedSet = new Set(indices);
    if (!allowedSet.has(openTab)) return;
    setTabValue(openTab);
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.state, location.pathname, user, allowedTabIndices, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-2 border-primary-light border-t-primary" />
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-[#F3F5F9] flex">
      {/* Sidebar institucional */}
      {tabs.length > 0 && (!tramitesOnly || tabs.length > 1) && (
        <aside
          className={`
            flex-shrink-0 bg-[#203C73] text-white flex flex-col shadow-soft
            transition-[width] duration-300 ease-in-out overflow-hidden
            ${sidebarOpen ? 'w-56 sm:w-64' : 'w-[72px]'}
          `}
          role="navigation"
          aria-label="Menú principal"
        >
          <div className={`flex items-center ${sidebarOpen ? 'p-4 gap-2' : 'p-3 justify-center'}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EE2A24] text-white">
              {tramitesOnly ? (
                <FollowTheSigns className="shrink-0 text-xl text-white" />
              ) : (
                <Assignment className="shrink-0 text-xl text-white" />
              )}
            </span>
            {sidebarOpen && (
              <span className="font-semibold text-sm sm:text-base truncate text-white">
                {tramitesOnly ? 'Trámites' : 'SEPRI'}
              </span>
            )}
          </div>
          <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto overflow-x-hidden">
            {tabs.map((tab) => (
              <button
                key={tab.index}
                onClick={() => handleTabChange(tab.index)}
                role="tab"
                aria-selected={tabValue === tab.index}
                aria-controls={`simple-tabpanel-${tab.index}`}
                id={`simple-tab-${tab.index}`}
                title={!sidebarOpen ? tab.label : undefined}
                className={`
                  w-full flex items-center font-medium text-sm rounded-xl
                  transition-all duration-200
                  ${sidebarOpen ? 'gap-3 px-3 py-2.5 text-left' : 'justify-center p-3'}
                  ${
                    tabValue === tab.index
                      ? 'bg-white/15 text-white'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }
                `}
              >
                <span className="shrink-0 [&>.MuiSvgIcon-root]:!text-xl">
                  {tab.icon}
                </span>
                {sidebarOpen && <span className="truncate">{tab.label}</span>}
              </button>
            ))}
          </nav>
        </aside>
      )}

      {/* Contenido principal: header + área de contenido */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white shadow-soft flex-shrink-0">
          <div className="px-3 sm:px-4 md:px-6 py-3 sm:py-3.5">
            <div className="flex items-center gap-3">
              {tabs.length > 0 && (!tramitesOnly || tabs.length > 1) && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen((o) => !o)}
                  className="flex-shrink-0 p-2 rounded-lg text-[#203C73] hover:bg-primary-light transition-colors"
                  title={sidebarOpen ? 'Contraer menú' : 'Expandir menú'}
                  aria-label={sidebarOpen ? 'Contraer menú' : 'Expandir menú'}
                >
                  {sidebarOpen ? (
                    <ChevronLeft sx={{ fontSize: 24 }} />
                  ) : (
                    <MenuIcon sx={{ fontSize: 24 }} />
                  )}
                </button>
              )}
              <h1 className="text-base sm:text-lg md:text-xl font-semibold flex-grow text-[#1C2434] truncate min-w-0">
                {tramitesOnly
                  ? 'Sistema de Seguimiento de Trámites'
                  : 'Seguimiento de Procesos Internos'}
              </h1>
              <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                {hasPermission('ver_tramites') && (
                  <NotificacionesTiempo
                    areaUsuario={user?.area}
                    usuarioId={user?.id}
                    evaluarAlAbrir={true}
                  />
                )}
                <span className="hidden sm:inline-flex items-center gap-2 px-2 py-1 rounded-full text-sm font-medium text-[#1C2434]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#203C73] text-white">
                    <Person sx={{ fontSize: 18 }} />
                  </span>
                  <span>{user.nombre} {user.apellido}</span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#1C2434] text-sm font-medium transition-all duration-200"
                  title="Cerrar sesión"
                >
                  <Logout sx={{ fontSize: 18 }} />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </div>
            </div>
          </div>
          <div className="px-4 pb-0" aria-hidden>
            <div className="h-[3px] rounded-full bg-[#EE2A24]" />
          </div>
        </header>

        <main className="flex-1 px-2 sm:px-3 md:px-4 lg:px-5 py-3 sm:py-4 overflow-auto bg-[#F3F5F9]">
          <div className="w-full min-h-0">
            {!tramitesOnly && (
            <>
              {hasPermission('ver_dashboard') && (
                <TabPanel value={tabValue} index={0}>
                  <Suspense fallback={<TabLoading />}>
                    <StatsDashboard
                    refreshTrigger={refreshTrigger}
                    onEstadoClick={(estado: string) => {
                      setTabValue(1);
                      // Disparar después del cambio de pestaña para asegurar que ObrasTable
                      // ya esté montado y reciba el evento de filtros.
                      setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('setObrasFilters', { detail: { estado } }));
                      }, 0);
                    }}
                    onProvinciaClick={(provincia: string) => {
                      setTabValue(1);
                      // Disparar después del cambio de pestaña para asegurar recepción del filtro.
                      setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('setObrasFilters', { detail: { provincia } }));
                      }, 0);
                    }}
                  />
                  </Suspense>
                </TabPanel>
              )}

              {hasPermission('ver_obras') && (
                <TabPanel value={tabValue} index={1}>
                  <Suspense fallback={<TabLoading />}>
                    <ObrasTable refreshTrigger={refreshTrigger} soloLectura={!hasPermission('editar_obras')} />
                  </Suspense>
                </TabPanel>
              )}

              {hasPermission('ver_techado') && (
                <TabPanel value={tabValue} index={2}>
                  <Suspense fallback={<TabLoading />}>
                    <Techado
                    refreshTrigger={refreshTrigger}
                    soloLectura={!hasPermission('editar_techado')}
                    onDatosActualizados={handleDatosActualizados}
                  />
                  </Suspense>
                </TabPanel>
              )}

              {hasPermission('ver_carga_obras') && (
                <TabPanel value={tabValue} index={3}>
                  <Suspense fallback={<TabLoading />}>
                    <FileUpload
                    onUploadComplete={handleUploadComplete}
                    onError={(error: unknown) => console.error('Upload error:', error)}
                    soloLectura={!hasPermission('editar_carga_obras')}
                  />
                  </Suspense>
                </TabPanel>
              )}

              {hasPermission('ver_atencion_contratista') && (
                <TabPanel value={tabValue} index={5}>
                  <Suspense fallback={<TabLoading />}>
                    <AtencionContratista soloLectura={!hasPermission('editar_atencion_contratista')} />
                  </Suspense>
                </TabPanel>
              )}

              {hasPermission('ver_gestion_tecnica_documento') && (
                <TabPanel value={tabValue} index={6}>
                  <Suspense fallback={<TabLoading />}>
                    <GestionTecnicaDocumento
                    soloLectura={!hasPermission('editar_gestion_tecnica_documento')}
                  />
                  </Suspense>
                </TabPanel>
              )}

              {hasPermission('ver_recurso_humano') && (
                <TabPanel value={tabValue} index={7}>
                  <Suspense fallback={<TabLoading />}>
                    <RecursoHumano />
                  </Suspense>
                </TabPanel>
              )}

              {MODULO_REPORTE_HABILITADO && hasPermission('ver_reporte') && ReporteObras && (
                <TabPanel value={tabValue} index={8}>
                  <Suspense
                    fallback={
                      <div className="flex items-center justify-center min-h-[12rem]">
                        <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary-light border-t-primary" />
                      </div>
                    }
                  >
                    <ReporteObras
                      refreshTrigger={refreshTrigger}
                      soloLectura={!hasPermission('editar_reporte')}
                    />
                  </Suspense>
                </TabPanel>
              )}

              {puedeVerAdministracion && (
                <TabPanel value={tabValue} index={9}>
                  <Suspense fallback={<TabLoading />}>
                    <Administracion />
                  </Suspense>
                </TabPanel>
              )}
            </>
          )}

          {hasPermission('ver_tramites') && (
            <TabPanel value={tabValue} index={4}>
              <Suspense fallback={<TabLoading />}>
                <TramiteHistory soloLectura={!hasPermission('editar_tramites')} />
              </Suspense>
            </TabPanel>
          )}

          {tabs.length === 0 && (
            <div className="p-8 text-center text-stone-500">
              No tienes permisos para acceder a ninguna sección. Contacta al administrador.
            </div>
          )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
